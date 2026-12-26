import { app, BrowserWindow, ipcMain, Menu, session, shell, powerMonitor, clipboard, nativeImage } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { Store } from './store.js';
import { License, ApiError, OS_NAME } from './license.js';
import { Provider } from './xtream.js';
import { Link } from './link.js';
import * as Intel from './intel.js';
import { Tmdb, tmdbImage } from './tmdb.js';
import { SearchIndex } from './searchindex.js';
import { Suggester } from './suggest.js';
import { HomeBuilder } from './homebuilder.js';
import { UserData } from './data.js';
import { ThemeStore } from './theme.js';
import { Updater } from './updater.js';
import { setAppVersion } from './realtime.js';
import { startRemux, tracks, prewarmRemux, cancelPrewarm, hasFfmpeg, probe, ffmpegLog, ffmpegStatus } from './remux.js';

const here = path.dirname(fileURLToPath(import.meta.url));
app.setName('DeltaTV');
// Desempenho de vídeo (como o ExoPlayer com decodificação por hardware): aceleração, cache de disco maior, sem exigir clique para tocar.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disk-cache-size', String(512 * 1024 * 1024));
app.commandLine.appendSwitch('enable-features', process.platform === 'linux'
  ? 'VaapiVideoDecoder,VaapiVideoDecodeLinuxGL,PlatformHEVCDecoderSupport'
  : 'PlatformHEVCDecoderSupport');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let store; let license; let link; let provider = null; let tmdb = null; let data = null; let theme; let updater; let appName = 'Delta TV';
let ready = false; let playing = false; let noticeOpen = false; let homeRun = 0; let homeBusy = null; let lastListSync = 0;
const crashFile = () => path.join(app.getPath('userData'), 'crash.txt');

/* ---------- registro de falhas (como o CrashLog do Android) ---------- */
function logCrash(where, err) {
  try {
    const text = `${new Date().toISOString()} ${where}\nDelta TV ${app.getVersion()} · ${OS_NAME} ${os.release()} · Electron ${process.versions.electron}\n${err?.stack || err}\n`;
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(crashFile(), text.slice(0, 20000));
  } catch { /* sem disco: ignora */ }
}
process.on('uncaughtException', (e) => { logCrash('main', e); console.error(e); });
process.on('unhandledRejection', (e) => { console.error('rejeição sem tratamento', e); });

const send = (channel, payload) => { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); };
const message = (e) => (e instanceof ApiError ? e.message : e?.message && !/fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|aborted/i.test(e.message) ? e.message : 'Sem conexão com o servidor.');
const handle = (name, fn) => ipcMain.handle(name, async (_e, ...args) => {
  try { return { ok: await fn(...args) }; } catch (e) { return { error: message(e), status: e?.status ?? -1 }; }
});

// Fachada que o Link usa para mexer no app
const facade = {
  get license() { return license; },
  get store() { return store; },
  clearCaches() { clearCaches(false); send('clear-cache'); },
  async wipe() {
    dropRef(); link.config = null;
    await license.wipe(); theme.reset();
    await session.defaultSession.clearStorageData().catch(() => {});
    await session.defaultSession.clearCache().catch(() => {});
    send('reset');
  },
  listsChanged() { dropRef(); link.config = null; send('lists-changed'); },
  setConfig(cfg, changed) {
    if (changed) { provider = new Provider(cfg, stableId()); data = new UserData(store, provider.id); send('route-changed'); }
    send('config-changed', { changed, themeVersion: cfg.themeVersion });
  },
};
const ui = {
  // acesso negado/bloqueado pelo painel: esquece a conexão guardada para a tela mostrar o motivo (como no Android)
  send(channel, payload) { if (channel === 'access-lost') { dropRef(); if (link) link.config = null; } send(channel, payload); },
  playing: () => playing,
  appName: () => appName,
  update: () => updater.pump(),
  /** Tela de renovação / cobrança. Um aviso por vez (mesma trava dos outros). */
  renew(offer) { if (!win || win.isDestroyed() || noticeOpen || playing) return false; noticeOpen = true; send('renew', offer); return true; },
  notice(title, text) {
    if (!win || win.isDestroyed() || noticeOpen || !String(text).trim()) return false;
    noticeOpen = true; send('notice', { title, message: text }); return true;
  },
};

const publicState = () => ({
  mac: license.mac, code: license.code, shortId: license.shortId, uploadUrl: license.uploadUrl,
  hasSession: license.hasSession(), registered: license.registered(), pairingUrl: license.pairingUrl, pendingPlaylist: license.pendingPlaylist,
  lists: license.lists.map((l) => ({ name: l.name, id: l.id, state: l.state || '' })), active: license.active,
  online: link.realtime.online, version: app.getVersion(), maxLists: 8, os: OS_NAME, ffmpeg: hasFfmpeg(),
});

// id estável da lista (o mesmo quando o DNS muda): favoritos e progresso ficam presos a ele
const stableId = () => String(license.lists[license.active]?.id || license.active);
const dropRef = () => { provider = null; data = null; homeRun++; homeBusy = null; };
async function ensureProvider() {
  if (provider) return provider;
  const cfg = await license.xtream();
  link.config = cfg; provider = new Provider(cfg, stableId());
  data = new UserData(store, provider.id);
  return provider;
}

function clearCaches(all) {
  provider?.clear(); tmdb?.clear();
  const re = all ? /^(home_plan|home_art|suggest|account|taste|shown)/ : /^(home_plan|home_art|suggest)/;
  store.remove(...Object.keys(store.data).filter((k) => re.test(k)));
  session.defaultSession.clearCache().catch(() => {});
}

/* ---------- títulos para a tela ---------- */
const display = (t, name) => (t === 'live' ? Intel.liveName(name || '') : Intel.cleanTitle(name || '') || String(name || ''));
const slimItem = (t, o) => ({ t, id: Intel.itemId(t, o), name: o.name || '', title: display(t, o.name), art: t === 'live' ? (/^http/.test(o.stream_icon || '') ? o.stream_icon : '') : Intel.itemArt(t, o), ext: o.container_extension || '', gid: String(o.category_id ?? '') });
function titled(plan) {
  return { hero: plan.hero || [], shelves: (plan.shelves || []).map((s) => ({ ...s, entries: s.entries.map((e) => (['vod', 'series'].includes(e.t) && !e.title ? { ...e, title: display(e.t, e.name) } : e)) })) };
}

/* ---------- Início: igual ao Android ----------
   Plano salvo com menos de 30 min: mostra e não remonta. Mais velho: mostra o salvo (sem os eventos), remonta em silêncio e troca uma vez no fim.
   Sem plano salvo: publica cada etapa (no máximo a cada 400 ms) para a tela ir enchendo. */
async function runHome(force) {
  const p = await ensureProvider(); const key = `home_plan:${p.id}`;
  const cached = force ? null : store.get(key, null);
  const stale = !cached || Date.now() - cached.at > 30 * 60_000 || Date.now() < cached.at;
  if (cached) send('home', stale ? { ...cached.plan, shelves: cached.plan.shelves.filter((s) => s.key !== 'events') } : cached.plan);
  if (!stale) return { fresh: true };
  if (homeBusy && !force) return homeBusy;
  const run = ++homeRun; const quiet = !!cached;
  let last = null; let timer = null; let pending = null;
  const flush = () => { timer = null; if (pending && run === homeRun) send('home', pending); pending = null; };
  const publish = (plan) => {
    last = titled(plan); if (quiet) return;
    pending = last; if (!timer) timer = setTimeout(flush, 400);
  };
  homeBusy = (async () => {
    try {
      await new HomeBuilder({ provider: p, tmdb, store, stop: () => run !== homeRun, publish }).run();
      clearTimeout(timer);
      if (run === homeRun && last) { send('home', last); store.set(key, { at: Date.now(), plan: last }); }
      return { fresh: false };
    } catch (e) {
      clearTimeout(timer); if (!quiet && pending && run === homeRun) send('home', pending);
      if (cached) return { fresh: false };
      throw new ApiError(`${message(e)}\nSelecione Início para tentar novamente.`);
    } finally { if (run === homeRun) homeBusy = null; }
  })();
  return homeBusy;
}

/** Como o Roku/Android: confere as listas do aparelho no servidor (no máximo a cada 3 min), sem travar o app. */
async function syncListsInBackground() {
  if (Date.now() - lastListSync < 180_000) return;
  lastListSync = Date.now();
  await license.flushRemovals().catch(() => {});
  const r = await license.syncLists(true).catch(() => null);
  if (!r) return;
  if (!license.hasSession()) { dropRef(); send('lists-changed'); } else if (r.activeRemoved) { dropRef(); link.config = null; send('lists-changed'); }
}

/* ---------- rede ---------- */
function setupNetwork() {
  const ses = session.defaultSession;
  // O provedor não manda CORS (as TVs não precisam): libera para o player embutido e usa o User-Agent que o provedor pede.
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    const h = details.requestHeaders; const ua = link?.config?.userAgent;
    if (ua && /^https?:/.test(details.url) && !details.url.includes('deltatv.com.br') && !details.url.startsWith('http://127.0.0.1')) h['User-Agent'] = ua;
    cb({ requestHeaders: h });
  });
  ses.webRequest.onHeadersReceived((details, cb) => {
    const h = details.responseHeaders || {};
    if (/^https?:/.test(details.url) && !details.url.includes('deltatv.com.br')) {
      for (const k of Object.keys(h)) if (k.toLowerCase().startsWith('access-control-allow-')) delete h[k];
      h['Access-Control-Allow-Origin'] = ['*']; h['Access-Control-Allow-Headers'] = ['*']; h['Access-Control-Expose-Headers'] = ['*'];
    }
    cb({ responseHeaders: h });
  });
}
const localAddresses = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && !a.internal);
function networkKind() {
  const names = Object.entries(os.networkInterfaces()).filter(([, l]) => l.some((a) => !a.internal && a.family === 'IPv4')).map(([n]) => n);
  if (!names.length) return 'Desconectado';
  if (names.some((n) => /^(wl|wlan|wifi|Wi-?Fi|en0)/i.test(n))) return 'Wi-Fi';
  if (names.some((n) => /^(ww|wwan|rmnet|usb)/i.test(n))) return 'Móvel';
  return 'Ethernet';
}
function serverReach() {
  return new Promise((resolve) => {
    const s = net.connect({ host: 'api.deltatv.com.br', port: 443, autoSelectFamily: true, timeout: 8000 });
    const done = (v) => { s.destroy(); resolve(v); };
    s.on('connect', () => done(s.remoteFamily === 'IPv6' ? 'IPv6 confirmado nesta conexão' : 'Conexão por IPv4; IPv6 ainda inconclusivo'));
    s.on('timeout', () => done('Conexão não confirmada')); s.on('error', () => done('Conexão não confirmada'));
  });
}

/* ---------- janela ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 960, minHeight: 600, backgroundColor: '#090B14', title: 'Delta TV', autoHideMenuBar: true, show: false,
    icon: path.join(here, 'renderer', 'icon.png'),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(here, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // a tela travou ou fechou sozinha: registra e recarrega (o app não fica preto)
  win.webContents.on('render-process-gone', (_e, d) => { logCrash('renderer', `${d.reason} (${d.exitCode})`); if (d.reason !== 'clean-exit' && win && !win.isDestroyed()) setTimeout(() => win.reload(), 500); });
  win.webContents.on('unresponsive', () => logCrash('renderer', 'sem resposta'));
  win.on('closed', () => { win = null; });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
  else Menu.setApplicationMenu(null);
  store = new Store(app.getPath('userData'));
  license = new License(store);
  tmdb = new Tmdb(store, license);
  setAppVersion(app.getVersion());
  theme = new ThemeStore(app.getPath('userData'), license);
  updater = new Updater({ store, license, version: app.getVersion(), dir: app.getPath('userData'),
    ask: (latest) => { if (!win || win.isDestroyed() || noticeOpen || playing || !ready) return false; noticeOpen = true; send('update', { latest, current: app.getVersion() }); return true; } });
  link = new Link(facade, ui);
  setupNetwork();

  /* aparelho e pareamento */
  handle('state', () => publicState());
  handle('crash', () => { try { const t = fs.readFileSync(crashFile(), 'utf8'); return t; } catch { return ''; } });
  handle('crash-clear', () => { try { fs.unlinkSync(crashFile()); } catch { /* já apagado */ } });
  handle('renderer-error', (text) => logCrash('tela', String(text).slice(0, 4000)));
  handle('copy', (text) => clipboard.writeText(String(text)));
  handle('register', async () => { const r = await license.register(); link.realtime.nudge(); return r; });
  handle('poll', () => license.poll());
  handle('activate', (a) => license.activate(a));
  handle('qr', (text) => QRCode.toDataURL(String(text), { margin: 1, width: 480, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' } }));
  handle('open-external', (url) => { if (/^https:\/\//.test(String(url))) shell.openExternal(String(url)); });
  handle('set-active', (i) => { license.setActive(Number(i)); dropRef(); link.config = null; });
  handle('remove-list', async (i) => {
    await license.verifyLists().catch(() => {});
    const was = await license.removeList(Number(i)); dropRef(); link.config = null;
    const offline = await license.flushRemovals().then(() => false).catch(() => true);
    return { wasActive: was, offline, hasSession: license.hasSession() };
  });
  handle('verify-lists', () => license.verifyLists());
  handle('sync-lists', async (drop) => { const r = await license.syncLists(!!drop); if (r.added || r.removed || r.activeRemoved) { dropRef(); link.config = null; } return { ...r, hasSession: license.hasSession(), count: license.lists.length }; });
  handle('refresh-lists', async () => {
    const failed = await license.verifyLists().catch(() => license.lists.length);
    await license.flushRemovals().catch(() => {});
    const sync = await license.syncLists(true).catch(() => null);
    if (sync && (sync.added || sync.removed || sync.activeRemoved)) { dropRef(); link.config = null; }
    return { failed, total: license.lists.length, sync, hasSession: license.hasSession() };
  });
  handle('allow-removed', () => license.allowRemoved());
  handle('device-key', () => license.deviceKey());
  handle('refresh-route', () => new Promise((resolve) => link.refreshRoute((ok, code) => resolve({ ok, code }))));
  // como o connect() do Android: sempre busca a configuração de novo (acesso bloqueado/vencido aparece aqui)
  handle('connect', async () => { dropRef(); link.config = null; await ensureProvider(); syncListsInBackground().catch(() => {}); link.expiryCheckSoon?.(1500); return { themeVersion: link.config?.themeVersion ?? '' }; });

  /* tema da revenda */
  handle('theme-load', () => theme.load());
  handle('theme-fetch', (have) => (license.hasSession() ? theme.fetch(have) : null));
  handle('theme-save', (t) => theme.save(t));
  handle('theme-reset', () => theme.reset());
  handle('theme-window', ({ name, icon, bg }) => {
    appName = name || 'Delta TV'; if (!win) return;
    win.setBackgroundColor(bg || '#090B14');
    try { win.setIcon(icon ? nativeImage.createFromDataURL(icon) : path.join(here, 'renderer', 'icon.png')); } catch { /* ambiente sem ícone de janela */ }
  });

  /* renovação do pacote (Pix / InfinitePay) e atualização do app */
  handle('renew-create', (option) => license.clientPost('/renew', { option: Number(option) }));
  handle('renew-check', (id) => license.client(`/renew/${encodeURIComponent(String(id))}`));
  handle('renew-closed', (renewed) => { noticeOpen = false; link.renewClosed(!!renewed); });
  handle('update-check', (force) => updater.check(!!force));
  handle('update-download', () => updater.download((done, total) => send('update-progress', { done, total })));
  handle('update-cancel', () => updater.cancel());
  handle('update-install', async () => { await updater.install(); setTimeout(() => { app.relaunch({ execPath: fs.existsSync('/opt/DeltaTV/deltatv') ? '/opt/DeltaTV/deltatv' : process.execPath }); app.exit(0); }, 1500); return true; });
  handle('screen-ready', () => { if (ready) return; ready = true; updater.check(); setInterval(() => updater.check(), 30 * 60_000); });
  handle('sync-background', () => syncListsInBackground());

  /* catálogo */
  handle('categories', async (type) => {
    const p = await ensureProvider(); const year = new Date().getFullYear();
    return (await p.categories(type)).map((c) => ({ id: String(c.category_id), raw: String(c.category_name ?? ''), name: Intel.folderName(String(c.category_name ?? '')) }))
      .filter((c) => Intel.classify(c.raw, year).type !== 'adult');
  });
  handle('items', async (type, gid) => {
    const p = await ensureProvider();
    return (await p.category(type, gid, 15000)).map((o) => slimItem(type, o)).filter((e) => e.id);
  });
  handle('series-info', async (id) => (await ensureProvider()).seriesInfo(id));
  handle('home', (force) => runHome(!!force));
  handle('user-shelves', async () => {
    await ensureProvider();
    const out = { continue: [], favlive: [], favmedia: [] };
    for (const [k, j] of Object.entries(data.progress())) out.continue.push({ ...j, key: k, title: display(j.kind === 'ep' ? 'series' : 'vod', j.name) });
    out.continue.sort((a, b) => (b.at || 0) - (a.at || 0));
    const once = new Set(); out.continue = out.continue.filter((j) => j.kind !== 'ep' || !j.sid || (!once.has(j.sid) && once.add(j.sid))); // cada série aparece uma vez só
    const favs = Object.entries(data.favorites()).map(([k, j]) => ({ ...j, t: k.slice(0, k.indexOf('/')), title: display(k.slice(0, k.indexOf('/')), j.name) }))
      .sort((a, b) => String(a.name).toLowerCase().localeCompare(String(b.name).toLowerCase()));
    for (const f of favs) (f.t === 'live' ? out.favlive : out.favmedia).push(f);
    return out;
  });
  handle('favorite', async (type, item) => { await ensureProvider(); return data.toggleFavorite(type, item, item.id); });
  handle('is-favorite', async (type, id) => { await ensureProvider(); return data.isFavorite(type, id); });
  handle('progress-save', async (key, value) => { await ensureProvider(); data.saveProgress(key, value); });
  handle('remember', async (type, id, name, played) => { await ensureProvider(); data.remember(type, id, name, !!played); });
  // detalhe: dados do provedor; o TMDB só completa fundo e sinopse quando o provedor não traz (como no Android)
  /** O provedor costuma dizer o formato do vídeo (get_vod_info): HEVC/10 bits já vai direto para a conversão, sem tentar antes. */
  const videoHints = (out, info) => {
    const v = info?.video || {}; const codec = String(v.codec_name || '').toLowerCase();
    out.vcodec = codec; out.vheight = Number(v.height) || 0;
    out.tenBit = /10|12/.test(String(v.pix_fmt || '')) || Number(v.bits_per_raw_sample) > 8;
    out.durationSecs = Number(info?.duration_secs) || 0;
  };
  handle('detail', async (type, item) => {
    const p = await ensureProvider();
    const out = { title: display(type, item.name), backdrop: '', poster: item.art || '', plot: '', cast: '', genre: '', duration: '', rating: '', year: Intel.yearOf(item.name || ''), ext: item.ext || '', seasons: null };
    if (type === 'series') { const s = await p.seriesInfo(item.id); Object.assign(out, pickInfo(s.info, out)); out.seasons = s.seasons; }
    else { const v = await p.vodInfo(item.id).catch(() => null); if (v) { Object.assign(out, pickInfo(v.info, out)); if (v.data?.container_extension) out.ext = v.data.container_extension; videoHints(out, v.info); } }
    if ((!out.backdrop || !out.plot) && tmdb.available) {
      const found = await tmdb.find(item.name, type).catch(() => null); tmdb.save();
      if (found) { if (!out.backdrop && found.backdrop) out.backdrop = tmdbImage('w1280', found.backdrop); if (!out.plot) out.plot = found.overview || ''; }
    }
    return out;
  });
  handle('suggest', async (type, item, year) => {
    const p = await ensureProvider(); const cacheKey = `suggest:${p.id}|${type}|${item.id}`;
    const saved = store.get(cacheKey, null);
    let list; let usedTmdb = false;
    if (saved && Date.now() - saved.at < saved.ttl) list = saved.l;
    else {
      const r = await new Suggester(p, tmdb, data).build(type, { ...item, [type === 'series' ? 'series_id' : 'stream_id']: item.id, category_id: item.gid }, Number(year) || 0).catch(() => ({ items: [], usedTmdb: false }));
      usedTmdb = r.usedTmdb; list = r.items.map((o) => slimItem(type, o));
      if (list.length >= 4) {
        const keys = Object.keys(store.data).filter((k) => k.startsWith('suggest:'));
        if (keys.length > 150) store.remove(...keys);
        store.set(cacheKey, { at: Date.now(), ttl: usedTmdb ? 24 * 3_600_000 : 3_600_000, l: list });
      }
    }
    if (list.length < 4) return [];
    data.markShown(type, list, (o) => o.id);
    return list;
  });
  // busca: até 60 por tipo; informa quando o provedor falhou
  handle('search', async (q) => {
    const p = await ensureProvider(); const term = Intel.norm(String(q)); const idx = new SearchIndex(p);
    const out = { failed: 0 };
    if (!term) return out;
    for (const t of ['live', 'vod', 'series']) {
      try { out[t] = (await idx.search(t, term, 60)).filter((o) => !Intel.isAdultName(` ${Intel.norm(o.name || '')} `)).map((o) => slimItem(t, o)); }
      catch { out[t] = []; out.failed++; }
    }
    return out;
  });
  // busca dentro de um tipo (campo do catálogo): procura em todas as pastas, não só na aberta
  handle('search-type', async (type, q) => {
    const p = await ensureProvider(); const term = Intel.norm(String(q));
    if (!term) return [];
    const year = new Date().getFullYear(); const cats = await p.categories(type).catch(() => []);
    const adult = new Set(cats.filter((c) => Intel.classify(String(c.category_name ?? ''), year).type === 'adult').map((c) => String(c.category_id)));
    return (await new SearchIndex(p).search(type, term, 600)).filter((o) => !adult.has(String(o.category_id)) && !Intel.isAdultName(` ${Intel.norm(o.name || '')} `)).map((o) => slimItem(type, o));
  });
  handle('urls', async (kind, id, ext) => (await ensureProvider()).urls(kind, id, ext));
  handle('provider-key', async () => { await ensureProvider(); return provider.id; });

  /* ajustes */
  handle('account-info', async () => {
    const p = await ensureProvider(); const key = `account:${p.id}`;
    try {
      const j = await p.fetchJson('', 15000);
      const u = j?.user_info || {}; const safe = { user_info: {}, server_info: { timestamp_now: j?.server_info?.timestamp_now || '' } };
      for (const f of ['auth', 'status', 'exp_date', 'is_trial', 'max_connections', 'active_cons', 'created_at']) if (u[f] != null) safe.user_info[f] = u[f];
      store.set(key, safe);
      return { data: safe, note: 'Dados do provedor, atualizados agora.', fresh: true };
    } catch {
      const saved = store.get(key, null);
      if (saved) return { data: saved, note: 'Última consulta salva. Sem resposta do provedor agora.', fresh: false };
      throw new ApiError('Não foi possível consultar a conta agora. Tente novamente mais tarde.');
    }
  });
  handle('account-cached', async () => { const p = await ensureProvider(); return store.get(`account:${p.id}`, null); });
  handle('device-info', () => {
    const v4 = localAddresses().find((a) => a.family === 'IPv4');
    return { model: `${os.hostname()} · ${os.arch()}`, system: `${OS_NAME} ${os.release()}`, network: networkKind(), ip: v4?.address || '-', online: link.realtime.online, ffmpeg: hasFfmpeg() };
  });
  handle('ipv6-test', async () => {
    const v6 = localAddresses().filter((a) => a.family === 'IPv6');
    const phone = v6.some((a) => /^[23]/.test(a.address)) ? 'IPv6 no aparelho: endereço global informado'
      : v6.length ? 'IPv6 no aparelho: apenas endereço local' : 'IPv6 no aparelho: não informado pelo sistema';
    return { local: phone, server: `Servidor Delta: ${await serverReach()}` };
  });
  handle('tmdb-setting', (on) => { if (on !== undefined) { store.set('tmdb_on', !!on); store.remove('tmdb_dead'); tmdb.deadUntil = 0; } return store.get('tmdb_on', true); });
  handle('clear-cache', () => clearCaches(false));
  handle('refresh-home', () => { homeRun++; homeBusy = null; if (provider) store.remove(`home_plan:${provider.id}`); });
  handle('clear-favorites', async () => { await ensureProvider(); data.clearFavorites(); });
  handle('clear-progress', async () => { await ensureProvider(); data.clearProgress(); });

  /* player */
  // Diagnóstico da janela de erro do player: ambiente, resposta do servidor do vídeo e formato. Usuário e senha saem mascarados.
  handle('diagnose', async (url) => {
    const cfg = link.config || {};
    const secrets = [cfg.username, cfg.password].filter((s) => s && String(s).length >= 2).flatMap((s) => [String(s), encodeURIComponent(String(s))]);
    const mask = (text) => { let t = String(text || ''); for (const s of secrets) t = t.split(s).join(s === cfg.password || s === encodeURIComponent(cfg.password || '') ? '***SENHA***' : '***USUARIO***'); return t; };
    const http = []; let target = String(url || '');
    if (/^https?:/.test(target)) {
      for (let hop = 0; hop < 5; hop++) {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 10000); const t0 = Date.now();
        try {
          const r = await fetch(target, { redirect: 'manual', signal: ctl.signal, headers: { Range: 'bytes=0-1023', ...(cfg.userAgent ? { 'User-Agent': cfg.userAgent } : {}) } });
          http.push(`${r.status} ${mask(target)} (${Date.now() - t0} ms) tipo=${r.headers.get('content-type') || '-'} tamanho=${r.headers.get('content-range')?.split('/')[1] || r.headers.get('content-length') || '-'}`);
          try { await r.body?.cancel(); } catch { /* ok */ }
          const loc = r.headers.get('location');
          if (r.status >= 300 && r.status < 400 && loc) { target = new URL(loc, target).href; continue; }
        } catch (e) { http.push(`FALHOU ${mask(target)}: ${e.name === 'AbortError' ? 'sem resposta em 10 s' : (e.cause?.code || e.message)}`); }
        finally { clearTimeout(tm); }
        break;
      }
    }
    const media = /^https?:/.test(String(url || '')) && hasFfmpeg() ? await probe(String(url), cfg.userAgent || '').catch(() => null) : null;
    let gpu = {}; try { gpu = app.getGPUFeatureStatus(); } catch { /* sem GPU */ }
    return {
      app: `Delta TV ${app.getVersion()} · ${OS_NAME} ${os.release()} · ${os.arch()} · Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
      gpu: `video_decode=${gpu.video_decode || '-'} gpu_compositing=${gpu.gpu_compositing || '-'}`,
      ffmpeg: ffmpegStatus(),
      url: mask(url), http, media: media ? { ...media, error: mask(media.error || '') } : null, ffmpegLog: mask(ffmpegLog()).trim().split('\n').slice(-12).join('\n'),
      provider: cfg.userAgent ? 'User-Agent próprio do provedor' : 'User-Agent padrão',
    };
  });
  handle('probe', (url) => probe(String(url), link.config?.userAgent || ''));
  handle('remux', (url, opts) => startRemux(url, opts || {}, link.config?.userAgent || ''));
  handle('tracks', (url) => tracks(String(url), link.config?.userAgent || ''));
  handle('remux-prewarm', (url, opts) => prewarmRemux(url, opts || {}, link.config?.userAgent || ''));
  handle('remux-cancel', (local) => { cancelPrewarm(local); return true; });
  handle('report', (payload) => link.report(payload));
  handle('telemetry-seconds', () => link.telemetrySeconds);
  handle('failover', () => new Promise((resolve) => link.requestFailover((ok) => resolve(ok))));
  handle('player-state', (isPlaying) => { playing = !!isPlaying; if (!playing) link.pump(); });
  handle('notice-closed', () => { noticeOpen = false; link.noticeClosed(); });
  handle('start-link', () => { link.foreground(); link.refreshRoute(); license.flushRemovals().catch(() => {}); });
  handle('is-fullscreen', () => !!win?.isFullScreen());
  handle('fullscreen', (on) => { if (win) win.setFullScreen(on === undefined ? !win.isFullScreen() : !!on); return win?.isFullScreen(); });

  createWindow();
  link.foreground();
  powerMonitor.on('resume', () => { link.realtime.nudge(); link.refreshRoute(); });
  app.on('activate', () => { if (!win) createWindow(); });
});

function pickInfo(info, base) {
  if (!info) return {};
  const b = Array.isArray(info.backdrop_path) ? info.backdrop_path[0] : info.backdrop_path;
  const year = String(info.releasedate || info.releaseDate || info.release_date || '').slice(0, 4) || base.year;
  const rating = info.rating && !['0', 'null', '0.0'].includes(String(info.rating)) ? String(info.rating) : '';
  return {
    backdrop: /^http/.test(b || '') ? b : '', plot: info.plot || info.description || '', cast: info.cast || info.actors || '', genre: info.genre || '',
    duration: info.duration && info.duration !== 'null' ? String(info.duration) : (info.episode_run_time ? `${info.episode_run_time} min` : ''), rating, year,
    poster: /^http/.test(info.cover_big || info.movie_image || info.cover || '') ? (info.cover_big || info.movie_image || info.cover) : base.poster,
  };
}

app.on('window-all-closed', () => { link?.background(); app.quit(); });
