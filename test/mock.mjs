// Servidor de teste para a compilação : imita a API do Delta TV e um provedor Xtream.
// Uso: node test/mock.mjs <pasta com v4k.mp4, v.mp4, live.ts e poster.jpg>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DIR = process.argv[2] || '.';
let polls = 0;
const json = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
const BASE = 'http://127.0.0.1:8777';
const CATS = {
  live: ['Abertos', 'Esportes', 'Jogos de Hoje', 'Canais | Infantil'],
  vod: ['Lançamentos 4K', 'Ação', 'FILMES | Netflix', 'Infantil', 'Adultos XXX', 'Coleção do Zé'],
  series: ['Séries', 'SÉRIES | Prime Video', 'Desenhos'],
};
const hh = (min) => { const d = new Date(Date.now() + min * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const NAMES = {
  live: { 1: ['Canal Um HD', 'Canal Dois FHD', 'GLOBO MA FHD', 'SBT HD', 'RECORD HD', 'BAND FHD'], 2: ['ESPN HD', 'SPORTV 2 FHD', 'PREMIERE HD'],
    3: ['BRASILEIRAO | Flamengo x Palmeiras - ' + hh(-1) + ' (PREMIERE)', 'NBA | Lakers x Bulls ' + hh(90), 'SEM JOGOS'], 4: ['CARTOON NETWORK HD', 'GLOOB HD', 'NICKELODEON HD'] },
  vod: { 1: ['22 de Julho 4K [Hybrid]', 'Os Guardiões (2024)', 'Fúria Total', 'Aurora 4K', 'Vento Norte (2026)', 'Maré Alta (2025)', 'O Último Trem'], 2: ['Golpe Duplo (2023)', 'Corrida Final', 'Zona de Fuga', 'Alvo Certo (2025)', 'Ponto Cego', 'Guardiões do Fogo (2022)'],
    3: ['Cidade Submersa (2026)', 'A Carta', 'Neblina (2025)', 'Linha Vermelha', 'Dois Mundos', 'O Farol'], 4: ['Turma do Balão', 'O Peixe Azul', 'Trenzinho'], 5: ['Proibido'], 6: ['Raridade', 'Achado'] },
  series: { 1: ['Noite Vermelha', 'Cidade Alta'], 2: ['O Arquivo', 'Rota 9', 'Sem Volta', 'Laços', 'Verão 98', 'Contrato'], 3: ['Patrulha Verde', 'Robozinhos'] },
};
function streams(t, cid) {
  return (NAMES[t][cid] || []).map((name, i) => {
    const id = (t === 'live' ? 100 : t === 'vod' ? 201 : 301) + (cid - 1) * 20 + i;
    const o = { num: i + 1, name, category_id: String(cid), added: String(1797700000 + id), rating: '7.5' };
    if (t === 'series') Object.assign(o, { series_id: id, cover: `${BASE}/poster.jpg` });
    else Object.assign(o, { stream_id: id, stream_icon: `${BASE}/poster.jpg`, container_extension: id === 202 ? 'mkv' : 'mp4' });
    return o;
  });
}
// tema da revenda: desligado no começo (o visual padrão é fotografado primeiro); /_tema?n=1 liga e avisa pelo canal em tempo real
let offer = '', paid = false;
const CHARGE = { id: 'c1', provider: 'mercadopago', amount: 'R$ 35,00', period: '1 mês', pixCode: '00020126580014br.gov.bcb.pix0136teste-deltatv5204000053039865406035.005802BR6304ABCD' };
let theme = 0, update = false; let themeCalls = 0; const sockets = new Set();
const themeVersion = () => (theme ? `abcd1234-${theme}` : '0');
const THEME = () => ({ schema: 1, version: themeVersion(), appName: 'Play Norte', images: { logo: `${BASE}/logo.png`, background: `${BASE}/fundo.jpg` },
  colors: { accent: '#E0582A', background: '#0C1412', panel: '#12211D', card: '#183029', text: '#F4FFF9', cursor: '#FFD23F' }, effects: { blur: 12, dim: 55, saturation: 100, filter: 'none', gradient: 'bottom' } });
function frame(o) { const b = Buffer.from(JSON.stringify(o)); return b.length < 126 ? Buffer.concat([Buffer.from([0x81, b.length]), b]) : Buffer.concat([Buffer.from([0x81, 126, b.length >> 8, b.length & 255]), b]); }
function unframe(b) { const n = b[1] & 127; const at = n === 126 ? 4 : 2; const len = n === 126 ? b.readUInt16BE(2) : n; const m = b.subarray(at, at + 4); return Buffer.from(b.subarray(at + 4, at + 4 + len).map((x, i) => x ^ m[i % 4])).toString(); }
function sendFile(req, res, file, type) {
  const st = fs.statSync(file); const r = req.headers.range;
  if (r) {
    const [s, e] = r.replace('bytes=', '').split('-'); const a = +s;
    if (a >= st.size) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
    const b = Math.min(e ? +e : st.size - 1, st.size - 1);
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1, 'accept-ranges': 'bytes' });
    return fs.createReadStream(file, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes' });
  fs.createReadStream(file).pipe(res);
}
http.createServer((req, res) => {
  const u = new URL(req.url, BASE); const p = u.pathname;
  let body = ''; req.on('data', (c) => { body += c; });
  req.on('end', () => {
    if (p.endsWith('/client/register')) return json(res, { status: 'awaiting_configuration', pairing: { registrationToken: 'tok', url: 'https://deltatv.com.br/p/TESTE' } });
    if (p.endsWith('/client/register/status')) { polls++; if (polls < 3) return json(res, { status: 'awaiting_configuration' }); return json(res, { status: 'configured_partner', activations: [{ status: 'configured_partner', listName: 'Lista Teste', activationId: 'act1', tokens: { accessToken: 'acc', refreshToken: 'ref' } }] }); }
    if (p.endsWith('/client/xtream')) return json(res, { baseUrl: `${BASE}/xt`, username: 'u', password: 'p', userAgent: '', telemetryToken: 'tt', selectedProviderId: 'prov1', themeVersion: themeVersion() });
    if (p.endsWith('/client/status')) return json(res, { status: 'configured_partner', activationId: 'act1', listName: 'Lista Teste' });
    if (p.endsWith('/client/lists')) return json(res, { lists: [{ activationId: 'act1', listName: 'Lista Teste', allowed: true, configured: true }] });
    if (p.endsWith('/device-key')) return json(res, { key: '123456', ttlSeconds: 300 });
    if (p === '/_atualiza') { update = true; return json(res, { ok: true }); }
    if (p === '/_tema') { theme = +u.searchParams.get('n'); for (const k of sockets) k.write(frame({ type: 'check-status', topic: 'theme', scope: 'targeted' })); return json(res, { theme, themeCalls, sockets: sockets.size }); }
    if (p.endsWith('/client/theme')) { themeCalls++; const v = u.searchParams.get('v'); console.log(`tema pedido com v=${v}, atual ${themeVersion()}`); return json(res, v === themeVersion() ? { version: v, unchanged: true } : { version: themeVersion(), theme: theme ? THEME() : null }); }
    if (p.endsWith('/client/app-update')) { console.log('atualização: ' + u.search); return json(res, { updateAvailable: update && fs.existsSync(path.join(DIR, 'novo.deb')), latest: { version: '99.0.0', name: 'Delta TV', downloadUrl: `${BASE}/novo.deb`, fileSize: fs.statSync(path.join(DIR, 'novo.deb'), { throwIfNoEntry: false })?.size, changelog: 'Temas da revenda\nTela inicial nova\nAtualização pelo próprio app' } }); }
    if (p === '/novo.deb') return sendFile(req, res, path.join(DIR, 'novo.deb'), 'application/octet-stream');
    if (p.endsWith('/client/tmdb')) { const q = u.searchParams.get('path'); if (q.includes('/')) { const t = new URLSearchParams(u.searchParams.get('query')).get('query') || ''; return json(res, { results: q.startsWith('search') ? [{ id: 7, title: t, name: t, poster_path: '/teste.jpg', backdrop_path: null, overview: 'Sinopse em português vinda do TMDB para ' + t + '.' }] : q.endsWith('recommendations') ? [{ id: 8, title: 'Ponto Cego', name: 'Rota 9' }, { id: 9, title: 'A Carta', name: 'Sem Volta' }] : [] }); } return json(res, { message: 'nf' }, 404); }
    if (p === '/_cobra') { offer = u.searchParams.get('t'); for (const k of sockets) k.write(frame({ type: 'check-status', topic: offer === 'charge' ? 'renew-charge' : 'expiry-notice', scope: 'targeted' })); return json(res, { offer }); }
    if (p === '/_paga') { paid = true; return json(res, { ok: 1 }); }
    if (p.endsWith('/renew/offer')) return json(res, !offer ? { visible: false } : { visible: true, key: `k-${offer}`, title: 'Deseja renovar seu pacote hoje?', message: 'Seu pacote vence amanhã.', ...(offer === 'charge' ? { charge: CHARGE } : { options: [{ index: 0, label: 'Plano atual · 1 mês', amount: 'R$ 35,00', current: true }, { index: 1, label: '3 meses', amount: 'R$ 99,00' }] }) });
    if (p.endsWith('/client/renew')) { console.log('renovar: ' + req.method + ' ' + body); paid = false; return json(res, CHARGE); }
    if (p.includes('/client/renew/')) return json(res, { status: paid ? 'paid' : 'pending', message: 'Renovado até 26/01/2027.' });
    if (p === '/logo.png') return sendFile(req, res, path.join(DIR, 'logo.png'), 'image/png');
    if (p === '/fundo.jpg') return sendFile(req, res, path.join(DIR, 'fundo.jpg'), 'image/jpeg');
    if (p.includes('/heartbeat/')) return json(res, { ok: true });
    if (p === '/poster.jpg') return sendFile(req, res, path.join(DIR, 'poster.jpg'), 'image/jpeg');
    if (p === '/xt/player_api.php') {
      const a = u.searchParams.get('action'); const cid = u.searchParams.get('category_id');
      const t = a?.includes('live') ? 'live' : a?.includes('series') ? 'series' : 'vod';
      if (!a) return json(res, { user_info: { username: 'u', password: 'p', auth: 1, status: 'Active', exp_date: String(Math.floor(Date.now() / 1000) + 5 * 86400 + 600), max_connections: '2', active_cons: '1', created_at: '1700000000' }, server_info: { timestamp_now: Math.floor(Date.now() / 1000) } });
      if (a.endsWith('_categories')) return json(res, CATS[t].map((n, i) => ({ category_id: String(i + 1), category_name: n })));
      if (a === 'get_live_streams' || a === 'get_vod_streams' || a === 'get_series') return json(res, cid ? streams(t, cid) : CATS[t].flatMap((_, i) => streams(t, i + 1)));
      if (a === 'get_vod_info') return json(res, { info: { plot: 'Filme de teste do provedor.', genre: 'Ação', duration: '01:05:00', rating: '7.4', releasedate: '2025-07-22', backdrop_path: [`${BASE}/poster.jpg`] }, movie_data: { container_extension: u.searchParams.get('vod_id') === '202' ? 'mkv' : 'mp4' } });
      if (a === 'get_series_info') return json(res, { info: { plot: 'Série de teste.', cover: `${BASE}/poster.jpg` }, episodes: { 1: [1, 2, 3].map((n) => ({ id: 900 + n, episode_num: n, title: `Episódio ${n}`, container_extension: 'mp4', info: { plot: 'Resumo do episódio.' } })), 2: [1, 2].map((n) => ({ id: 910 + n, episode_num: n, title: `Episódio ${n}`, container_extension: 'mp4' })) } });
    }
    if (p.startsWith('/xt/live/')) {
      // canal ao vivo: o mesmo trecho TS repetido, em tempo real
      res.writeHead(200, { 'content-type': 'video/mp2t' });
      const buf = fs.readFileSync(path.join(DIR, 'live.ts')); let n = 0;
      const next = () => { if (res.destroyed || n++ > 40) return res.end(); res.write(buf); setTimeout(next, 9500); };
      return next();
    }
    if (p.startsWith('/xt/movie/') || p.startsWith('/xt/series/')) return sendFile(req, res, path.join(DIR, /\/201\./.test(p) ? 'v4k.mp4' : p.endsWith('.mkv') ? 'v.mkv' : 'v.mp4'), 'video/mp4');
    json(res, { message: 'nf' }, 404);
  });
}).on('upgrade', (req, sock) => {
  // canal em tempo real (WebSocket), o mínimo: autentica, responde "ready" e manda os avisos do teste
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  sock.on('data', (b) => { if ((b[0] & 15) !== 1) return; try { const m = JSON.parse(unframe(b)); if (m.type === 'auth') { console.log(`canal: auth build=${m.build} appVersion=${m.appVersion}`); sockets.add(sock); sock.write(frame({ type: 'ready' })); } else if (m.type === 'heartbeat') sock.write(frame({ type: 'heartbeat-ack' })); } catch {} });
  sock.on('close', () => sockets.delete(sock)); sock.on('error', () => sockets.delete(sock));
}).listen(8777, '127.0.0.1', () => console.log('mock em 8777'));
