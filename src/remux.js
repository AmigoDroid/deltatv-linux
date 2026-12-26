// Plano B para formatos que o Chromium não toca (mkv, avi, HEVC, AC3/DTS, MPEG-2...): o ffmpeg converte em tempo real
// para MP4 fragmentado e o player lê de um servidor local (127.0.0.1). Usa o ffmpeg embutido no app; se não houver, o do sistema.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';

let server = null; let port = 0; let bin = null; let lastLog = '';
export const ffmpegLog = () => lastLog;
export const ffmpegPath = () => findFfmpeg();
const jobs = new Map();

/**
 * Escolhe o ffmpeg que realmente funciona neste computador: primeiro o do sistema (apt install ffmpeg: compatível com o
 * kernel e pode usar a placa de vídeo), depois o embutido no app. Cada um passa por um teste rápido (converte 0,4 s de
 * vídeo de teste); um ffmpeg que o sistema derruba ou que falha não é usado.
 */
let checks = [];
function selfTest(file) {
  const r = spawnSync(file, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=10', '-t', '0.4', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-f', 'null', '-'], { timeout: 10000, windowsHide: true, encoding: 'utf8' });
  if (r.error) return r.error.code === 'ENOENT' ? 'não instalado' : `não abre (${r.error.code || r.error.message})`;
  if (r.signal) return `encerrado pelo sistema (${r.signal})`;
  if (r.status !== 0) return `falhou: ${String(r.stderr || '').trim().split('\n').pop() || `código ${r.status}`}`.slice(0, 160);
  return 'ok';
}
function findFfmpeg() {
  if (bin !== null) return bin;
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const bundled = [path.join(process.resourcesPath || '', 'ffmpeg', exe), path.join(path.dirname(process.execPath), 'resources', 'ffmpeg', exe)].find((p) => { try { return fs.existsSync(p); } catch { return false; } });
  const candidates = [['do sistema', 'ffmpeg'], ...(bundled ? [['embutido', bundled]] : [])];
  checks = []; bin = '';
  for (const [label, file] of candidates) {
    const result = selfTest(file); checks.push(`${label}: ${result}`);
    if (result === 'ok') { bin = file; binLabel = label; break; }
  }
  return bin;
}
let binLabel = '';
/** Para o diagnóstico: qual ffmpeg está em uso e o resultado do teste de cada um. */
export const ffmpegStatus = () => { findFfmpeg(); return bin ? `${binLabel} (${checks.join(' · ')})` : `nenhum funciona (${checks.join(' · ')})`; };
export const hasFfmpeg = () => !!findFfmpeg();

/** Lê duração, codec, resolução e bits de cor pela saída do próprio ffmpeg (sem ffprobe). Guarda por 10 min. */
const probes = new Map();
export function probe(url, ua) {
  const hit = probes.get(url); if (hit && Date.now() - hit.at < 600_000) return hit.p;
  const once = () => new Promise((resolve) => {
    const empty = { duration: 0, vcodec: '', pix420: false, tenBit: false, width: 0, height: 0, audio: [], subs: [], error: '' };
    if (!findFfmpeg()) return resolve({ ...empty, error: 'ffmpeg não encontrado' });
    const ff = spawn(findFfmpeg(), ['-hide_banner', '-probesize', '5000000', '-analyzeduration', '5000000', ...(ua ? ['-user_agent', ua] : []), '-i', url], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let err = ''; const t = setTimeout(() => { err += '\n[sem resposta em 20 s]'; ff.kill('SIGKILL'); }, 20000);
    ff.stderr.on('data', (d) => { err += d; if (err.length > 60000) ff.kill('SIGKILL'); });
    ff.on('close', (_code, signal) => {
      clearTimeout(t);
      if (signal && !/sem resposta/.test(err)) err += `\n[ffmpeg encerrado pelo sistema: ${signal}]`;
      const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      const line = /Stream #[^\n]*Video:([^\n]*)/.exec(err)?.[1] || '';
      const size = /\b(\d{3,5})x(\d{3,5})\b/.exec(line);
      const problems = err.split('\n').filter((l) => /error|failed|refused|returned|invalid|timed out|sem resposta|not found|denied|encerrado/i.test(l)).slice(-3).join(' | ');
      // faixas de áudio e legendas de texto (as de imagem, tipo PGS/DVD, não dá para mostrar)
      const list = (kind) => [...err.matchAll(new RegExp(`Stream #0:\\d+(?:\\[[^\\]]*\\])?(?:\\((\\w+)\\))?: ${kind}: ([^\\n]*)((?:\\n(?!\\s*Stream #)[^\\n]*)*)`, 'g'))]
        .map((m, n) => ({ n, lang: m[1] || '', codec: (/^\w+/.exec(m[2])?.[0] || '').toLowerCase(), title: /\n\s+title\s*: ([^\n]*)/.exec(m[3] || '')?.[1]?.trim() || '', forced: /\(forced\)/.test(m[2]) }));
      resolve({
        audio: list('Audio'), subs: list('Subtitle').filter((s) => /^(subrip|ass|ssa|mov_text|webvtt|text)$/.test(s.codec)),
        duration: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : 0,
        vcodec: (/^\s*([a-z0-9_]+)/i.exec(line)?.[1] || '').toLowerCase(),
        pix420: /\b(yuv420p|yuvj420p)\b/.test(line), tenBit: /p1[0-2](le|be)?\b/.test(line),
        width: size ? +size[1] : 0, height: size ? +size[2] : 0, error: line ? '' : (problems || err.trim().split('\n').slice(-2).join(' | ')).slice(0, 400),
      });
    });
    ff.on('error', (e) => { clearTimeout(t); resolve({ ...empty, error: e.message }); });
  });
  const p = (async () => {
    let r = await once();
    for (let i = 1; i <= 2 && !r.vcodec && r.error && !/ffmpeg não encontrado|\b40[4]\b|\b410\b|not found/i.test(r.error); i++) { await new Promise((ok) => setTimeout(ok, 1500 * i)); r = await once(); }
    if (!r.vcodec) probes.delete(url); // não guarda falha: a próxima tentativa lê de novo
    return r;
  })();
  probes.set(url, { at: Date.now(), p }); if (probes.size > 50) probes.delete(probes.keys().next().value);
  return p;
}


/* ===================================================================================================
 * Intermediário local entre o ffmpeg e o provedor (só para arquivos de filme/série, nunca ao vivo):
 *  - uma conexão por vez com o provedor (muitos aceitam 1 conexão por conta e recusam a 2ª);
 *  - os redirecionamentos (302 -> 302 -> 301 -> https) são resolvidos uma vez e reaproveitados;
 *  - guarda na memória o começo do arquivo e o final (onde fica o índice dos MP4 grandes), então reabrir,
 *    retomar e avançar no filme não baixa esses pedaços de novo.
 * ================================================================================================= */
const BLOCK = 256 * 1024; const HEAD = 8 * 1024 * 1024; const TAIL = 64 * 1024 * 1024;
const sources = new Map(); // chave -> { url, ua, final, finalAt, size, type, blocks: Map }
let upstream = null;       // { ctl, done } conexão aberta com o provedor
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const graceByHost = new Map(); // quanto cada provedor demora para liberar a vaga depois que uma conexão fecha (aprendido)

export function proxied(url, ua) {
  const key = crypto.createHash('sha1').update(`${url}|${ua}`).digest('hex').slice(0, 20);
  if (!sources.has(key)) {
    sources.set(key, { url, ua, final: '', finalAt: 0, grace: null, size: 0, type: 'video/mp4', blocks: new Map() });
    while (sources.size > 3) sources.delete(sources.keys().next().value);
  }
  return `http://127.0.0.1:${port}/p/${key}`;
}
/** GET simples (http/https). Certificado inválido é aceito na 2ª tentativa, como o próprio ffmpeg faz. */
function request(url, headers, insecure = false) {
  return new Promise((ok, fail) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { headers, rejectUnauthorized: !insecure, timeout: 15000 }, (res) => ok({ status: res.statusCode, headers: res.headers, res, abort: () => { req.destroy(); res.destroy(); } }));
    req.on('timeout', () => req.destroy(new Error('sem resposta em 15 s'))); req.on('error', fail);
  });
}
async function get(url, headers) {
  try { return await request(url, headers); }
  catch (e) { if (/CERT|certificate|self.signed|verify/i.test(`${e.code} ${e.message}`)) return request(url, headers, true); throw e; }
}
async function closeUpstream() {
  const u = upstream; if (!u) return;
  upstream = null; try { u.abort(); } catch { /* ok */ }
  await u.done.catch(() => {});
  u.src.lastClose = Date.now();
}
const head = (src, range) => ({ Range: range, ...(src.ua ? { 'User-Agent': src.ua } : {}) });
const REFUSED = [403, 429, 456, 458, 503, 509];
/**
 * Abre o provedor a partir de "start" numa conexão só: segue os redirecionamentos na primeira vez (e guarda o endereço
 * final), descobre o tamanho pela própria resposta e, se o provedor recusar por limite de conexões, espera a vaga e
 * aprende quanto tempo ele leva para liberar (próximas aberturas já esperam o necessário).
 */
let gen = 0; let lock = Promise.resolve();
function openUpstream(src, start) {
  // pedidos em fila: o mais novo vence (o ffmpeg abandona a leitura antiga quando pula para outro ponto do arquivo)
  const my = ++gen;
  const run = lock.then(() => openOne(src, start, my));
  lock = run.catch(() => {});
  return run;
}
async function openOne(src, start, my) {
  let target = src.final || src.url; let viaFinal = !!src.final;
  if (src.grace == null) { try { src.grace = graceByHost.get(new URL(target).host) ?? graceByHost.get(new URL(src.url).host) ?? 0; } catch { src.grace = 0; } }
  for (let attempt = 0, hops = 0; ; ) {
    if (my !== gen) throw new Error('substituído por um pedido mais novo');
    await closeUpstream();
    const wait = (src.lastClose || 0) + (src.grace || 0) - Date.now(); if (wait > 0) await sleep(wait);
    if (my !== gen) throw new Error('substituído por um pedido mais novo');
    let r;
    try { r = await get(target, head(src, `bytes=${start}-`)); }
    catch (e) { if (++attempt < 4) { await sleep(800 * attempt); continue; } throw e; }
    if (r.status >= 300 && r.status < 400 && r.headers.location && hops < 8) { r.abort(); target = new URL(r.headers.location, target).href; hops++; continue; }
    if (process.env.DELTATV_DEBUG) console.log('[proxy]', Date.now() % 100000, 'resposta', r.status, 'start', start);
    if (r.status === 206 || r.status === 200) {
      const total = Number(String(r.headers['content-range'] || '').split('/')[1]) || (r.status === 200 ? Number(r.headers['content-length']) : 0);
      if (total) src.size = total;
      src.type = r.headers['content-type'] && !/text\//.test(r.headers['content-type']) ? r.headers['content-type'] : src.type;
      src.final = target; src.finalAt = Date.now();
      if (src.grace) { try { graceByHost.set(new URL(src.url).host, src.grace); } catch { /* ok */ } }
      const done = new Promise((ok) => r.res.on('close', ok));
      upstream = { abort: r.abort, done, src };
      return { stream: r.res, abort: r.abort, done, from: r.status === 206 ? start : 0 };
    }
    r.abort(); src.lastClose = Date.now();
    if (process.env.DELTATV_DEBUG) console.log('[proxy]', Date.now() % 100000, 'recusou', r.status, 'grace', src.grace, 'start', start);
    if (REFUSED.includes(r.status) && ++attempt < 7) {
      // recusou logo depois de uma conexão fechar: o provedor demora para liberar a vaga
      src.grace = Math.min(5000, Math.round(Math.max(src.grace || 0, 900) * 1.6));
      try { graceByHost.set(new URL(target).host, src.grace); } catch { /* ok */ }
      continue;
    }
    if (viaFinal && [401, 403, 404, 410].includes(r.status)) { viaFinal = false; target = src.url; src.final = ''; hops = 0; continue; } // token vencido
    throw new Error(`provedor respondeu ${r.status}`);
  }
}
const cacheable = (src, idx) => idx * BLOCK < HEAD || (src.size && (idx + 1) * BLOCK > src.size - TAIL);
async function serveProxy(req, res, key) {
  const src = sources.get(key);
  if (!src) { res.writeHead(404).end(); return; }
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  let start = m && m[1] ? Number(m[1]) : 0;
  let up = null;
  const cached = (s) => src.size && src.blocks.has(Math.floor(s / BLOCK));
  if (!cached(start)) {
    try { up = await openUpstream(src, start); } catch (e) { res.writeHead(502, { 'Content-Type': 'text/plain' }).end(String(e.message)); return; }
    if (up.from !== start) { up.abort(); res.writeHead(502).end(); return; }
  }
  const size = src.size;
  if (!size) { up?.abort(); res.writeHead(502).end('tamanho desconhecido'); return; }
  const end = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size) { up?.abort(); res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
  res.writeHead(m ? 206 : 200, { 'Content-Type': src.type, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, ...(m ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
  let closed = false; res.on('close', () => { closed = true; });
  const write = (buf) => new Promise((ok) => { if (closed) return ok(); if (res.write(buf)) ok(); else res.once('drain', ok); });
  while (start <= end && !closed) {
    // 1) o que já está na memória sai na hora
    if (!up) {
      const idx = Math.floor(start / BLOCK); const blk = src.blocks.get(idx);
      if (blk) { const off = start - idx * BLOCK; const piece = blk.subarray(off, Math.min(blk.length, off + end - start + 1)); await write(piece); start += piece.length; continue; }
      try { up = await openUpstream(src, start); } catch (e) { console.warn('[proxy]', e.message); break; }
      if (up.from !== start) { up.abort(); break; }
    }
    // 2) o resto vem do provedor, guardando os blocos do começo e do fim
    let pos = start; let acc = null; let accIdx = -1;
    try {
      for await (const value of up.stream) {
        if (closed || pos > end) break;
        let chunk = value;
        let p = pos; let c = chunk;
        while (c.length) {
          const bi = Math.floor(p / BLOCK); const bo = p - bi * BLOCK; const take = Math.min(c.length, BLOCK - bo);
          if (cacheable(src, bi) && !src.blocks.has(bi)) {
            if (bo === 0) { acc = [c.subarray(0, take)]; accIdx = bi; } else if (accIdx === bi && acc) acc.push(c.subarray(0, take));
            const got = acc && accIdx === bi ? acc.reduce((n, x) => n + x.length, 0) : 0;
            if (got && got === Math.min(BLOCK, size - bi * BLOCK)) { src.blocks.set(bi, Buffer.concat(acc)); acc = null; accIdx = -1; }
          }
          p += take; c = c.subarray(take);
        }
        if (pos + chunk.length - 1 > end) chunk = chunk.subarray(0, end - pos + 1);
        await write(chunk); pos += chunk.length;
      }
    } catch { /* conexão caiu */ }
    // guarda a conexão aberta só enquanto o ffmpeg lê; ao terminar, solta a vaga do provedor
    if (upstream?.abort === up.abort) await closeUpstream(); else up.abort();
    start = pos; up = null;
    break; // terminou ou caiu: o ffmpeg pede de novo a partir de onde parou
  }
  res.end();
}

function ffArgs(job, ss) {
  // vídeo que o navegador não toca (HEVC/H.265, 10 bits, 4K...): converte para H.264, o mais leve que ainda fica nítido
  const v = job.copyVideo ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-crf', '21', '-g', '48', '-keyint_min', '24', '-sc_threshold', '0', '-pix_fmt', 'yuv420p', '-vf', `scale=-2:min(${job.height}\\,ih):flags=fast_bilinear`, '-threads', '0'];
  const map = ['-map', '0:v:0?', '-map', `0:a:${job.audio || 0}?`];
  const out = ['-hide_banner', '-loglevel', 'error', ...(job.ua ? ['-user_agent', job.ua] : []),
    '-probesize', '2000000', '-analyzeduration', '3000000', '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_on_network_error', '1', '-reconnect_delay_max', '6',
    '-fflags', '+genpts+discardcorrupt', '-threads', '0', ...(job.copyVideo ? [] : ['-hwaccel', 'auto']), ...(ss > 0 ? [...(job.copyVideo ? ['-noaccurate_seek'] : []), '-ss', String(ss)] : []), '-i', job.url, ...map, '-sn', ...v,
    '-c:a', 'aac', '-ac', '2', '-b:a', '160k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-frag_duration', '1000000', '-f', 'mp4', 'pipe:1'];
  // legenda escolhida: sai pela mesma leitura do arquivo (uma conexão só com o provedor), em WebVTT
  if (job.sub >= 0) out.push('-map', `0:s:${job.sub}`, '-c:s', 'webvtt', '-avoid_negative_ts', 'disabled', '-flush_packets', '1', '-f', 'webvtt', 'pipe:3');
  // sem converter a imagem só dá para começar num quadro-chave, até uns 10 s antes do ponto pedido: esta saída conta quanto foi
  if (job.copyVideo && ss > 0) out.push('-map', '0:v:0', '-c:v', 'copy', '-frames:v', '1', '-avoid_negative_ts', 'disabled', '-flush_packets', '1', '-f', 'framecrc', 'pipe:4');
  return out;
}
const PRE_MAX = 24 * 1024 * 1024; // pré-conversão: guarda até ~24 MB (uns 20-40 s de filme) e espera o play
/**
 * Roda o ffmpeg (com novas tentativas quando o provedor recusa) e entrega a saída a um "feed".
 * Sem ninguém ligado ainda (pré-conversão), guarda na memória; quando o player chega, recebe tudo e continua ao vivo.
 */
function runFeed(job, ss) {
  const feed = { ss, chunks: [], bytes: 0, started: false, ended: false, closed: false, res: null, headSent: false, ff: null };
  feed.log = (t) => { job.log = `${job.log || ''}${t}`.slice(-3000); lastLog = job.log; };
  job.vtt = ''; job.at = ss; job.start = job.copyVideo && ss > 0 ? null : 0;
  const args = ffArgs(job, ss); let attempt = 0;
  const run = () => {
    if (feed.closed) return;
    attempt++;
    const ff = spawn(findFfmpeg(), args, { stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'], windowsHide: true }); feed.ff = ff;
    ff.stdio[3].on('data', (d) => { job.vtt = (job.vtt || '') + d; }); ff.stdio[3].on('error', () => {});
    let crc = ''; ff.stdio[4].on('error', () => {}); ff.stdio[4].on('data', (d) => { crc += d; const tb = /#tb 0: (\d+)\/(\d+)/.exec(crc); const l = /^0,\s*(-?\d+),/m.exec(crc); if (tb && l && job.at === ss) job.start = Math.min(0, (Number(l[1]) * tb[1]) / tb[2]); });
    let errNow = '';
    ff.stderr.on('data', (d) => { errNow += d; feed.log(String(d)); });
    ff.stdout.on('data', (chunk) => {
      feed.started = true;
      if (feed.res) { sendHead(feed); if (!feed.res.write(chunk)) { ff.stdout.pause(); feed.res.once('drain', () => ff.stdout.resume()); } }
      else { feed.chunks.push(chunk); feed.bytes += chunk.length; if (feed.bytes > PRE_MAX) ff.stdout.pause(); }
    });
    ff.on('close', (code, signal) => {
      if (feed.closed) return;
      if (signal && !feed.started) feed.log(`[ffmpeg encerrado pelo sistema: ${signal}]\n`);
      const final = !!signal || /\b(404|410) |not found|Invalid data found/i.test(errNow); // arquivo que não existe: não adianta insistir
      if (!feed.started && attempt < 5 && !final) { feed.log(`[tentativa ${attempt} sem vídeo (código ${code ?? signal}); nova tentativa em ${attempt * 1.5} s]\n`); setTimeout(run, attempt * 1500); return; }
      feed.ended = true; if (feed.res) finishFeed(feed);
    });
    ff.on('error', (e) => feed.log(`[ffmpeg não abriu: ${e.message}]\n`));
  };
  run();
  return feed;
}
function sendHead(feed) { if (feed.headSent) return; feed.headSent = true; feed.res.writeHead(200, { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); }
function finishFeed(feed) { if (!feed.headSent) { feed.headSent = true; feed.res.writeHead(502, { 'Content-Type': 'text/plain' }); } feed.res.end(); }
function killFeed(feed) { feed.closed = true; feed.chunks = []; try { feed.ff?.kill('SIGKILL'); } catch { /* ok */ } }
function attachFeed(feed, res) {
  feed.res = res;
  res.on('close', () => killFeed(feed));
  if (feed.started) { sendHead(feed); for (const c of feed.chunks) res.write(c); feed.chunks = []; feed.bytes = 0; feed.ff?.stdout.resume(); }
  if (feed.ended) finishFeed(feed);
}

function ensureServer() {
  if (server) return Promise.resolve();
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname.startsWith('/p/')) { serveProxy(req, res, u.pathname.slice(3)).catch(() => { try { res.end(); } catch { /* ok */ } }); return; }
      const id = u.pathname.split('/').pop(); const job = jobs.get(id);
      if (!job) { res.writeHead(404).end(); return; }
      if (u.pathname.startsWith('/v/')) { // andamento da conversão a partir de "ss": onde ela começou de verdade e o que já chegou da legenda
        const mine = job.at === Number(u.searchParams.get('ss') || 0); const from = Number(u.searchParams.get('from') || 0);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }).end(JSON.stringify(mine ? { start: job.start, vtt: (job.vtt || '').slice(from) } : { start: null, vtt: '' })); return;
      }
      const ss = Number(u.searchParams.get('ss') || 0);
      // conversão que já começou enquanto a pessoa via a tela do filme: entrega o que já está pronto e segue dali
      let feed = job.pre && job.pre.ss === ss && !job.pre.res && !job.pre.closed && !(job.pre.ended && !job.pre.started) ? job.pre : null;
      if (job.pre && job.pre !== feed) killFeed(job.pre);
      clearTimeout(job.preTimer); job.pre = null;
      if (feed) feed.log('[pré-conversão aproveitada]\n'); else feed = runFeed(job, ss);
      attachFeed(feed, res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => { port = server.address().port; resolve(); });
  });
}

/** Prepara a conversão. Devolve { url, duration } ou { error }. */
export async function startRemux(url, { live = false, transcode = false, height = 1080, duration = 0, audio = 0, sub = -1 } = {}, ua = '') {
  if (!hasFfmpeg()) return { error: 'no-ffmpeg' };
  await ensureServer();
  const input = live ? url : proxied(url, ua);
  // convertendo e com a duração já conhecida pelo player: não precisa ler o arquivo antes (economiza uma abertura inteira)
  const info = live || (transcode && duration > 0) ? { duration, vcodec: '', pix420: false } : await probe(input, '');
  const copyVideo = !transcode && info.vcodec === 'h264' && info.pix420;
  const id = crypto.randomBytes(8).toString('hex');
  jobs.set(id, { url: input, ua: live ? ua : '', copyVideo, height: height === 720 ? 720 : 1080, audio: Math.max(0, Number(audio) || 0), sub: Number.isInteger(sub) ? sub : -1 });
  if (jobs.size > 20) { const old = jobs.keys().next().value; const j = jobs.get(old); if (j?.pre) killFeed(j.pre); jobs.delete(old); }
  return { url: `http://127.0.0.1:${port}/s/${id}`, duration: info.duration, seekable: !live, transcoded: !copyVideo };
}

/** Áudios e legendas do vídeo aberto (o endereço pode ser o do provedor ou o da conversão em andamento). */
export async function tracks(url, ua = '') {
  if (!hasFfmpeg()) return { audio: [], subs: [] };
  await ensureServer();
  const job = url.startsWith(`http://127.0.0.1:${port}/s/`) ? jobs.get(url.split('/').pop().split('?')[0]) : null;
  const i = await probe(job ? job.url : proxied(url, ua), ''); return { audio: i.audio || [], subs: i.subs || [], duration: i.duration };
}

/** Começa a converter antes do play (tela do filme aberta): o play pega o que já está pronto. Some sozinho em 60 s. */
export async function prewarmRemux(url, opts = {}, ua = '') {
  const r = await startRemux(url, { ...opts, live: false, transcode: true }, ua);
  if (r.error) return r;
  const job = jobs.get(r.url.split('/').pop()); const ss = Math.floor(Number(opts.ss) || 0);
  job.pre = runFeed(job, ss); job.pre.log(`[pré-conversão a partir de ${ss} s]\n`);
  job.preTimer = setTimeout(() => { if (job.pre) { killFeed(job.pre); job.pre = null; } }, 60_000);
  return { ...r, ss };
}
export function cancelPrewarm(local) {
  const job = jobs.get(String(local || '').split('/').pop()); if (!job) return;
  clearTimeout(job.preTimer); if (job.pre && !job.pre.res) { killFeed(job.pre); job.pre = null; }
}
