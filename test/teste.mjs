// Teste automático do app de verdade (Electron): percorre as telas, toca vídeos, renovação, cobrança, tema e fotografa.
// Uso: xvfb-run node test/teste.mjs <pasta com os vídeos> <pasta das fotos> [caminho do app instalado]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { _electron } = require(process.env.PLAYWRIGHT || 'playwright-core');
const [media, out, installed] = process.argv.slice(2); const root = path.resolve(import.meta.dirname, '..');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const M = 'http://127.0.0.1:8777'; const home = path.join(out, 'perfil'); fs.mkdirSync(home, { recursive: true });
const mock = spawn('node', [path.join(root, 'test/mock.mjs'), media]); let log = ''; mock.stdout.on('data', (d) => { log += d; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const ok = (what, cond, extra = '') => { if (!cond) bad++; console.log(`${cond ? 'ok    ' : 'FALHOU'} ${what}${extra ? ` · ${extra}` : ''}`); };
const env = { ...process.env, DELTATV_API: M, XDG_CONFIG_HOME: home };
const start = () => _electron.launch({ executablePath: installed || path.join(root, 'node_modules/electron/dist/electron'), args: [...(installed ? [] : [root]), '--no-sandbox'], env });
await wait(800);
let app = await start(); let w = await app.firstWindow(); const errors = []; const listen = () => { w.on('pageerror', (e) => errors.push(e.message)); w.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); }; listen();
await w.setViewportSize({ width: 1280, height: 760 }).catch(() => {});
const shot = (n) => w.screenshot({ path: path.join(out, `${n}.png`) });
const see = (sel, ms = 15000) => w.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
const text = (sel) => w.textContent(sel).catch(() => ''); const get = (p) => fetch(M + p).then((r) => r.json());
const tag = (name) => w.click(`.nav[data-nav=${name}]`);
try {
  ok('ativação e início', await see('.shelf', 40000)); await wait(4000); await shot('01-inicio');
  await tag('vod'); await see('.grid .tile'); await wait(500); await shot('02-filmes');
  // MP4 comum
  await w.click('.tile[title^="Fúria"]'); ok('detalhe', await see('.detail .btn.primary')); await wait(1200); await shot('03-detalhe'); await w.click('.detail .btn.primary');
  await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 20000 }); await wait(1500);
  const st = () => w.evaluate(() => { const p = window.__player; const v = p.video; const r = v.getBoundingClientRect(); return { mode: p.mode, pos: p.position(), dur: p.duration(), w: v.videoWidth, rate: v.playbackRate, fit: getComputedStyle(v).objectFit, box: [Math.round(r.width), Math.round(r.height)], audio: p.audio, sub: p.sub, cues: p.cueTrack?.cues?.length || 0, now: p.cueTrack?.activeCues?.[0]?.text || '' }; });
  let s = await st(); ok('MP4 toca direto', s.mode === 'file' && s.w === 1280, JSON.stringify(s));
  for (const [n, fit] of [['Preencher', 'cover'], ['Esticar', 'fill'], ['16:9', 'fill'], ['4:3', 'fill']]) { await w.keyboard.press('z'); s = await st(); ok(`tela: ${n}`, (await text('.player .pill')) === `Tela: ${n}` && s.fit === fit, s.box.join('x')); }
  await w.mouse.move(600, 400); await shot('04-player-4x3'); await w.keyboard.press('z');
  await w.keyboard.press('a'); await see('.menu2 .opt'); await wait(300); await shot('05-player-menu'); await w.click('.opt:text("1,5x")'); await wait(300); ok('velocidade 1,5x', (await st()).rate === 1.5);
  await w.keyboard.press('Backspace'); await wait(800);
  // MKV com dois áudios e legenda
  await tag('vod'); await see('.grid .tile'); await w.click('.tile[title^="Os Guardi"]'); await see('.detail .btn.primary'); await w.click('.detail .btn.primary');
  await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 30000 }); await wait(4000); s = await st(); ok('MKV toca pelo conversor', s.mode === 'remux' && s.w === 1280, JSON.stringify(s));
  await w.keyboard.press('a'); await see('.menu2 .opt.on'); await wait(300); await shot('06-player-mkv-menu'); const items = await w.$$eval('.menu2 .opt', (l) => l.map((x) => x.textContent)); ok('áudios e legenda na lista', items.includes('Português') && items.includes('Inglês') && items.some((x) => x.includes('Completa')), items.join(' | '));
  const before = (await st()).pos; await w.click('.opt:text("Completa")'); await wait(500); await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 30000 }); await wait(4000); s = await st(); ok('legenda aparece no mesmo ponto', s.cues > 0 && s.pos >= before - 1, JSON.stringify({ ...s, before })); await w.waitForFunction(() => window.__player.cueTrack.activeCues?.length, null, { timeout: 6000 }).catch(() => {}); await shot('07-player-legenda');
  await w.evaluate(() => window.__player.setPosition(60)); await wait(5000); s = await st(); const want = Math.floor(s.pos / 4) + 1; ok('legenda certa depois de avançar', s.pos > 50 && (s.now === '' || s.now.includes(`número ${want} `)), `${s.pos.toFixed(1)}s "${s.now}"`);
  const p1 = (await st()).pos; await w.keyboard.press('ArrowRight'); await wait(5000); s = await st(); ok('seta para a direita sempre avança', s.pos > p1 + 6, `${p1.toFixed(1)} -> ${s.pos.toFixed(1)}`);
  await w.keyboard.press('a'); await see('.menu2 .opt.on'); await w.click('.opt:text("Inglês")'); await wait(500); await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 30000 }); await wait(2500); s = await st(); ok('troca de áudio mantém ponto e legenda', s.audio === 1 && s.sub === 0 && s.pos > 50 && s.cues > 0, JSON.stringify(s));
  await w.keyboard.press('Backspace'); await wait(800);
  // 4K HEVC 10 bits
  await tag('vod'); await see('.grid .tile'); await w.click('.tile[title^="22 de Julho"]'); await see('.detail .btn.primary'); await w.click('.detail .btn.primary'); await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 60000 }).catch(() => {}); await wait(1500); s = await st(); ok('4K HEVC 10 bits toca', s.w > 0, JSON.stringify(s)); await w.keyboard.press('Backspace'); await wait(800);
  // série: fim do episódio passa para o próximo
  await tag('series'); await see('.grid .tile'); await w.click('.grid .tile'); await see('.eps .ep'); await w.click('.eps .ep'); await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 30000 }); await wait(1000); await w.evaluate(() => { window.__player.setPosition(68.5); }); await wait(5000);
  ok('próximo episódio sozinho', await w.evaluate(() => window.__player?.index === 1), await text('.player .hud b')); await w.evaluate(() => { const p = window.__player; if (p.index === 1) p.setPosition(5); }); await w.keyboard.press('Backspace'); await wait(700);
  await tag('home'); await see('.shelf[data-key=continue]'); await wait(1200); const cont = await w.$$eval('.shelf[data-key=continue] .tile', (l) => l.map((x) => x.title)); ok('continuar assistindo no próximo episódio, uma vez', cont.filter((x) => /Episódio/.test(x)).length === 1 && cont.some((x) => /Episódio 2/.test(x)), cont.join(' | ')); await shot('08-continuar');
  // ao vivo
  await tag('live'); await see('.lrow'); await w.click('.lrow'); await w.waitForFunction(() => window.__player?.loaded, null, { timeout: 30000 }).catch(() => {}); await wait(800); ok('canal ao vivo', (await st()).w > 0, await text('.player .pos')); await w.mouse.move(500, 300); await shot('09-aovivo');
  // cobrança com vídeo aberto: espera o vídeo acabar
  await get('/_cobra?t=charge'); await wait(2500); ok('cobrança não aparece por cima do vídeo', !(await w.$('.wizard'))); await w.keyboard.press('Backspace');
  ok('cobrança da revenda no QR', await see('.pay .q img[src^=data]', 6000) && (await text('.wizard .k')) === 'COBRANÇA DA SUA REVENDA'); await wait(500); await shot('10-cobranca'); await get('/_paga'); ok('pagamento reconhecido', await see('.wizard h1:text("Pagamento recebido")', 9000), await text('.wizard .p')); await shot('11-pago'); await w.keyboard.press('Escape'); await wait(500);
  await app.evaluate(() => {}); await wait(20000); await get('/_cobra?t=ask'); ok('pergunta de renovação', await see('.wizard h1:text("Deseja renovar")', 15000)); await wait(300); await shot('12-renovar'); await w.click('.wizard .btn.primary'); await see('.plan'); await shot('13-planos'); await w.click('.plan >> nth=1'); ok('Pix gerado', await see('.pay .q img[src^=data]')); await w.keyboard.press('Escape'); await wait(600); ok('fechou', !(await w.$('.wizard')));
  // ajustes
  await tag('settings'); await wait(1500); await shot('14-ajustes'); await w.click('.smenu .fb >> nth=6'); await wait(400); await shot('15-sobre');
  // tema: chega pelo canal em tempo real
  await tag('home'); await wait(800); const t0 = Date.now(); await get('/_tema?n=1'); const themed = await w.waitForFunction(() => document.documentElement.classList.contains('themed'), null, { timeout: 15000 }).then(() => true, () => false); ok('tema chega com o app aberto', themed, `${Date.now() - t0} ms · título "${await w.title()}"`); await wait(2500); await shot('16-tema-inicio');
  await tag('vod'); await see('.grid .tile'); await wait(500); await shot('17-tema-filmes'); await w.click('.grid .tile'); await see('.detail'); await wait(1000); await shot('18-tema-detalhe');
  await tag('settings'); await wait(1200); await shot('19-tema-ajustes'); await w.click('.smenu .fb >> nth=1'); await w.click('.btn:has-text("Adicionar nova lista")'); await wait(1500); await shot('20-tema-conectar'); await w.click('.btn:has-text("VOLTAR")'); await wait(600);
  // reabrir: abre com o tema guardado, sem baixar de novo
  await app.close(); await wait(1500); const calls = (log.match(/tema pedido/g) || []).length; app = await start(); w = await app.firstWindow(); listen(); await w.setViewportSize({ width: 1280, height: 760 }).catch(() => {}); await see('.loader', 5000); await shot('21-tema-carregando'); await see('.shelf'); await wait(1500);
  ok('reabre com o tema sem baixar de novo', await w.evaluate(() => document.documentElement.classList.contains('themed-bg')) && (log.match(/tema pedido/g) || []).length === calls);
  await get('/_tema?n=0'); ok('volta ao padrão', await w.waitForFunction(() => !document.documentElement.classList.contains('themed'), null, { timeout: 15000 }).then(() => true, () => false)); await wait(1500); await shot('22-padrao');
  // atualização
  await get('/_atualiza'); await tag('settings'); await w.click('.smenu .fb >> nth=6'); await w.click('.btn:has-text("Procurar atualização")'); ok('pergunta de atualização', await see('.wizard h1:text("Nova versão")', 8000)); await shot('23-atualizar'); await w.keyboard.press('Escape'); await wait(300); await shot('24-depois');
  if (installed) { await w.click('.wizard .btn.primary'); await wait(400); await shot('25-baixando'); ok('instalando', await see('.wizard h1:text("Instalando")', 60000)); await shot('26-instalando'); const gone = await Promise.race([new Promise((r) => app.process().once('exit', () => r(true))), wait(120000).then(() => false)]); if (!gone) console.log(await text('.wizard')); ok('instalou e fechou para reabrir', gone); }
  else { await w.click('.wizard .btn:has-text("Continuar sem")'); }
} catch (e) { bad++; console.log('ERRO', e.message); await shot('99-erro').catch(() => {}); }
console.log('erros da tela:', errors.length ? [...new Set(errors)].slice(0, 12) : 'nenhum'); console.log(log);
await app.close().catch(() => {}); mock.kill(); process.exit(bad ? 1 : 0);
