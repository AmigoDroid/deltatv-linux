// Delta TV para computador: porta fiel do app Android (MainActivity, HomeView, ConnectScreen, SettingsScreen, PlayerActivity, Warm).
import { theme } from './theme.js';
const { call, on } = window.delta;
const $app = document.getElementById('app');
const $layer = document.getElementById('layer');

/* ======================= utilidades ======================= */
// h() ignora false/null/undefined e achata listas; mount() troca o conteúdo com a mesma regra (nunca aparece "false" na tela).
const add = (el, kids) => { for (const k of [kids].flat(Infinity)) if (k != null && k !== false && k !== true && k !== '') el.append(k.nodeType ? k : document.createTextNode(String(k))); return el; };
const h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  return add(el, kids);
};
const mount = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* cheio */ } },
};
const hex = (n) => `#${((Number(n) || 0) & 0xFFFFFF).toString(16).padStart(6, '0')}`;
const fmtTime = (s) => { s = Math.max(0, Math.floor(s || 0)); const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); return (hh ? `${hh}:${String(mm).padStart(2, '0')}` : String(mm)) + `:${String(s % 60).padStart(2, '0')}`; };
const plain = (t) => String(t || '').normalize('NFD').replace(/\p{Mn}+/gu, '').toLowerCase();
const icon = (name, cls = 'ic') => h('img', { class: cls, src: `img/${name}.png`, alt: '' });
const PATH = {
  home: 'M10,20v-6h4v6h5v-8h3L12,3 2,12h3v8z',
  live: 'M21,6h-7.59l3.29,-3.29L16,2l-4,4 -4,-4 -0.71,0.71L10.59,6H3c-1.1,0 -2,0.89 -2,2v12c0,1.1 0.9,2 2,2h18c1.1,0 2,-0.9 2,-2V8c0,-1.11 -0.9,-2 -2,-2zM21,20H3V8h18v12z',
  vod: 'M18,4l2,4h-3l-2,-4h-2l2,4h-3l-2,-4H8l2,4H7L5,4H4c-1.1,0 -1.99,0.9 -1.99,2L2,18c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2V4h-4z',
  series: 'M4,6H2v14c0,1.1 0.9,2 2,2h14v-2H4V6zM20,2H8c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V4c0,-1.1 -0.9,-2 -2,-2zM12,14.5v-9l6,4.5 -6,4.5z',
  search: 'M15.5,14h-0.79l-0.28,-0.27C15.41,12.59 16,11.11 16,9.5 16,5.91 13.09,3 9.5,3S3,5.91 3,9.5 5.91,16 9.5,16c1.61,0 3.09,-0.59 4.23,-1.57l0.27,0.28v0.79l5,4.99L20.49,19l-4.99,-5zM9.5,14C7.01,14 5,11.99 5,9.5S7.01,5 9.5,5 14,7.01 14,9.5 11.99,14 9.5,14z',
  favs: 'M12,21.35l-1.45,-1.32C5.4,15.36 2,12.28 2,8.5 2,5.42 4.42,3 7.5,3c1.74,0 3.41,0.81 4.5,2.09C13.09,3.81 14.76,3 16.5,3 19.58,3 22,5.42 22,8.5c0,3.78 -3.4,6.86 -8.55,11.54L12,21.35z',
  settings: 'M19.14,12.94c0.04,-0.3 0.06,-0.61 0.06,-0.94 0,-0.32 -0.02,-0.64 -0.07,-0.94l2.03,-1.58c0.18,-0.14 0.23,-0.41 0.12,-0.61l-1.92,-3.32c-0.12,-0.22 -0.37,-0.29 -0.59,-0.22l-2.39,0.96c-0.5,-0.38 -1.03,-0.7 -1.62,-0.94L14.4,2.81c-0.04,-0.24 -0.24,-0.41 -0.48,-0.41h-3.84c-0.24,0 -0.43,0.17 -0.47,0.41L9.25,5.35C8.66,5.59 8.12,5.92 7.63,6.29L5.24,5.33c-0.22,-0.08 -0.47,0 -0.59,0.22L2.74,8.87C2.62,9.08 2.66,9.34 2.86,9.48l2.03,1.58C4.84,11.36 4.8,11.69 4.8,12s0.02,0.64 0.07,0.94l-2.03,1.58c-0.18,0.14 -0.23,0.41 -0.12,0.61l1.92,3.32c0.12,0.22 0.37,0.29 0.59,0.22l2.39,-0.96c0.5,0.38 1.03,0.7 1.62,0.94l0.36,2.54c0.05,0.24 0.24,0.41 0.48,0.41h3.84c0.24,0 0.44,-0.17 0.47,-0.41l0.36,-2.54c0.59,-0.24 1.13,-0.56 1.62,-0.94l2.39,0.96c0.22,0.08 0.47,0 0.59,-0.22l1.92,-3.32c0.12,-0.22 0.07,-0.47 -0.12,-0.61L19.14,12.94zM12,15.6c-1.98,0 -3.6,-1.62 -3.6,-3.6s1.62,-3.6 3.6,-3.6 3.6,1.62 3.6,3.6S13.98,15.6 12,15.6z',
  play: 'M8,5v14l11,-7z', pause: 'M6,19h4V5H6v14zM14,5v14h4V5h-4z', prev: 'M6,6h2v12H6zM9.5,12l8.5,6V6z', next: 'M6,18l8.5,-6L6,6v12zM16,6v12h2V6h-2z',
  full: 'M7,14H5v5h5v-2H7v-3zM5,10h2V7h3V5H5v5zM17,17h-3v2h5v-5h-2v3zM14,5v2h3v3h2V5h-5z', exitfull: 'M5,16h3v3h2v-5H5v2zM8,8H5v2h5V5H8v3zM14,19h2v-3h3v-2h-5v5zM16,8V5h-2v5h5V8h-3z',
  vol: 'M3,9v6h4l5,5V4L7,9H3zM16.5,12c0,-1.77 -1.02,-3.29 -2.5,-4.03v8.05c1.48,-0.73 2.5,-2.25 2.5,-4.02zM14,3.23v2.06c2.89,0.86 5,3.54 5,6.71s-2.11,5.85 -5,6.71v2.06c4.01,-0.91 7,-4.49 7,-8.77s-2.99,-7.86 -7,-8.77z',
  mute: 'M16.5,12c0,-1.77 -1.02,-3.29 -2.5,-4.03v2.21l2.45,2.45c0.03,-0.2 0.05,-0.41 0.05,-0.63zM19,12c0,0.94 -0.2,1.82 -0.54,2.64l1.51,1.51C20.63,14.91 21,13.5 21,12c0,-4.28 -2.99,-7.86 -7,-8.77v2.06c2.89,0.86 5,3.54 5,6.71zM4.27,3L3,4.27 7.73,9H3v6h4l5,5v-6.73l4.25,4.25c-0.67,0.52 -1.42,0.93 -2.25,1.18v2.06c1.38,-0.31 2.63,-0.95 3.69,-1.81L19.73,21 21,19.73l-9,-9L4.27,3zM12,4L9.91,6.09 12,8.18V4z',
  tracks: 'M20,4H4C2.9,4 2,4.9 2,6v12c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2V6C22,4.9 21.1,4 20,4zM4,12h4v2H4V12zM14,18H4v-2h10V18zM20,18h-4v-2h4V18zM20,14H10v-2h10V14z',
  back: 'M20,11H7.83l5.59,-5.59L12,4l-8,8 8,8 1.41,-1.41L7.83,13H20v-2z',
  lock: 'M18,8h-1V6c0,-2.76 -2.24,-5 -5,-5S7,3.24 7,6v2H6c-1.1,0 -2,0.9 -2,2v10c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V10c0,-1.1 -0.9,-2 -2,-2zM12,17c-1.1,0 -2,-0.9 -2,-2s0.9,-2 2,-2 2,0.9 2,2 -0.9,2 -2,2zM15.1,8H8.9V6c0,-1.71 1.39,-3.1 3.1,-3.1 1.71,0 3.1,1.39 3.1,3.1v2z',
};
const svg = (name, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); if (cls) s.setAttribute('class', cls); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', PATH[name]); s.append(p); return s; };
const btn = (text, iconName, primary = true, onClick) => h('button', { class: 'btn' + (primary ? ' primary' : ''), onClick }, iconName && icon(iconName), h('span', { class: 'cap' }, text));
const caption = (b, text) => { const c = b.querySelector('.cap'); if (c) c.textContent = text; };

// erros da tela vão para o registro de falhas (mostrado na próxima abertura, como no Android)
window.addEventListener('error', (e) => { call('renderer-error', `${e.message} @ ${e.filename}:${e.lineno}`).catch(() => {}); });
window.addEventListener('unhandledrejection', (e) => { console.warn('promessa sem tratamento', e.reason); });

/* ---------- avisos (Toast) e diálogos ---------- */
let toastEl = null; let toastTimer = null;
function toast(text, long = false) {
  toastEl?.remove(); clearTimeout(toastTimer);
  toastEl = h('div', { class: 'toast', role: 'status' }, text); document.body.append(toastEl);
  toastTimer = setTimeout(() => { toastEl?.remove(); toastEl = null; }, long ? 3500 : 2000);
}
function modal(build, onClose) {
  const prev = document.activeElement;
  const close = () => { if (!shell.isConnected) return; shell.remove(); document.removeEventListener('keydown', esc, true); onClose?.(); setTimeout(applyTheme, 0); if (prev?.isConnected) prev.focus({ preventScroll: true }); };
  const esc = (e) => { if (e.key === 'Escape' || (e.key === 'Backspace' && !/INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); e.stopPropagation(); close(); } };
  const shell = h('div', { class: 'modal' }, h('div', { class: 'box', role: 'dialog' }, build(close)));
  shell.addEventListener('mousedown', (e) => { if (e.target === shell) close(); });
  document.addEventListener('keydown', esc, true);
  $layer.append(shell);
  (shell.querySelector('.btn.primary') || shell.querySelector('input,button'))?.focus();
  return close;
}
/** Igual ao AlertDialog do Android: neutro à esquerda, Cancelar e a ação principal. */
function dialog(title, text, positive, run, neutral, other) {
  modal((close) => [h('h1', {}, title), text && h('p', {}, text), h('div', { class: 'row' },
    neutral && btn(neutral, null, false, () => { close(); other?.(); }),
    btn('Cancelar', null, false, close),
    btn(positive, null, true, () => { close(); run(); }))]);
}

/* ---------- carregamento: 48 quadros a cada 50 ms (quadros pré-carregados, um só relógio) ---------- */
const FRAMES = Array.from({ length: 48 }, (_, i) => `img/loader/loader_f${String(i).padStart(2, '0')}.png`);
const framesCache = FRAMES.map((src) => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; });
const spinners = new Set(); let spinTimer = null;
function spinTick() {
  const n = Math.floor(performance.now() / 50) % 48;
  for (const img of spinners) { if (!img.isConnected) spinners.delete(img); else if (img.dataset.n !== String(n)) { img.src = FRAMES[n]; img.dataset.n = n; } }
  if (!spinners.size) { clearInterval(spinTimer); spinTimer = null; }
}
function loader(word = true) {
  if (theme.rebranded) return h('div', { class: 'loader', role: 'progressbar', 'aria-label': 'Carregando' }, theme.hasLogo && theme.logo(), word && !theme.wide && h('div', { class: 'tn' }, theme.name), h('div', { class: 'bar' }, h('i')));
  const f = h('img', { class: 'f', src: FRAMES[0], alt: '' }); spinners.add(f);
  if (!spinTimer) spinTimer = setInterval(spinTick, 50);
  return h('div', { class: 'loader', role: 'progressbar', 'aria-label': 'Carregando' }, f, word && h('img', { class: 'w', src: 'img/loader_wordmark.png', alt: 'DELTA' }));
}
void framesCache;

/** Marca do app: a do Delta ou, com tema, a logo/nome da revenda. */
const brand = (cls, tag = 'div') => (theme.rebranded ? h(tag, { class: `${cls} tb` }, theme.hasLogo && theme.logo(), !theme.wide && h('span', { class: 'tn' }, theme.name)) : h(tag, { class: cls }, 'DELTA', h('b', {}, ' TV')));

/* ======================= estado e eventos do processo principal ======================= */
let S = null; let online = false;
async function refreshState() { S = await call('state'); online = S.online; return S; }

on('notice', ({ title, message }) => modal((close) => [h('h1', {}, title), h('p', {}, message), h('div', { class: 'row' }, btn('Entendi', null, true, close))], () => call('notice-closed').catch(() => {})));
on('link', ({ online: o }) => { online = o; document.querySelectorAll('.linkdot').forEach((d) => d.classList.toggle('on', o)); document.querySelectorAll('.linktext').forEach((d) => { d.textContent = o ? 'Conectado' : 'Reconectando...'; }); });
on('pair-now', () => { if (!S?.hasSession) route(); else if (screenName === 'blocked') blockedRetry?.(); else connectScreen?.pollNow(); });
// o painel bloqueou ou venceu o acesso: para o vídeo e mostra o motivo, como no Android
on('access-lost', () => { current?.stop(); warmDrop(); if (screenName !== 'connect') connect(); });
on('lists-changed', () => { if (!connectScreen) route(); });
/** Tema novo já baixado: troca assim que não houver vídeo nem aviso na tela, e refaz a tela atual. */
function applyTheme() {
  if (current || connectScreen || document.querySelector('.modal') || !theme.apply()) return;
  shellEl?.remove(); shellEl = null;
  if (screenName === 'blocked') return blockedRetry?.();
  if (screenName !== 'main') return;
  request++;
  if (currentNav === 'settings') settings.draw(false); else ({ home: showHome, live: () => showCatalog('live'), vod: () => showCatalog('vod'), series: () => showCatalog('series'), search: () => showSearch(), favs: showFavorites })[currentNav]?.();
}
const checkTheme = (v) => theme.check(v).then((fresh) => { if (fresh) applyTheme(); });
on('theme-check', () => checkTheme(null));
on('config-changed', ({ themeVersion }) => checkTheme(themeVersion));
on('renew', (offer) => new RenewWizard(offer));
on('update', (u) => new UpdateWizard(u));
on('reset', () => { theme.reset(); localStorage.clear(); homePlan = null; route(); });
on('clear-cache', () => { homePlan = null; });
on('sync-lists', () => { if (connectScreen) connectScreen.pollNow(); else call('sync-lists', false).then((r) => { if (r.added || r.activeRemoved) route(); }).catch(() => {}); });
on('home', (plan) => { homePlan = plan; scheduleHome(); });
on('route-changed', () => { current?.routeChanged(); });

/* ---------- Voltar: Esc, Backspace (fora de campos) e o botão "voltar" do mouse ---------- */
let back = null;
function goBack() { if (document.querySelector('.modal')) return; if (current) { current.stop(); return; } back?.(); }
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || current) return;
  if (e.key === 'Escape' || (e.key === 'Backspace' && !/INPUT|TEXTAREA/.test(e.target.tagName)) || e.key === 'BrowserBack') { e.preventDefault(); goBack(); }
});
window.addEventListener('mouseup', (e) => { if (e.button === 3) { e.preventDefault(); goBack(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'F11' && !current) { e.preventDefault(); call('fullscreen').catch(() => {}); } });

/* ---------- navegação por setas (D-pad): escolhe o vizinho mais próximo na direção ---------- */
document.addEventListener('keydown', (e) => {
  if (current || e.defaultPrevented) return;
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir) return;
  const cur = document.activeElement;
  if (cur?.tagName === 'INPUT' && dir[1] === 0) return;
  if (cur?.dataset.keys === 'self') return;
  const scope = document.querySelector('.modal') || document;
  const list = [...scope.querySelectorAll('button:not([disabled]),input,[tabindex="0"]')].filter((x) => x.offsetParent !== null && !x.closest('[inert]'));
  if (!list.length) return;
  if (!cur || cur === document.body || !list.includes(cur)) { (scope.querySelector('.nav.on') || list[0]).focus(); e.preventDefault(); return; }
  const a = cur.getBoundingClientRect(); const ax = a.left + a.width / 2; const ay = a.top + a.height / 2;
  let best = null; let score = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const dx = (dir[0] ? (dir[0] > 0 ? r.left - a.right : a.left - r.right) : r.left + r.width / 2 - ax);
    const dy = (dir[1] ? (dir[1] > 0 ? r.top - a.bottom : a.top - r.bottom) : r.top + r.height / 2 - ay);
    const along = dir[0] ? dx : dy; if (along < -4) continue;
    const across = dir[0] ? Math.abs(r.top + r.height / 2 - ay) : Math.abs(r.left + r.width / 2 - ax);
    const s = along + across * 2.2;
    if (s < score) { best = el; score = s; }
  }
  if (best) { e.preventDefault(); best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});

/* ======================= renovação do pacote e atualização do app ======================= */
/** Janela em passos, igual às telas do Android. */
class Wizard {
  constructor(kicker) {
    this.prev = document.activeElement; this.step = '';
    this.k = h('div', { class: 'k' }, kicker); this.t = h('h1'); this.p = h('div', { class: 'p' }); this.c = h('div', { class: 'c' }); this.f = h('div', { class: 'f' });
    this.el = h('div', { class: 'modal deep' }, h('div', { class: 'wizard', role: 'dialog' }, h('div', { class: 'tab' }), this.k, this.t, this.p, this.c, this.f));
    this.keys = (e) => { if (e.key === 'Escape' || (e.key === 'Backspace' && !/INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); e.stopPropagation(); this.back(); } };
    document.addEventListener('keydown', this.keys, true); $layer.append(this.el);
  }
  set(step, title, text, content, foot = '') {
    this.step = step; this.t.textContent = title; this.p.textContent = text; this.p.style.display = text ? '' : 'none'; mount(this.c, content); this.f.textContent = foot;
    this.c.querySelector('button')?.focus();
  }
  buttons(...list) { return h('div', { class: 'row' }, list.map(([text, run], i) => btn(text, null, i === 0, run))); }
  close() { if (this.closed) return; this.closed = true; document.removeEventListener('keydown', this.keys, true); this.el.remove(); if (this.prev?.isConnected) this.prev.focus({ preventScroll: true }); this.onClose(); setTimeout(applyTheme, 0); }
}
/**
 * Renovação pelo app: pergunta -> planos -> QR do Pix (ou link) conferindo a cada 4 s -> renovado.
 * "Cobrar na TV" (cobrança enviada pela revenda) abre direto no QR. Nunca aparece por cima de um vídeo.
 */
class RenewWizard extends Wizard {
  constructor(offer) { super('RENOVAÇÃO DO PACOTE'); this.o = offer; this.sent = offer.charge || null; this.renewed = false; if (this.sent) this.pay(this.sent); else this.ask(); }
  onClose() { this.halt(); call('renew-closed', this.renewed).catch(() => {}); }
  back() { if (this.step === 'plans' || (this.step === 'error' && !this.sent)) this.ask(); else if (this.step !== 'wait') this.close(); }
  halt() { clearInterval(this.poll); clearInterval(this.dots); }
  ask() {
    this.halt(); this.k.textContent = 'RENOVAÇÃO DO PACOTE'; const first = this.o.options?.[0];
    const now = first?.current ? ` Seu plano atual: ${first.amount} por mês.` : '';
    this.set('ask', this.o.title || 'Deseja renovar seu pacote hoje?', `${this.o.message || ''}${now}\nVocê paga com Pix aqui na tela e a renovação é feita na hora.`,
      this.buttons(['Sim, renovar agora', () => this.plans()], ['Agora não', () => this.close()]), 'Enter confirma  ·  Esc fecha');
  }
  plans() {
    this.halt(); this.k.textContent = 'RENOVAÇÃO DO PACOTE';
    this.set('plans', 'Escolha o plano', 'O primeiro é o valor do seu cadastro.', (this.o.options || []).slice(0, 6).map((x, i) => h('button', { class: `plan${x.current ? ' now' : ''}`, onClick: () => this.create(x.index ?? i) }, h('span', {}, x.label), h('b', {}, x.amount))), 'Enter paga  ·  Esc volta');
  }
  async create(option) {
    this.set('wait', 'Gerando o pagamento', 'Só um instante…', h('div', { class: 'pbar go' }, h('i')));
    try { const c = await call('renew-create', option); if (!this.closed && this.step === 'wait') this.pay(c); }
    catch (e) { if (!this.closed) this.fail(e.message || 'Não foi possível gerar o pagamento agora. Tente de novo em instantes.'); }
  }
  pay(c) {
    this.halt(); this.id = String(c.id || ''); let polls = 0; let n = 0; const pix = c.pixCode || ''; const link = c.payUrl || '';
    this.k.textContent = this.sent ? 'COBRANÇA DA SUA REVENDA' : 'PAGAMENTO DA RENOVAÇÃO';
    const qr = h('img', { alt: 'QR Code do pagamento' }); if (pix || link) call('qr', pix || link).then((src) => { qr.src = src; }).catch(() => {});
    const wait = h('div', { class: 'w' }, 'Aguardando o pagamento'); const acts = [];
    if (pix) acts.push(['Copiar código Pix', () => { call('copy', pix); toast('Código Pix copiado. Cole no app do seu banco.'); }]);
    if (/^https:\/\//.test(link)) acts.push(['Abrir link de pagamento', () => call('open-external', link)]);
    acts.push(['Fechar', () => this.close()]);
    this.set('pay', this.sent ? 'Renove seu pacote com Pix' : c.provider === 'infinitepay' ? 'Pague para renovar' : 'Pague com Pix para renovar', '',
      [h('div', { class: 'pay' }, h('div', { class: 'q' }, qr), h('div', {}, h('div', { class: 'v' }, c.amount || ''), c.period && h('div', { class: 'p' }, `Renovação de ${c.period}`), h('div', { class: 'p' }, c.hint || 'Abra o app do seu banco, escolha Pix › Ler QR code e aponte para a tela.'), wait)), this.buttons(...acts)],
      'Se pagar depois de fechar, a renovação acontece do mesmo jeito.');
    this.dots = setInterval(() => { n = (n + 1) % 4; wait.textContent = `Aguardando o pagamento${'.'.repeat(n)}`; }, 600);
    this.poll = setInterval(async () => {
      if (this.checking) return;
      if (++polls > 600) return this.fail('O tempo para pagar este Pix acabou. Escolha o plano de novo para gerar outro.'); // ~40 min: o Pix já venceu
      this.checking = true; const id = this.id; const r = await call('renew-check', id).catch(() => null); this.checking = false;
      if (this.closed || this.step !== 'pay' || id !== this.id || !r) return;
      if (r.status === 'paid') this.done(r);
      else if (r.status === 'expired' || r.status === 'failed') this.fail(this.sent ? 'Esta cobrança foi encerrada (venceu ou a revenda cancelou). Se precisar, peça uma nova à sua revenda.' : 'O tempo para pagar este Pix acabou. Escolha o plano de novo para gerar outro.');
    }, 4000);
  }
  done(r) { this.halt(); this.renewed = true; this.k.textContent = 'RENOVAÇÃO DO PACOTE'; this.set('done', 'Pagamento recebido!', r.message || 'Obrigado! Sua renovação foi registrada.', this.buttons(['Continuar assistindo', () => this.close()])); }
  fail(text) { this.halt(); this.set('error', 'Não deu certo', text, this.sent ? this.buttons(['Fechar', () => this.close()]) : this.buttons(['Escolher o plano de novo', () => this.plans()], ['Fechar', () => this.close()])); }
}
/** Atualização pela Loja: pergunta -> baixa com progresso -> confere -> instala (o sistema pede a senha) -> reabre sozinho. */
class UpdateWizard extends Wizard {
  constructor({ latest, current: mine }) { super('ATUALIZAÇÃO DO APP'); this.l = latest; this.mine = mine; this.ask(); }
  onClose() { this.off?.(); call('update-cancel').catch(() => {}); call('notice-closed').catch(() => {}); }
  back() { if (this.step === 'ask') this.later(); else if (this.step === 'download') this.cancel(); else if (this.step !== 'install') this.close(); }
  mb(b) { return `${(b / 1048576).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`; }
  ask() {
    const news = String(this.l.changelog || '').trim().slice(0, 600);
    this.set('ask', `Nova versão disponível: ${this.l.version}`, `Sua versão: ${this.mine}${this.l.fileSize ? ` · ${this.mb(this.l.fileSize)}` : ''}${news ? `\n\nO que mudou:\n${news}` : ''}\n\nDeseja atualizar agora? Suas listas, favoritos e o que você estava assistindo continuam.`,
      this.buttons(['Sim, atualizar', () => this.go()], ['Agora não', () => this.later()]), 'Enter confirma  ·  Esc = agora não');
  }
  later() { this.set('later', 'Tudo bem, fica para depois', 'Sem a atualização, o app pode deixar de funcionar corretamente depois de um tempo. Você pode atualizar quando quiser em Ajustes › Sobre › Procurar atualização.', this.buttons(['Atualizar agora', () => this.go()], ['Continuar sem atualizar', () => this.close()])); }
  cancel() { call('update-cancel').catch(() => {}); this.ask(); }
  async go() {
    const bar = h('i'); const box = h('div', { class: 'pbar go' }, bar); const text = h('div', { class: 'p' }, 'Conectando...');
    this.set('download', `Baixando a versão ${this.l.version}`, 'Não feche o app.', [box, text, this.buttons(['Cancelar', () => this.cancel()])]);
    this.off?.(); this.off = on('update-progress', ({ done, total }) => { if (total) { box.classList.remove('go'); bar.style.width = `${(done * 100) / total}%`; text.textContent = `${Math.floor((done * 100) / total)}%  ·  ${this.mb(done)} de ${this.mb(total)}`; } else text.textContent = `${this.mb(done)} baixados`; });
    try {
      await call('update-download'); if (this.closed || this.step !== 'download') return;
      this.set('install', `Instalando a versão ${this.l.version}`, 'O sistema vai pedir a senha do computador. Digite a mesma senha que você usa para entrar nele. No fim, o app fecha e abre de novo sozinho.', h('div', { class: 'pbar go' }, h('i')));
      await call('update-install'); if (this.closed) return;
      this.set('install', 'Tudo pronto', 'Abrindo a versão nova...', h('div', { class: 'pbar go' }, h('i')));
    } catch (e) { if (!this.closed && e.status !== 0 && this.step !== 'ask' && this.step !== 'later') this.set('error', 'Não deu certo', e.message || 'Tente de novo em instantes.', this.buttons(['Tentar de novo', () => this.go()], ['Fechar', () => this.close()])); }
  }
}

/* ======================= início do app ======================= */
let screenName = ''; let connectScreen = null; let lastFailed = false;
async function boot() {
  await theme.init();
  mount($app, h('div', { class: 'center' }, loader()));
  const crash = await call('crash').catch(() => '');
  if (crash) return crashScreen(crash);
  route();
}
function crashScreen(text) {
  mount($app, h('div', { class: 'msg' },
    h('h1', { style: { fontSize: '20px' } }, `O ${theme.name} fechou inesperadamente na última vez.`),
    h('p', { style: { fontSize: '14px' } }, 'Clique em Copiar e envie o texto abaixo ao suporte.'),
    h('pre', { style: { maxWidth: '760px', maxHeight: '40vh', overflow: 'auto', textAlign: 'left', fontSize: '11px', color: 'var(--dim)', background: 'var(--panel)', padding: '12px', borderRadius: '8px', userSelect: 'text', whiteSpace: 'pre-wrap' } }, text),
    h('div', { class: 'row' }, btn('Copiar', null, false, () => { call('copy', text); toast('Copiado'); }), btn('Continuar', null, true, () => { call('crash-clear'); route(); }))));
  $app.querySelector('.btn.primary')?.focus();
}

async function route() {
  connectScreen?.stop(); connectScreen = null; current?.stop();
  try { await refreshState(); } catch { return mount($app, h('div', { class: 'msg' }, h('p', {}, 'Não foi possível iniciar o aplicativo.'), btn('Tentar novamente', null, true, route))); }
  if (!S.hasSession) return activate();
  connect();
}

/** Como o connect() do Android: busca a configuração do provedor e abre a Home; falha mostra a mensagem com a ação certa. */
async function connect() {
  screenName = 'loading'; back = null; homePlan = null; homeUi.reset();
  mount($app, h('div', { class: 'center' }, loader()));
  try {
    const c = await call('connect'); lastFailed = false;
    // tema novo da revenda: o app já abre com ele (com internet lenta, abre com o atual e troca quando o novo chegar)
    const fresh = theme.check(c?.themeVersion); await Promise.race([fresh, new Promise((ok) => setTimeout(ok, 6000))]); theme.apply(); fresh.then(applyTheme);
    call('start-link').catch(() => {});
    showHome(); call('screen-ready').catch(() => {});
  } catch (e) {
    lastFailed = true; await refreshState().catch(() => {});
    if (!S.hasSession) showMessage(e.message || 'Sessão encerrada.', 'Gerar novo QR Code', activate, true);
    else if (e.status === 403 || e.status === 401) blockedScreen(e.message || 'Acesso não liberado.');
    else showMessage(e.message || 'Falha ao conectar', S.lists.length > 1 ? 'Escolher lista' : 'Tentar novamente', () => (S.lists.length > 1 ? chooseList() : connect()), true);
  }
}
/** Acesso bloqueado ou vencido: tela própria com o motivo do servidor. Confere de novo sozinha a cada minuto e quando o painel avisa. */
let blockedTimer = null; let blockedRetry = null;
function blockedScreen(text) {
  screenName = 'blocked'; back = null; clearTimeout(blockedTimer);
  const msg = h('p', {}, text);
  const status = h('div', { class: 'muted', style: { fontSize: '13px' } }, 'O app volta sozinho assim que o acesso for liberado.');
  const retry = async () => {
    clearTimeout(blockedTimer); status.textContent = 'Verificando o acesso...';
    try { await call('connect'); lastFailed = false; call('start-link').catch(() => {}); showHome(); }
    catch (e) {
      await refreshState().catch(() => {});
      if (!S.hasSession) { activate(); return; }
      if (e.status !== 403 && e.status !== 401) status.textContent = 'Sem resposta do servidor. Tentando de novo...';
      else { mount(msg, e.message || text); status.textContent = 'O app volta sozinho assim que o acesso for liberado.'; }
      if (screenName === 'blocked') blockedTimer = setTimeout(retry, 60_000);
    }
  };
  blockedRetry = retry;
  mount($app, h('div', { class: 'blocked' },
    brand('bbrand'),
    h('div', { class: 'lock', 'aria-hidden': 'true' }, svg('lock')),
    h('h1', {}, 'Acesso bloqueado'), msg,
    h('div', { class: 'row', style: { justifyContent: 'center' } },
      btn('Tentar novamente', null, true, retry),
      S.lists.length > 1 && btn('Escolher outra lista', null, false, chooseList)),
    status,
    h('div', { class: 'bmac' }, h('span', {}, 'MAC VIRTUAL'), h('b', { class: 'mono' }, S.mac))));
  call('screen-ready').catch(() => {});
  $app.querySelector('.btn.primary')?.focus();
  blockedTimer = setTimeout(retry, 60_000);
}
// o painel liberou (o canal avisa e a rota volta): sai da tela de bloqueio
on('config-changed', () => { if (screenName === 'blocked') blockedRetry?.(); });

function chooseList() {
  modal((close) => [h('h1', {}, 'Escolher lista'), h('div', { style: { display: 'grid', gap: '8px' } },
    S.lists.map((l, i) => btn((l.name || `Lista ${i + 1}`) + (i === S.active ? '  (em uso)' : ''), null, i === S.active, async () => { close(); await call('set-active', i); connect(); }))),
  h('div', { class: 'row' }, btn('Cancelar', null, false, close))]);
}
function showMessage(text, label, action, full = false) {
  const view = h('div', { class: 'msg' }, h('p', {}, text), btn(label, null, true, action));
  if (!full && S?.hasSession && !lastFailed) frame(view); else { screenName = 'message'; mount($app, view); }
  view.querySelector('.btn')?.focus();
}

/* ======================= Conectar dispositivo (ConnectScreen) ======================= */
function activate() {
  current?.stop(); back = null; screenName = 'connect';
  connectScreen?.stop(); call('screen-ready').catch(() => {});
  connectScreen = new ConnectScreen(false, () => { connectScreen = null; connect(); }, null);
  mount($app, connectScreen.view); connectScreen.start();
}
class ConnectScreen {
  constructor(adding, onDone, onBack) {
    this.adding = adding; this.onDone = onDone; this.onBack = onBack;
    this.token = 0; this.timer = null; this.busy = false; this.finished = false; this.startedAt = Date.now();
    this.mode = store.get('mode', 'partner') === 'license' ? 'license' : 'partner';
    this.status = h('div', { class: 'cstatus', role: 'status' });
    this.modeRow = h('button', { class: 'mode', 'data-keys': 'self', onClick: () => this.toggle() });
    this.modeRow.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); this.toggle(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.fields.find((f) => f.style.display !== 'none')?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); }
    });
    this.fields = [0, 1, 2].map((i) => {
      const f = h('input', { autocomplete: 'off', spellcheck: 'false' });
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (i === 2) this.submit(); else this.fields[i + 1].focus(); } });
      return f;
    });
    this.qr = h('img', { alt: 'QR Code para cadastrar este aparelho' });
    this.clock = h('span', { class: 'clk' });
    const tick = () => { const d = new Date(); this.clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    tick(); this.clockTimer = setInterval(tick, 10_000);
    this.view = h('div', { class: 'connect' }, h('div', { class: 'cpage' },
      h('div', { class: 'ctop' }, theme.rebranded ? [theme.hasLogo && theme.logo(), !theme.wide && h('span', { class: 'tn' }, theme.name)] : [h('img', { src: 'img/connect_logo.png', alt: '' }), h('span', { class: 'bn' }, 'DELTA', h('b', {}, 'TV'))], h('span', { class: 'sp' }), icon('ic_wifi'), this.clock),
      h('h1', {}, 'Conectar dispositivo'), h('div', { class: 'sub' }, 'Escaneie o QR ou configure o acesso diretamente neste aparelho.'),
      h('div', { class: 'cbody' },
        h('div', { class: 'ccard' },
          h('div', { class: 'cleft' },
            h('div', { class: 'qr' }, this.qr, !theme.rebranded && h('div', { class: 'lg' }, h('img', { src: 'img/connect_logo.png', alt: '' }))),
            h('div', { class: 's' }, 'Escaneie para cadastrar'), h('hr'),
            h('div', { class: 'tg' }, 'MAC VIRTUAL DO DISPOSITIVO'), h('div', { class: 'vl mono' }, S.mac),
            h('div', { class: 'tg' }, 'CÓDIGO DO DISPOSITIVO'), h('div', { class: 'vl mono' }, S.code),
            btn('Abrir cadastro neste aparelho', null, false, () => call('open-external', S.uploadUrl))),
          h('div', { class: 'vsep' }),
          h('div', { class: 'cform' }, this.modeRow, this.fields,
            h('div', { class: 'row' }, (this.connectBtn = btn('CONECTAR', null, true, () => this.submit())), btn('VOLTAR', null, false, () => { this.stop(); (this.onBack || (() => window.close()))(); })),
            this.status)),
        h('div', { class: 'cside' }, h('b', {}, 'Seu acesso, em um só lugar'),
          [['ic_clock', 'Conexão rápida'], ['ic_star', 'Acesso personalizado'], ['ic_heart', `Sua experiência ${theme.name}`]].map(([i, t]) => h('div', { class: 'it' }, icon(i), t)))),
      h('div', { class: 'cfoot' }, `${theme.name} • Entretenimento do seu jeito`)));
    this.applyMode();
    // o QR só depende do MAC: aparece mesmo que o servidor demore ou recuse o registro
    call('qr', S.uploadUrl).then((src) => { this.qr.src = src; }).catch(() => this.setStatus('Não foi possível gerar o QR Code.', 'err'));
  }
  setStatus(text, kind = 'dim') { this.status.textContent = text; this.status.style.color = kind === 'err' ? '#FF8A8A' : kind === 'ok' ? '#7CE3A1' : ''; }
  start() {
    this.token++; this.finished = false; this.startedAt = Date.now();
    this.modeRow.focus();
    if (S.pendingPlaylist) this.setStatus('Licença ativada. Informe o nome e a URL da playlist.');
    else if (this.adding) { this.setStatus('Consultando o servidor...'); this.pollLists(true); }
    else this.register();
  }
  stop() { this.token++; clearTimeout(this.timer); clearInterval(this.clockTimer); }
  pollNow() { if (this.finished || this.busy) return; clearTimeout(this.timer); if (this.adding) this.pollLists(false); else if (S.registered) this.poll(); else this.register(); }
  net(work, done) { const t = this.token; work().then((v) => { if (t === this.token) done(v, null); }, (e) => { if (t === this.token) done(null, e); }); }
  nextMs() { const s = (Date.now() - this.startedAt) / 1000; return (s < 120 ? 3 : s < 300 ? 5 : s < 900 ? 10 : 30) * 1000; }
  schedule(fn, ms = this.nextMs()) { const t = this.token; clearTimeout(this.timer); this.timer = setTimeout(() => { if (t === this.token) fn(); }, ms); }
  waiting(trial) {
    if (trial && trial.length >= 10) return `Teste gratuito ativo até ${trial.slice(8, 10)}/${trial.slice(5, 7)}/${trial.slice(0, 4)}. Adicione sua própria lista pelo site usando o MAC exibido.`;
    return 'Escaneie o QR com o celular e informe código, usuário e senha para ativar este aparelho.';
  }
  register() {
    if (this.finished) return;
    this.setStatus('Conectando ao servidor...');
    this.net(() => call('register'), (r, e) => {
      if (e) { this.setStatus(e.message || 'Sem conexão com o servidor.', 'err'); this.schedule(() => this.register()); return; }
      if (r.done) this.complete('Configuração concluída. Carregando catálogo...');
      else { this.setStatus(this.waiting(r.trialUntil)); this.schedule(() => this.poll()); }
    });
  }
  poll() {
    if (this.finished || this.busy) { this.schedule(() => this.poll()); return; }
    this.net(() => call('poll'), (r, e) => {
      if (e) {
        this.setStatus(e.message || 'Sem conexão com o servidor.', 'err');
        if (e.status >= 400 && e.status < 500 && e.status !== 429) this.schedule(() => this.register(), 3000); else this.schedule(() => this.poll());
        return;
      }
      if (r.done) this.complete('Configuração concluída. Carregando catálogo...');
      else { this.setStatus(this.waiting(r.trialUntil)); this.schedule(() => this.poll()); }
    });
  }
  /** "Adicionar nova lista": a sessão atual continua valendo; busca no servidor a lista que o usuário cadastrar. */
  pollLists(first) {
    if (this.finished) return;
    this.net(async () => { if (first) { await call('allow-removed'); await call('verify-lists').catch(() => 0); } return call('sync-lists', false); }, async (r, e) => {
      if (r && (r.added > 0 || r.changed > 0)) { if (r.added > 0) await call('set-active', r.count - 1).catch(() => {}); this.complete('Lista adicionada. Carregando catálogo...'); return; }
      if (e) this.setStatus('Sem resposta do servidor. Tentando novamente...', 'err');
      else this.setStatus('Aguardando a nova lista. Escaneie o QR ou preencha os campos ao lado.');
      this.schedule(() => this.pollLists(false));
    });
  }
  complete(text) { this.finished = true; clearTimeout(this.timer); this.setStatus(text, 'ok'); const t = this.token; setTimeout(() => { if (t === this.token) { this.stop(); this.onDone(); } }, 700); }
  pending() { return this.mode === 'license' && S.pendingPlaylist; }
  applyMode() {
    const p = this.pending();
    this.modeRow.textContent = this.mode === 'partner' ? '‹ PARCERIA ›' : p ? '‹ LICENÇA: CONFIGURAR PLAYLIST ›' : '‹ LICENÇA + PLAYLIST ›';
    const hints = this.mode === 'partner' ? ['Código do parceiro', 'Usuário do provedor IPTV', 'Senha do provedor IPTV'] : ['Código da licença Delta', 'Nome da lista', 'URL HTTP(S) completa da playlist'];
    this.fields.forEach((f, i) => { f.placeholder = hints[i]; f.style.display = i === 0 && p ? 'none' : ''; });
    this.fields[2].type = this.mode === 'partner' ? 'password' : 'url';
  }
  toggle() { if (this.busy) return; this.mode = this.mode === 'partner' ? 'license' : 'partner'; store.set('mode', this.mode); this.fields[1].value = ''; this.fields[2].value = ''; this.applyMode(); }
  async submit() {
    if (this.busy || this.finished) return;
    const code = this.fields[0].value.trim(); const second = this.fields[1].value.trim();
    const third = this.mode === 'partner' ? this.fields[2].value : this.fields[2].value.trim(); const p = this.pending();
    if (this.mode === 'partner') {
      if (!code || code.length > 64) return this.setStatus('Informe um código de parceria válido.', 'err');
      if (!second || !third.trim()) return this.setStatus('Informe o usuário e a senha do provedor IPTV.', 'err');
    } else {
      if (!p && (!code || code.length > 64)) return this.setStatus('Informe o código da licença Delta.', 'err');
      if (!second || second.length > 80) return this.setStatus('Informe o nome da lista (até 80 caracteres).', 'err');
      if (!/^https?:\/\//i.test(third) || third.length > 2048) return this.setStatus('Informe uma URL HTTP ou HTTPS válida.', 'err');
    }
    this.busy = true; clearTimeout(this.timer); this.connectBtn.disabled = true;
    this.setStatus('Enviando configuração...');
    const t = this.token;
    try {
      await call('activate', { mode: this.mode, code, user: second, pass: third, name: second, url: third });
      if (t !== this.token) return;
      this.fields[1].value = ''; this.fields[2].value = '';
      this.complete('Configuração salva. Carregando catálogo...');
    } catch (e) {
      if (t !== this.token) return;
      this.fields[2].value = ''; // nunca deixa senha/URL na tela
      await refreshState().catch(() => {}); if (S.pendingPlaylist) this.applyMode();
      this.setStatus(e.message || 'Não foi possível ativar o dispositivo.', 'err');
      if (!this.adding) this.schedule(() => this.poll()); else this.schedule(() => this.pollLists(false));
    } finally { this.busy = false; this.connectBtn.disabled = false; }
  }
}

/* ======================= moldura com o menu lateral ======================= */
const NAV = [['home', 'Início'], ['live', 'Ao vivo'], ['vod', 'Filmes'], ['series', 'Séries'], ['search', 'Busca'], ['favs', 'Favoritos'], ['settings', 'Ajustes']];
let shellEl = null; let $content = null; let currentNav = 'home'; let request = 0;
function ensureShell() {
  if (shellEl?.isConnected) return;
  const go = (id) => () => { request++; ({ home: showHome, live: () => showCatalog('live'), vod: () => showCatalog('vod'), series: () => showCatalog('series'), search: () => showSearch(), favs: showFavorites, settings: () => settings.open() })[id](); };
  shellEl = h('div', { class: 'shell' },
    h('nav', { class: 'rail', 'aria-label': 'Menu' },
      brand('brand'),
      h('div', { class: 'menu' }, NAV.map(([id, label]) => h('button', { class: 'nav', 'data-nav': id, onClick: go(id) }, svg(id, 'ni'), h('span', {}, label)))),
      h('div', { class: 'rfoot' }, h('div', { class: 't' }, 'MAC VIRTUAL'), h('div', { class: 'm mono' }, S.mac), h('div', { class: 'v' }, h('span', { class: 'dot linkdot' + (online ? ' on' : ''), title: 'Canal com o painel' }), `${theme.name} ${S.version}`))),
    ($content = h('main', { class: 'content' })));
  mount($app, shellEl);
}
/** Mostra uma tela dentro da moldura (como screen() no Android). */
function frame(view, selected = currentNav) {
  current?.stop(); warmDrop(); settings.leave();
  screenName = 'main'; currentNav = selected; onReturn = null;
  ensureShell();
  document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('on', b.dataset.nav === selected));
  mount($content, view);
  return view;
}
let onReturn = null;
/** Carregamento com o menu, busca e, se falhar, volta à tela anterior (open() do Android). */
async function open(parent, work, show, selected = currentNav) {
  back = parent;
  const my = ++request;
  frame(h('div', { class: 'center' }, loader(false)), selected);
  try { const v = await work(); if (my === request) show(v); }
  catch (e) { if (my === request) showMessage('Não foi possível carregar o conteúdo.', 'Voltar', parent); }
}

/* ======================= cartões (Tile) e prateleiras (Shelf) ======================= */
const PLAT = ['netflix', 'disney', 'prime', 'max', 'apple', 'globoplay', 'paramount'];
// imagem que não carrega some ou vira um quadro vazio: nunca aparece o ícone de imagem quebrada
const lazyImg = (src, cls, fallback) => { const i = h('img', { class: cls, src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }); i.addEventListener('error', () => { const r = fallback?.(); if (r) i.replaceWith(r); else i.remove(); }, { once: true }); return i; };
const posterImg = (src) => lazyImg(src, 'pst', () => h('div', { class: 'pst' }));
/** spec: {style, title, sub, art, logo, icon, accent, chip, chipLive, badge, progress, action, hold, warm} */
function tile(spec) {
  const style = spec.style; const box = h('div', { class: 'box', style: { background: typeof spec.accent === 'string' ? spec.accent : spec.accent != null ? hex(spec.accent) : '' } });
  if (spec.icon) box.append(h('img', { class: 'art', src: `img/plat_${spec.icon}.jpg`, alt: '' }));
  else {
    if (spec.art) box.append(lazyImg(spec.art, 'art'));
    if (spec.logo === 'chevron') box.append(icon('ic_chevron', 'chev'));
    else if (spec.logo) box.append(lazyImg(spec.logo, 'logo'));
    const iconLike = style === 'wide' && spec.logo && spec.logo !== 'chevron';
    if (iconLike) box.querySelector('.art')?.remove();
    if (style !== 'poster' && !iconLike) box.append(h('div', { class: 'shade' }), h('div', { class: 'texts' }, spec.sub && h('div', { class: 'sb' }, spec.sub), h('div', { class: 'nm' }, spec.title)));
  }
  if (spec.chip) box.append(h('span', { class: 'chip' + (spec.chipLive ? ' live' : '') }, spec.chip));
  if (spec.badge) box.append(h('span', { class: 'badge' }, spec.badge));
  if (spec.progress >= 0 && spec.progress <= 1) box.append(h('div', { class: 'track' }), h('div', { class: 'fill', style: { width: `${spec.progress * 100}%` } }));
  const el = h('button', { class: `tile ${style}`, title: spec.title, 'aria-label': spec.title }, box, style === 'poster' && h('div', { class: 'cap' }, spec.title));
  el.addEventListener('click', () => { if (el.dataset.held) { delete el.dataset.held; return; } spec.action?.(); });
  if (spec.hold) attachHold(el, spec.hold);
  if (spec.warm) attachWarm(el, spec.warm);
  return el;
}
/** "Segurar OK": clique direito, toque longo ou tecla de menu. */
function attachHold(el, hold) {
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); hold(); });
  let timer = null;
  el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; timer = setTimeout(() => { timer = null; el.dataset.held = '1'; hold(); }, 650); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(t, () => clearTimeout(timer));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ContextMenu') { e.preventDefault(); hold(); }
    else if (e.key === 'Enter' && e.repeat && !el.dataset.held) { e.preventDefault(); el.dataset.held = '1'; hold(); }
  });
  el.addEventListener('keyup', (e) => { if (e.key === 'Enter' && el.dataset.held) { e.preventDefault(); setTimeout(() => delete el.dataset.held, 0); } });
}
function shelf(title, specs, ranked = false) {
  const strip = h('div', { class: 'strip' }, specs.map((s, i) => (ranked ? h('div', { class: 'ranked' }, h('span', { class: 'rank', 'aria-hidden': 'true' }, i + 1), tile(s)) : tile(s))));
  // roda do mouse na fileira rola para o lado, como no controle
  strip.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.shiftKey) { strip.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  return h('section', { class: 'shelf' }, h('h3', {}, title), strip);
}

/* ---------- dados locais ---------- */
let userData = { continue: [], favlive: [], favmedia: [], map: {} };
async function loadUser() {
  try { const u = await call('user-shelves'); u.map = {}; for (const j of u.continue) u.map[j.key] = j; userData = u; }
  catch { userData = { continue: [], favlive: [], favmedia: [], map: {} }; }
  return userData;
}
const favItem = (t, e) => ({ t, id: String(e.id), name: e.name || '', art: e.art || e.logo || '', ext: e.ext || '', gid: e.gid || '' });
async function toggleFavorite(t, e) {
  try { const onNow = await call('favorite', t, favItem(t, e)); toast(onNow ? 'Adicionado aos favoritos' : 'Removido dos favoritos'); await loadUser(); return onNow; }
  catch (err) { toast(err.message); return null; }
}

/* ======================= Início (HomeView) ======================= */
let homePlan = null; let homeTimer = null;
const homeUi = { root: null, hero: null, status: null, rows: new Map(), reset() { this.root = null; this.hero = null; this.rows.clear(); } };
function scheduleHome() { if (homeTimer) return; homeTimer = setTimeout(() => { homeTimer = null; if (screenName === 'main' && currentNav === 'home' && !$content.querySelector('.detail')) applyHome(); }, 120); }

async function showHome(force = false) {
  back = null;
  const scroll = h('div', { class: 'scroll' });
  frame(scroll, 'home');
  homeUi.reset(); homeUi.root = scroll;
  onReturn = () => { loadUser().then(applyHome); };
  await loadUser();
  if (currentNav !== 'home') return;
  applyHome();
  focusFirstHome();
  call('home', force).then(() => applyHome()).catch((e) => { if (!homePlan?.shelves?.length) setHomeStatus(e.message || 'Não foi possível carregar o catálogo.\nSelecione Início para tentar novamente.'); });
}
function focusFirstHome() { if (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected) homeUi.root?.querySelector('.hero .btn')?.focus({ preventScroll: true }); }
function setHomeStatus(text) {
  const root = homeUi.root; if (!root) return;
  homeUi.status?.remove(); homeUi.status = null;
  if (!text) return;
  homeUi.status = h('div', {}, text.startsWith('Carregando') && h('div', { style: { padding: '30px 0 0' } }, loader(false)), h('div', { class: 'status', style: { textAlign: text.startsWith('Carregando') ? 'center' : 'left' } }, text));
  homeUi.hero ? homeUi.hero.el.after(homeUi.status) : root.prepend(homeUi.status);
}
/** Junta o plano do servidor com "Continuar assistindo" e os favoritos, lidos na hora. */
function homeShelves() {
  const shelves = [...(homePlan?.shelves || [])];
  const cont = userData.continue.slice(0, 20).map((j) => ({ t: 'cont', id: j.key, key: j.key, name: j.title || j.name, art: j.art, ext: j.ext, progress: j.dur > 0 ? j.pos / j.dur : -1, j }));
  if (cont.length) shelves.push({ key: 'continue', ord: 5, style: 'poster', title: 'Continuar assistindo', entries: cont });
  if (userData.favlive.length) shelves.push({ key: 'favlive', ord: 24, style: 'channels', title: 'Canais favoritos', entries: userData.favlive.map((f) => ({ t: 'live', id: f.id, name: f.name, title: f.title, logo: f.art, accent: null })) });
  if (userData.favmedia.length) shelves.push({ key: 'favmedia', ord: 26, style: 'poster', title: 'Meus favoritos', entries: userData.favmedia.map((f) => ({ t: f.t, id: f.id, name: f.name, title: f.title, art: f.art, ext: f.ext, gid: f.gid })) });
  return shelves.sort((a, b) => a.ord - b.ord);
}
function homeSpec(style, e) {
  const toEntry = () => ({ ...e, title: e.title || e.name });
  switch (e.t) {
    case 'cat': return { style: 'wide', title: e.name, art: e.art, logo: e.logo, accent: e.accent, badge: e.badge, icon: PLAT.includes(e.ckey) ? e.ckey : '', action: () => showCatalog(e.kind, e.gid) };
    case 'more': return { style: 'poster', title: 'Ver tudo', logo: 'chevron', accent: 'var(--soft)', action: () => showCatalog(e.kind, e.gid) };
    case 'cont': return { style: 'poster', title: e.name, art: e.art, progress: e.progress, action: () => resume(e.j), warm: e.key.startsWith('movie/') ? () => warmUp('movie', e.j.id, e.ext, e.j.pos) : null };
    case 'live': {
      const playIt = () => playLive({ id: e.id, title: e.title || e.name });
      if (style === 'events') return { style: 'event', title: e.title, sub: e.sub, art: e.art, accent: e.accent, chip: e.chip, chipLive: !!e.liveNow, badge: e.badge, action: playIt, warm: () => warmUp('live', e.id) };
      return { style: 'channel', title: e.title || e.name, logo: e.logo, accent: e.accent && e.accent !== 0xFF141830 ? e.accent : null, action: playIt, hold: () => toggleFavorite('live', { id: e.id, name: e.name, art: e.logo }).then(applyHome), warm: () => warmUp('live', e.id) };
    }
    case 'vod': case 'series': return { style: 'poster', title: e.title || e.name, art: e.art, action: () => showDetail(e.t, toEntry(), showHome), hold: () => toggleFavorite(e.t, e).then(applyHome) };
    default: return null;
  }
}
/** Atualização incremental (HomeView.update): só refaz a prateleira cuja estrutura mudou; capas e selos trocam no lugar. */
function applyHome() {
  const root = homeUi.root; if (!root?.isConnected || currentNav !== 'home') return;
  const anchor = root.querySelector('.shelf:focus-within'); const anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
  const focusKey = anchor?.dataset.key; const focusIndex = anchor ? [...anchor.querySelectorAll('.tile')].indexOf(document.activeElement) : -1;
  // destaque
  const heroes = homePlan?.hero || [];
  if (!homeUi.hero) { homeUi.hero = new Hero(); root.prepend(homeUi.hero.el); }
  if (heroes.length) homeUi.hero.set(heroes.map((x) => ({ kicker: x.kicker, title: x.title, sub: x.sub, art: x.art, action: () => showDetail(x.t, { ...x, art: x.cover || x.art }, showHome) })), heroes.map((x) => x.t + x.id).join('|'));
  const shelves = homeShelves();
  const wanted = new Set(shelves.map((s) => s.key));
  for (const [k, row] of [...homeUi.rows]) if (!wanted.has(k)) { row.el.remove(); homeUi.rows.delete(k); }
  let prev = homeUi.status || homeUi.hero.el;
  for (const s of shelves) {
    const sig = `${s.title}#${s.style}#` + s.entries.map((e) => `${e.t}${e.id}${e.gid || ''}${e.name}`).join('|');
    let row = homeUi.rows.get(s.key);
    if (!row || row.sig !== sig) {
      const el = shelf(s.title, s.entries.map((e) => homeSpec(s.style, e)).filter(Boolean)); el.dataset.key = s.key;
      const json = s.entries.map((e) => JSON.stringify(e));
      if (row) { const left = row.el.querySelector('.strip').scrollLeft; row.el.replaceWith(el); el.querySelector('.strip').scrollLeft = left; }
      row = { el, sig, json }; homeUi.rows.set(s.key, row);
    } else {
      // mesma estrutura: só troca os cartões que mudaram (capa nova do TMDB, logo, selo)
      const tiles = row.el.querySelectorAll('.strip > .tile');
      s.entries.forEach((e, i) => {
        const j = JSON.stringify(e); if (row.json[i] === j) return; row.json[i] = j;
        const old = tiles[i]; if (!old) return; const spec = homeSpec(s.style, e); if (!spec) return;
        const had = old === document.activeElement; const nt = tile(spec); old.replaceWith(nt); if (had) nt.focus({ preventScroll: true });
      });
    }
    if (row.el.previousElementSibling !== prev) prev.after(row.el);
    prev = row.el;
  }
  if (shelves.length) setHomeStatus(''); else if (!homeUi.status) setHomeStatus('Carregando o catálogo...');
  // mantém na mesma altura da tela a prateleira que o usuário está olhando
  if (anchor?.isConnected) { const d = anchor.getBoundingClientRect().top - anchorTop; if (d) root.scrollTop += d; }
  else if (focusKey) { const r = homeUi.rows.get(focusKey); const t = r?.el.querySelectorAll('.tile'); t?.[Math.min(focusIndex, t.length - 1)]?.focus({ preventScroll: true }); }
  focusFirstHome();
}
class Hero {
  constructor() {
    this.items = []; this.index = 0; this.sig = '';
    // fundo como background (nunca aparece o ícone de imagem quebrada); a imagem nova só entra depois de carregar
    this.art = h('div', { class: 'art', style: theme.rebranded ? {} : { backgroundImage: 'url("img/hero_default.jpg")' } });
    this.kicker = h('div', { class: 'kicker' }, theme.name.toUpperCase()); this.title = h('h1', {}, `Bem-vindo ao ${theme.name}`); this.sub = h('p', {}, 'Seu entretenimento em um só lugar.');
    this.play = btn('Assistir', 'ic_play', true, () => this.items[this.index]?.action());
    this.play.addEventListener('keydown', (e) => {
      if (this.items.length < 2) return;
      if (e.key === 'ArrowRight' && this.index < this.items.length - 1) { e.preventDefault(); e.stopPropagation(); this.show(this.index + 1); }
      else if (e.key === 'ArrowLeft' && this.index > 0) { e.preventDefault(); e.stopPropagation(); this.show(this.index - 1); }
    });
    this.dots = h('div', { class: 'dots' });
    this.el = h('div', { class: 'hero' }, this.art, h('div', { class: 'l' }), h('div', { class: 'b' }), h('div', { class: 'col' }, this.kicker, this.title, this.sub, this.play), this.dots);
    this.timer = setInterval(() => {
      if (!this.el.isConnected) { clearInterval(this.timer); return; }
      if (this.items.length > 1 && !current && !document.hidden && !$content.querySelector('.detail')) this.show((this.index + 1) % this.items.length);
    }, 8000);
  }
  set(list, sig) {
    if (sig === this.sig) { this.items = list; this.show(Math.min(this.index, list.length - 1), false); return; }
    this.sig = sig; this.items = list; this.show(0, true);
  }
  show(i, fade = true) {
    const it = this.items[i]; if (!it) return; this.index = i;
    this.kicker.textContent = it.kicker; this.title.textContent = it.title; this.sub.textContent = it.sub || ''; this.sub.style.display = it.sub ? '' : 'none';
    const src = it.art || 'img/hero_default.jpg';
    if (this.art.dataset.src !== src) {
      this.art.dataset.src = src;
      const apply = (url) => { const bg = `url("${url.replace(/"/g, '%22')}")`; if (fade) { this.art.style.opacity = '0'; requestAnimationFrame(() => { this.art.style.backgroundImage = bg; this.art.style.opacity = '1'; }); } else this.art.style.backgroundImage = bg; };
      const next = new Image();
      next.onload = () => { if (this.art.dataset.src === src) apply(src); };
      next.onerror = () => { if (this.art.dataset.src === src) apply('img/hero_default.jpg'); }; // imagem que não existe: fica o fundo padrão
      next.src = src;
    }
    mount(this.dots, this.items.length > 1 && this.items.map((_, n) => h('i', { class: n === i ? 'on' : '' })));
  }
}

/* ======================= Ao vivo / Filmes / Séries ======================= */
const HEADING = { live: 'TV ao vivo', vod: 'Filmes', series: 'Séries' };
function showCatalog(type, gid) {
  back = showHome;
  open(showHome, () => call('categories', type), (cats) => drawCatalog(type, cats, gid), type);
}
function drawCatalog(type, cats, wanted) {
  back = showHome;
  if (!cats.length) return showMessage('Nenhuma categoria encontrada.', 'Voltar', showHome);
  let selected = Math.max(0, cats.findIndex((c) => c.id === wanted));
  let items = []; let list = []; let shown = 0; let filter = '';
  const title = h('h2'); const count = h('div', { class: 'n' }); const pane = h('div', { class: 'pane' });
  const what = { live: 'canais', vod: 'filmes', series: 'séries' }[type];
  const input = h('input', { type: 'search', placeholder: `Buscar em todos os ${what}`, 'aria-label': `Buscar em todos os ${what}`, autocomplete: 'off', spellcheck: 'false' });
  let searching = false;
  const rows = cats.map((c, i) => h('button', { class: 'fb', title: c.raw, onClick: () => { select(i); } }, c.name));
  const sentinelObs = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) more(); }, { root: pane, rootMargin: '800px' });
  const view = h('div', { class: 'catalog' },
    h('div', { class: 'side' }, h('h2', {}, HEADING[type]), h('div', { class: 'n' }, `${cats.length} pastas`), h('div', { class: 'folders' }, rows)),
    h('div', { class: 'cright' }, h('div', { class: 'chead' }, h('div', { class: 't' }, title, count), input), pane));
  frame(view, type);
  const holder = () => (type === 'live' ? h('div', { class: 'rows' }) : h('div', { class: 'grid' }));
  let box = null;
  function cell(it) {
    if (type === 'live') {
      const b = h('button', { class: 'lrow', title: it.title }, it.art ? lazyImg(it.art, 'pic', () => h('div', { class: 'pic ph' })) : h('div', { class: 'pic ph' }), h('div', {}, h('div', { class: 'tt' }, it.title)));
      b.addEventListener('click', () => { if (b.dataset.held) { delete b.dataset.held; return; } playLive({ id: it.id, title: it.title }, items.filter((x) => x.id), items.indexOf(it)); });
      attachHold(b, () => toggleFavorite('live', it)); attachWarm(b, () => warmUp('live', it.id));
      return b;
    }
    const gname = searching ? (cats.find((c) => c.id === it.gid)?.name || '') : cats[selected].name;
    return tile({ style: 'poster', title: it.title, art: it.art, action: () => showDetail(type, { ...it, gname }, () => drawCatalog(type, cats, cats[selected].id)), hold: () => toggleFavorite(type, it) });
  }
  function more() {
    if (!box || shown >= list.length) return;
    const frag = document.createDocumentFragment(); const end = Math.min(list.length, shown + (type === 'live' ? 80 : 60));
    for (let i = shown; i < end; i++) frag.append(cell(list[i]));
    shown = end; box.append(frag);
  }
  function render() {
    list = items;
    count.textContent = searching ? (items.length >= 600 ? 'Primeiros 600 resultados em todas as pastas. Refine a busca.' : `${items.length} resultado(s) em todas as pastas`)
      : items.length >= 15000 ? 'Primeiros 15000 itens. Use a Busca para os demais.' : `${items.length} itens`;
    sentinelObs.disconnect(); pane.scrollTop = 0; shown = 0;
    if (!list.length) { box = null; mount(pane, h('div', { class: 'empty' }, searching ? `Nada encontrado para “${filter.trim()}”.` : 'Nada por aqui.')); return; }
    box = holder(); const sentinel = h('div', { class: 'sentinel' });
    mount(pane, box, sentinel); more(); sentinelObs.observe(sentinel);
  }
  async function select(i) {
    selected = i; rows.forEach((r, k) => r.classList.toggle('on', k === i));
    const c = cats[i]; title.textContent = c.name; count.textContent = ''; items = []; filter = ''; input.value = ''; searching = false;
    sentinelObs.disconnect(); box = null; mount(pane, h('div', { class: 'center' }, loader(false)));
    const my = ++request;
    try { const got = await call('items', type, c.id); if (my !== request) return; items = got; render(); }
    catch { if (my === request) mount(pane, h('div', { class: 'empty' }, 'Não foi possível carregar esta pasta.', btn('Tentar novamente', null, false, () => select(i)))); }
  }
  // busca enquanto digita (250 ms), em todas as pastas do tipo; campo vazio volta para a pasta aberta
  let ft = null;
  input.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(runSearch, 250); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; runSearch(); } else if (e.key === 'ArrowDown') { e.preventDefault(); pane.querySelector('button')?.focus(); } });
  async function runSearch() {
    filter = input.value; const term = filter.trim();
    if (!term) { if (searching) select(selected); return; }
    const my = ++request; searching = true;
    rows.forEach((r) => r.classList.remove('on')); title.textContent = `Busca: “${term}”`; count.textContent = 'Buscando...';
    sentinelObs.disconnect(); box = null; mount(pane, h('div', { class: 'center' }, loader(false)));
    try { const got = await call('search-type', type, term); if (my !== request) return; items = got; render(); }
    catch (e) { if (my === request) { count.textContent = ''; mount(pane, h('div', { class: 'empty' }, e.message || 'Não foi possível buscar no provedor.')); } }
  }
  select(selected);
  rows[selected]?.focus({ preventScroll: true }); rows[selected]?.scrollIntoView({ block: 'center' });
}

/* ======================= detalhe ======================= */
function showDetail(type, item, parent) {
  if (type !== 'live') call('remember', type, item.id, item.name, false).catch(() => {});
  open(parent, () => Promise.all([call('detail', type, item), loadUser(), call('is-favorite', type, item.id).catch(() => false)]), ([d, , fav]) => drawDetail(type, item, d, fav, parent));
}
function drawDetail(type, item, d, fav, parent) {
  back = parent;
  const name = item.name; const title = d.title || item.title || name; const art = item.art || d.poster;
  const bd = h('img', { class: 'bd', alt: '' }); const bdSrc = d.backdrop || art;
  if (bdSrc) { bd.src = bdSrc; bd.addEventListener('error', () => bd.remove(), { once: true }); } else bd.remove();
  const kicker = (type === 'series' ? 'SÉRIE' : 'FILME') + (item.gname ? ` · ${String(item.gname).toUpperCase()}` : '');
  const meta = [d.year, d.rating ? `★ ${d.rating}` : '', d.duration, d.genre].filter(Boolean).join('  •  ');
  const play = btn('Assistir', 'ic_play', true);
  const favBtn = btn(fav ? 'Remover dos favoritos' : 'Favoritar', 'ic_heart', false, async () => { const r = await toggleFavorite(type, item); if (r != null) caption(favBtn, r ? 'Remover dos favoritos' : 'Favoritar'); });
  const col = h('div', { class: 'col' },
    h('div', { class: 'top' }, art ? posterImg(art) : h('div', { class: 'pst' }),
      h('div', { class: 'info' }, h('div', { class: 'kicker' }, kicker), h('h1', {}, title), meta && h('div', { class: 'meta' }, meta), d.plot && h('div', { class: 'plot' }, d.plot),
        h('div', { class: 'acts' }, play, favBtn), d.cast && h('div', { class: 'cast' }, `Elenco: ${d.cast}`))));
  const view = h('div', { class: 'detail' }, h('div', { class: 'bdw' }, bd), col);
  frame(view, currentNav);
  const again = () => showDetail(type, item, parent);
  onReturn = () => loadUser().then(() => drawDetail(type, item, d, fav, parent)); // ao voltar do player atualiza "Continuar"
  if (type === 'series') {
    const seasons = Object.keys(d.seasons || {}).filter((s) => d.seasons[s]?.length).sort((a, b) => Number(a) - Number(b));
    if (!seasons.length) { play.remove(); col.append(h('div', { class: 'note', style: { padding: '20px 0 0' } }, 'Nenhum episódio disponível para esta série.')); }
    else {
      const all = seasons.flatMap((s) => d.seasons[s].map((ep) => ({ ...ep, season: s })));
      let resume = null;
      for (const ep of all) { const p = userData.map[`ep/${ep.id}`]; if (p && (!resume || p.at > resume.p.at)) resume = { ep, p }; }
      const target = resume?.ep || all[0];
      if (resume) caption(play, `Continuar T${resume.ep.season}:E${resume.ep.num || ''}`);
      const playEp = (ep) => playSeries({ id: item.id, name, art, title }, all, ep);
      play.addEventListener('click', () => playEp(target));
      attachWarm(play, () => warmUp('series', target.id, target.ext, userData.map[`ep/${target.id}`]?.pos || 0));
      const chips = h('div', { class: 'chips' }); const eps = h('div', { class: 'eps' });
      let cur = resume?.ep.season || seasons[0];
      const showSeason = (s) => {
        cur = s; chips.querySelectorAll('.chip2').forEach((c) => c.classList.toggle('on', c.dataset.s === s));
        mount(eps, d.seasons[s].map((ep, n) => {
          const p = userData.map[`ep/${ep.id}`];
          const line = [ep.duration, p ? 'em andamento' : ''].filter(Boolean).join('  •  ');
          const row = h('button', { class: 'ep', onClick: () => playEp({ ...ep, season: s }) }, h('span', { class: 'no' }, ep.num || n + 1),
            h('div', { class: 'tx' }, h('div', { class: 'tt' }, ep.title || `Episódio ${n + 1}`), line && h('div', { class: 'ss' }, line)), icon('ic_play'));
          attachWarm(row, () => warmUp('series', ep.id, ep.ext, p?.pos || 0));
          return row;
        }));
      };
      mount(chips, seasons.map((s) => h('button', { class: 'chip2', 'data-s': s, onClick: () => showSeason(s) }, `Temporada ${s}`)));
      col.append(h('div', { class: 'lbl' }, 'TEMPORADAS'), chips, h('div', { class: 'lbl' }, 'EPISÓDIOS'), eps);
      showSeason(cur);
    }
  } else {
    const p = userData.map[`movie/${item.id}`];
    if (p) caption(play, 'Continuar');
    play.addEventListener('click', () => playMovie({ ...item, ext: d.ext || item.ext }, p?.pos || 0));
    attachWarm(play, () => warmUp('movie', item.id, d.ext || item.ext, p?.pos || 0));
    // o provedor já disse o formato: HEVC/H.265 ou 10 bits vão direto para a conversão (sem a tentativa que falha antes)
    if (S.ffmpeg && !convert.get('movie', item.id) && (/^(hevc|h265)$/.test(d.vcodec || '') || (d.vcodec === 'h264' && d.tenBit))) convert.set('movie', item.id, d.durationSecs || 0);
    // quem abre a tela do filme quase sempre dá play: já vai abrindo (ou convertendo) enquanto a pessoa lê
    setTimeout(() => { if (play.isConnected && !current) warmUp('movie', item.id, d.ext || item.ext, p?.pos || 0); }, 350);
  }
  // Sugeridos para você (TMDB + gosto + semelhança), com o número do Top 10
  const box = h('div'); col.append(box);
  const my = request;
  call('suggest', type, { id: item.id, name, gid: item.gid || '' }, parseInt(d.year, 10) || 0).then((list) => {
    if (my !== request || !view.isConnected || list.length < 4) return;
    box.append(shelf('Sugeridos para você', list.map((e) => ({ style: 'poster', title: e.title, art: e.art, action: () => showDetail(type, e, again), hold: () => toggleFavorite(type, e) })), true));
  }).catch(() => {});
  play.isConnected ? play.focus({ preventScroll: true }) : favBtn.focus({ preventScroll: true });
}

/* ======================= busca ======================= */
function showSearch(previous = '') {
  back = showHome;
  const field = h('input', { class: 'sfield', placeholder: 'Buscar canais, filmes e séries', value: previous, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Busca' });
  const status = h('div', { class: 'note' }, 'Digite para pesquisar'); const results = h('div');
  const view = h('div', { class: 'scroll page' }, h('h2', {}, 'Busca'), field, status, results);
  frame(view, 'search');
  let timer = null;
  const here = () => showSearch(field.value.trim());
  const run = async () => {
    const mine = ++request; const term = field.value.trim();
    if (!term) { results.replaceChildren(); status.textContent = 'Digite para pesquisar'; return; }
    status.textContent = 'Buscando...';
    try {
      const r = await call('search', term); if (mine !== request) return;
      const shelves = [];
      for (const [t, heading] of [['live', 'Canais'], ['vod', 'Filmes'], ['series', 'Séries']]) {
        const found = r[t] || []; if (!found.length) continue;
        shelves.push(shelf(`${heading} · ${found.length}`, found.map((it, i) => (t === 'live'
          ? { style: 'channel', title: it.title, logo: it.art, accent: null, action: () => playLive({ id: it.id, title: it.title }, found, i), hold: () => toggleFavorite('live', it), warm: () => warmUp('live', it.id) }
          : { style: 'poster', title: it.title, art: it.art, action: () => showDetail(t, it, here), hold: () => toggleFavorite(t, it) }))));
      }
      mount(results, shelves);
      const total = ['live', 'vod', 'series'].reduce((n, t) => n + (r[t]?.length || 0), 0);
      status.textContent = r.failed ? (total ? 'Resultados incompletos: o provedor falhou em parte da busca.' : 'Não foi possível buscar no provedor.') : total ? '' : `Nada encontrado para “${term}”.`;
    } catch (e) { if (mine === request) status.textContent = e.message || 'Não foi possível buscar no provedor.'; }
  };
  field.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 250); });
  field.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); results.querySelector('.tile')?.focus(); } });
  if (previous) run();
  field.focus(); field.setSelectionRange(field.value.length, field.value.length);
}

/* ======================= favoritos ======================= */
async function showFavorites() {
  back = showHome;
  await loadUser();
  const all = [...userData.favlive, ...userData.favmedia];
  const view = h('div', { class: 'scroll page' }, h('h2', {}, 'Favoritos'));
  if (!all.length) view.append(h('div', { class: 'note' }, 'Nenhum favorito ainda. Clique com o botão direito (ou segure) sobre um canal, filme ou série.'));
  else {
    view.append(h('div', { class: 'note sm' }, 'Clique com o botão direito (ou segure) sobre um item para remover.'));
    for (const [t, heading] of [['live', 'Canais'], ['vod', 'Filmes'], ['series', 'Séries']]) {
      const mine = all.filter((x) => x.t === t); if (!mine.length) continue;
      const remove = (it) => () => toggleFavorite(t, it).then(showFavorites);
      view.append(shelf(heading, mine.map((it, i) => (t === 'live'
        ? { style: 'channel', title: it.title, logo: it.art, accent: null, action: () => playLive({ id: it.id, title: it.title }, mine, i), hold: remove(it), warm: () => warmUp('live', it.id) }
        : { style: 'poster', title: it.title, art: it.art, action: () => showDetail(t, it, showFavorites), hold: remove(it) }))));
    }
  }
  frame(view, 'favs');
  view.querySelector('.tile')?.focus({ preventScroll: true });
}

/* ======================= ajustes (SettingsScreen) ======================= */
const settings = {
  names: ['Minha conta', 'Conteúdo', 'Dispositivo', 'Acesso por chave', 'TMDB', 'Rede / IPv6', 'Sobre'],
  section: 0, token: 0, listStatus: '', busy: false, rows: [], pane: null, keyTimer: null,
  leave() { this.token++; clearTimeout(this.keyTimer); },
  open() { this.section = 0; this.listStatus = ''; this.draw(false); call('sync-background').catch(() => {}); },
  async draw(focusPane) {
    await refreshState().catch(() => {});
    const pane = h('div', { class: 'in' }); const paneScroll = h('div', { class: 'spane' }, pane); this.pane = pane;
    this.rows = this.names.map((n, i) => h('button', { class: 'fb', onClick: () => { this.show(i); this.focusFirst(); } }, n));
    this.rows.forEach((r, i) => r.addEventListener('focus', () => { if (r.matches(':focus-visible')) this.show(i); }));
    const view = h('div', { class: 'sett' }, h('div', { class: 'side' }, h('h2', {}, 'Configurações'), h('div', { class: 'smenu' }, this.rows)), paneScroll);
    frame(view, 'settings');
    back = () => { if (paneScroll.contains(document.activeElement)) this.rows[this.section].focus(); else showHome(); };
    this.shown = -1; this.show(this.section);
    if (focusPane) this.focusFirst(); else this.rows[this.section].focus({ preventScroll: true });
  },
  focusFirst() { requestAnimationFrame(() => this.pane?.querySelector('button,input')?.focus({ preventScroll: true })); },
  show(i) {
    if (this.shown === i) return;
    this.shown = i; this.section = i; this.token++; clearTimeout(this.keyTimer);
    this.rows.forEach((r, k) => r.classList.toggle('on', k === i));
    this.pane.replaceChildren(); this.pane.parentElement.scrollTop = 0;
    [this.account, this.content, this.device, this.accessKey, this.tmdb, this.network, this.about][i].call(this, this.pane);
  },
  work(job, done) { const t = this.token; job().then((v) => { if (t === this.token) done(v, null); }, (e) => { if (t === this.token) done(null, e); }); },
  card(pane, ...kids) { const c = h('div', { class: 'card' }, kids); pane.append(c); return c; },
  tag: (text, top = 0) => h('div', { class: 'tag', style: { paddingTop: `${top}px` } }, text),
  line: (text, size = 14, color = '', bold = false, top = 6) => h('div', { class: 'line', style: { fontSize: `${size}px`, color: color || '', fontWeight: bold ? 700 : '', paddingTop: `${top}px` } }, text),
  action(pane, text, primary, run) { const b = btn(text, null, primary, run); pane.append(b); return b; },

  account(pane) {
    if (!S.hasSession) { this.card(pane, this.line('Disponível depois que este dispositivo estiver conectado.', 14, '', false, 0)); return; }
    const fill = (data, note) => {
      pane.replaceChildren();
      const info = data?.user_info;
      if (!info || !Object.keys(info).length || String(info.auth) === '0') this.card(pane, this.line('O provedor não informa os dados da conta neste servidor. Para saber o vencimento, fale com o seu provedor.', 14, '', false, 0));
      else {
        const ts = Number(data.server_info?.timestamp_now); const now = ts > 1e9 && !note.startsWith('Última') ? ts : Date.now() / 1000;
        const st = String(info.status || '').toLowerCase();
        const statusText = { active: 'Ativa', expired: 'Vencida', disabled: 'Desativada', banned: 'Bloqueada', '': 'Não informado', null: 'Não informado' }[st] ?? info.status;
        const green = '#5CDB95'; const amber = '#FFB84D'; const red = '#FF6B6B';
        const exp = Math.floor(Number(info.exp_date)); const expires = exp > 1e9 && exp < 2147e6 ? exp : null;
        const date = (s) => new Date(s * 1000).toLocaleDateString('pt-BR');
        const kids = [this.tag('STATUS DA CONTA'), this.line(statusText, 24, statusText === 'Ativa' ? green : statusText === 'Não informado' ? 'var(--text)' : red, true, 0), this.tag('VENCIMENTO', 16)];
        if (!expires) kids.push(this.line('Sem data de vencimento', 22, 'var(--text)', true, 0), this.line('O provedor não informou uma data de vencimento.'));
        else {
          const secs = expires - now; const days = secs >= 0 ? Math.floor(secs / 86400) : -1;
          const color = days <= 0 ? red : days <= 7 ? amber : 'var(--text)';
          kids.push(this.line(date(expires), 28, color, true, 0), this.line(days < 0 ? 'Acesso vencido. Fale com o seu provedor para renovar.' : days === 0 ? 'Vence hoje' : days === 1 ? 'Falta 1 dia' : `Faltam ${days} dias`, 16, days <= 0 ? red : days <= 7 ? amber : green, true));
        }
        if (String(info.is_trial) === '1' || String(info.is_trial).toLowerCase() === 'true') kids.push(this.line('Tipo: período de teste', 14, '', false, 14));
        const max = parseInt(info.max_connections, 10) || 0; if (max > 0) kids.push(this.line(`Telas ao mesmo tempo: ${max}  (em uso agora: ${parseInt(info.active_cons, 10) || 0})`));
        const since = Number(info.created_at); if (since > 1e9) kids.push(this.line(`Cliente desde: ${date(since)}`));
        this.card(pane, kids);
      }
      if (note) pane.append(this.line(note, 12, 'var(--mute)', false, 10));
    };
    this.work(() => call('account-cached'), (cached) => {
      if (cached) fill(cached, 'Última consulta salva. Atualizando...'); else this.card(pane, this.line('Consultando a sua conta...', 14, '', false, 0));
      this.work(() => call('account-info'), (r, e) => {
        const had = pane.contains(document.activeElement);
        if (r) fill(r.data, r.note); else { pane.replaceChildren(); this.card(pane, this.line(e?.message || 'Não foi possível consultar a conta agora. Tente novamente mais tarde.', 14, '', false, 0)); }
        const again = this.action(pane, 'Atualizar', false, () => { this.shown = -1; this.show(0); this.focusFirst(); });
        if (had) again.focus();
      });
    });
  },

  content(pane) {
    const stateText = (s) => ({ expired: 'expirada', disabled: 'desativada', deactivated: 'desativada', awaiting_configuration: 'aguardando configuração', session_required: 'sessão necessária', offline: 'sem resposta do servidor', error: 'serviço indisponível' }[s] || '');
    const nameOf = (i) => S.lists[i]?.name || `Lista ${i + 1}`;
    this.card(pane, this.tag('LISTA EM USO'), this.line(S.lists.length ? nameOf(S.active) : 'Não conectado', 19, 'var(--text)', true, 0));
    pane.append(this.tag('MINHAS LISTAS', 16));
    S.lists.forEach((l, i) => {
      const used = i === S.active; const st = stateText(l.state);
      this.action(pane, nameOf(i) + (used ? '  (em uso)' : '') + (st ? `  -  ${st}` : ''), false, () => {
        if (this.busy) return;
        const msg = (used ? 'Em uso neste aparelho.' : 'Guardada neste aparelho.') + (st ? ` Estado: ${st}.` : '');
        if (used) dialog(nameOf(i), msg, 'Excluir lista', () => this.confirmDelete(i, nameOf(i)));
        else dialog(nameOf(i), msg, 'Usar esta lista', async () => { await call('set-active', i); connect(); }, 'Excluir lista', () => this.confirmDelete(i, nameOf(i)));
      });
    });
    this.action(pane, '+  Adicionar nova lista', true, () => {
      if (this.busy) return;
      if (S.lists.length >= S.maxLists) toast(`Limite de ${S.maxLists} listas. Exclua uma para adicionar outra.`); else this.addList();
    });
    this.action(pane, 'Atualizar listas agora', false, () => this.refreshLists());
    if (this.listStatus) pane.append(this.line(this.listStatus, 14, '', false, 12));
  },
  confirmDelete(i, name) {
    dialog('Excluir lista?', `"${name}" será removida deste aparelho.`, 'Excluir', async () => {
      this.busy = true;
      try {
        const r = await call('remove-list', i);
        this.listStatus = r.offline ? 'Lista excluída. O servidor será avisado depois.' : 'Lista excluída.';
        if (!r.hasSession) { await refreshState(); activate(); } else if (r.wasActive) connect(); else { this.shown = -1; this.draw(true); }
      } catch (e) { toast(e.message); } finally { this.busy = false; }
    });
  },
  async refreshLists() {
    if (this.busy) return;
    this.busy = true; this.listStatus = 'Consultando o servidor...'; await this.draw(true);
    try {
      const r = await call('refresh-lists');
      let note = `Listas verificadas: ${Math.max(0, r.total - r.failed)} ok` + (r.failed > 0 ? `, ${r.failed} com problema` : '') + '.';
      if (!r.sync) note += ' Não foi possível buscar listas novas.';
      else { if (r.sync.added > 0) note += ` ${r.sync.added} lista(s) nova(s) do servidor.`; if (r.sync.removed > 0) note += ` ${r.sync.removed} removida(s) no servidor.`; }
      this.listStatus = note; this.busy = false;
      if (!r.hasSession) { await refreshState(); activate(); } else if (r.sync?.activeRemoved) connect(); else if (currentNav === 'settings' && this.section === 1) { this.shown = -1; this.draw(true); }
    } catch (e) { this.busy = false; this.listStatus = e.message; this.draw(true); }
  },
  addList() {
    current?.stop(); warmDrop(); this.leave(); screenName = 'connect';
    const leave = () => { connectScreen?.stop(); connectScreen = null; shellEl = null; this.section = 1; this.draw(true); };
    connectScreen = new ConnectScreen(true, () => { connectScreen = null; shellEl = null; connect(); }, leave);
    back = leave; shellEl = null;
    mount($app, connectScreen.view); connectScreen.start();
  },

  device(pane) {
    this.card(pane, this.tag(`MAC VIRTUAL DO ${theme.name.toUpperCase()}`), this.line(S.mac, 28, 'var(--text)', true, 0), this.tag('CÓDIGO DO DISPOSITIVO', 14), this.line(S.code, 18, 'var(--text)', true, 0), this.tag('ID DO APARELHO', 14), this.line(S.shortId, 18, 'var(--dim)', true, 0));
    pane.append(this.line('Informe este MAC virtual ao seu provedor para vincular a sua lista. Ele é gerado a partir do ID deste aparelho.', 14, '', false, 10));
    const info = h('div', { style: { width: '100%' } }, this.line('Consultando informações do aparelho...', 14, '', false, 14)); pane.append(info);
    this.work(() => call('device-info'), (d) => {
      if (!d) return;
      mount(info, this.line(`Aparelho: ${d.model}`, 14, '', false, 14), this.line(`Sistema: ${d.system}`), this.line(`Rede: ${d.network}`), this.line(`Endereço IP: ${d.ip}`),
        h('div', { class: 'line' }, 'Canal com o painel: ', h('span', { class: 'linktext' }, online ? 'Conectado' : 'Reconectando...')),
        this.line(`Formatos extras (ffmpeg): ${d.ffmpeg ? 'disponível' : 'não encontrado'}`));
    });
    pane.append(this.tag('TELA', 22));
    const fs = this.action(pane, 'Tela cheia', false, async () => { const onNow = await call('fullscreen'); caption(fs, `Tela cheia: ${onNow ? 'ligada' : 'desligada'}`); });
    call('is-fullscreen').then((onNow) => caption(fs, `Tela cheia: ${onNow ? 'ligada' : 'desligada'}`)).catch(() => {});
    pane.append(this.line('Atalho: tecla F11 liga e desliga a tela cheia.'));
    pane.append(this.tag('DADOS DESTE APARELHO', 22));
    this.action(pane, 'Atualizar a tela inicial', false, async () => { await call('refresh-home'); homePlan = null; showHome(true); });
    this.action(pane, 'Limpar “Continuar assistindo”', false, () => dialog('Limpar histórico?', 'O progresso salvo desta lista será apagado.', 'Limpar', async () => { await call('clear-progress'); await loadUser(); toast('Histórico limpo'); }));
    this.action(pane, 'Limpar favoritos', false, () => dialog('Limpar favoritos?', 'Os favoritos desta lista serão apagados.', 'Limpar', async () => { await call('clear-favorites'); await loadUser(); toast('Favoritos limpos'); }));
    this.action(pane, 'Limpar imagens e cache', false, async () => { await call('clear-cache'); homePlan = null; toast('Cache limpo'); });
  },

  accessKey(pane) {
    if (!S.hasSession) { this.card(pane, this.line('Disponível depois que este dispositivo estiver conectado.', 14, '', false, 0)); return; }
    const value = this.line('------', 40, 'var(--text)', true, 0); const status = this.line('', 14, '', false, 10);
    this.card(pane, this.tag('CHAVE DE ACESSO (6 DÍGITOS)'), value, this.line('Use esta chave, junto com o MAC deste aparelho, na tela Login de dispositivo do painel para trocar ou remover a lista. Vale por 10 minutos e só pode ser usada uma vez.'), status);
    let asking = false;
    this.action(pane, 'Gerar chave', true, () => {
      if (asking) return; asking = true; status.textContent = 'Gerando chave...';
      this.work(() => call('device-key'), (r, e) => {
        asking = false;
        if (e) { value.textContent = '------'; status.textContent = e.message || 'Sem conexão com o servidor.'; return; }
        const key = String(r.key); value.textContent = `${key.slice(0, 3)} ${key.slice(-3)}`;
        const ttl = Math.max(1, Number(r.ttl) || 600);
        status.textContent = `Válida por ${Math.round(ttl / 60)} minutos. Nova chave invalida a anterior.`;
        clearTimeout(this.keyTimer); this.keyTimer = setTimeout(() => { value.textContent = '------'; status.textContent = 'A chave expirou.'; }, ttl * 1000);
      });
    });
  },

  tmdb(pane) {
    this.work(() => call('tmdb-setting'), (onNow) => {
      pane.replaceChildren();
      this.card(pane, this.tag('THE MOVIE DATABASE (TMDB)'), this.line(`Integração: ${onNow ? 'ATIVADA' : 'DESATIVADA'}`, 20, 'var(--text)', true, 0));
      const b = this.action(pane, onNow ? 'Desativar TMDB' : 'Ativar TMDB', true, async () => {
        await call('tmdb-setting', !onNow); await call('refresh-home'); homePlan = null;
        toast(onNow ? 'TMDB desativado. Informações originais da lista mantidas.' : 'TMDB ativado.');
        this.shown = -1; this.show(4); this.focusFirst();
      });
      pane.append(this.line('Ao ativar, o aplicativo consulta imagens, sinopses e detalhes de filmes e séries em português. Não altera a sua lista nem os links de reprodução.', 14, '', false, 14));
      void b;
    });
  },

  network(pane) {
    const local = this.line('Consultando informações do aparelho...', 14, '', false, 14); const server = this.line('Testando conexão com o servidor...', 14, '', false, 10);
    this.card(pane, this.line('DIAGNÓSTICO IPv6', 19, 'var(--text)', true, 0), local, server, this.line('Sem endereço IPv6 não significa aparelho incompatível. O teste verifica a conexão do app, não garante reprodução de vídeo por IPv6.', 14, '', false, 14));
    let testing = false;
    const test = () => {
      if (testing) return; testing = true; local.textContent = 'Consultando informações do aparelho...'; server.textContent = 'Testando conexão com o servidor...';
      this.work(() => call('ipv6-test'), (r) => { testing = false; if (r) { local.textContent = r.local; server.textContent = r.server; } });
    };
    this.action(pane, 'Testar novamente', false, test);
    test();
  },

  about(pane) {
    this.card(pane, this.line(theme.name, 22, 'var(--text)', true, 0), this.line(`Versão ${S.version} · ${S.os}`, 14, 'var(--light)'),
      this.line(`O ${theme.name} é apenas um reprodutor. Não fornecemos, não hospedamos e não vendemos conteúdo. Use somente listas que você tem direito de acessar.`, 14, '', false, 10));
    this.action(pane, 'Procurar atualização', false, async () => { toast('Procurando versão nova…'); const r = await call('update-check', true).catch(() => null); if (r?.text) toast(r.text, true); });
    pane.append(this.line('Créditos de metadados: TMDB', 16, 'var(--light)', true, 18), this.line('This product uses the TMDB API but is not endorsed or certified by TMDB. https://www.themoviedb.org'));
  },
};

/* ======================= reprodução: pré-carregamento (Warm) ======================= */
const HLS_CFG = {
  enableWorker: true, lowLatencyMode: false, startFragPrefetch: true, testBandwidth: false, abrEwmaDefaultEstimate: 4_000_000,
  maxBufferLength: 30, maxMaxBufferLength: 60, maxBufferSize: 80 * 1000 * 1000, backBufferLength: 30, maxBufferHole: 0.5, nudgeMaxRetry: 8,
  liveSyncDurationCount: 4, liveMaxLatencyDurationCount: 14, maxLiveSyncPlaybackRate: 1,
  manifestLoadingTimeOut: 10000, manifestLoadingMaxRetry: 1, levelLoadingTimeOut: 10000, levelLoadingMaxRetry: 2, fragLoadingTimeOut: 20000, fragLoadingMaxRetry: 3,
};
// TS começa a tocar enquanto baixa: buffer inicial pequeno (128 KB) e carregamento antes do MediaSource abrir
const TS_CFG = { enableWorker: true, enableStashBuffer: true, stashInitialSize: 128 * 1024, deferLoadAfterSourceOpen: false, seekType: 'range', liveBufferLatencyChasing: false, lazyLoad: false, autoCleanupSourceBuffer: true, autoCleanupMaxBackwardDuration: 40, autoCleanupMinBackwardDuration: 20 };
const warm = { key: '', video: null, hls: null, ts: null, urls: null, remux: null, pending: false, expire: null, timer: null };
/** Formato do ao vivo que abre primeiro: o que funcionou da última vez; na primeira vez, TS (começa a tocar enquanto baixa). */
const liveMode = () => (store.get('livemode', '') === 'hls' || !window.mpegts?.isSupported() ? 'hls' : 'ts');
function warmDrop() {
  clearTimeout(warm.expire); clearTimeout(warm.timer);
  try { warm.hls?.destroy(); } catch { /* ok */ }
  try { warm.ts?.destroy(); } catch { /* ok */ }
  if (warm.video) { warm.video.removeAttribute('src'); warm.video.load(); }
  if (warm.remux) call('remux-cancel', warm.remux.url).catch(() => {});
  Object.assign(warm, { key: '', video: null, hls: null, ts: null, urls: null, remux: null, pending: false });
}
/** Prepara o vídeo em foco por baixo dos panos (um por vez, só sem reprodução ativa) e solta em 45 s. */
async function warmUp(kind, id, ext, pos = 0) {
  if (current) return;
  const key = `${kind}:${id}`; if (warm.key === key && (warm.video || warm.remux || warm.pending)) return;
  warmDrop(); warm.key = key; warm.pending = true;
  try {
    const u = await call('urls', kind === 'movie' ? 'vod' : kind, id, ext); if (warm.key !== key || current) return;
    // filme que precisa de conversão (4K HEVC...): o ffmpeg já começa a converter enquanto a pessoa vê a tela do filme
    const known = kind !== 'live' && S.ffmpeg && convert.get(kind === 'movie' ? 'movie' : 'series', id);
    if (known) {
      const r = await call('remux-prewarm', u.url, { height: 1080, duration: known.dur || 0, ss: pos > 10 ? Math.floor(pos) : 0 }).catch(() => ({ error: 'fail' }));
      if (warm.key !== key || current) { if (!r.error) call('remux-cancel', r.url).catch(() => {}); return; }
      if (r.error) return warmDrop();
      warm.remux = r; warm.urls = u; warm.pending = false; warm.expire = setTimeout(warmDrop, 50000);
      return;
    }
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
    warm.video = v; warm.urls = u;
    if (kind === 'live') {
      if (liveMode() === 'ts' && window.mpegts?.isSupported()) {
        const p = window.mpegts.createPlayer({ type: 'mpegts', isLive: true, url: u.ts }, TS_CFG); warm.ts = p;
        p.attachMediaElement(v); p.on(window.mpegts.Events.ERROR, () => { if (warm.key === key) warmDrop(); }); p.load();
      } else if (window.Hls?.isSupported()) {
        const hls = new window.Hls({ ...HLS_CFG, maxBufferLength: 8 }); warm.hls = hls;
        hls.on(window.Hls.Events.ERROR, (_e, d) => { if (d.fatal && warm.key === key) warmDrop(); });
        hls.loadSource(u.hls); hls.attachMedia(v);
      } else return warmDrop();
    } else if (/^(mp4|m4v|webm|mov)$/i.test(ext || 'mp4') && !convert.get(kind === 'movie' ? 'movie' : 'series', id)) { v.src = u.url; if (pos > 10) v.currentTime = pos; }
    else return warmDrop();
    warm.pending = false; warm.expire = setTimeout(warmDrop, 45000);
  } catch { if (warm.key === key) warmDrop(); }
}
function attachWarm(el, fn) {
  const later = () => { clearTimeout(warm.timer); warm.timer = setTimeout(fn, 600); };
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) later(); });
  el.addEventListener('blur', () => clearTimeout(warm.timer));
  el.addEventListener('mouseenter', () => { clearTimeout(warm.timer); warm.timer = setTimeout(fn, 250); });
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) { clearTimeout(warm.timer); fn(); } }); // o clique leva ~100 ms: já começa a abrir
  el.addEventListener('mouseleave', () => clearTimeout(warm.timer));
}
function takeWarm(kind, id) {
  if (warm.key === `${kind}:${id}` && warm.remux) {
    clearTimeout(warm.expire); clearTimeout(warm.timer);
    const w = { remux: warm.remux, urls: warm.urls };
    Object.assign(warm, { key: '', video: null, hls: null, ts: null, urls: null, remux: null, pending: false });
    return w;
  }
  if (warm.key !== `${kind}:${id}` || !warm.video || warm.video.error) { warmDrop(); return null; }
  clearTimeout(warm.expire); clearTimeout(warm.timer);
  const w = { video: warm.video, hls: warm.hls, ts: warm.ts, urls: warm.urls };
  Object.assign(warm, { key: '', video: null, hls: null, ts: null, urls: null, remux: null, pending: false });
  if (w.hls) w.hls.config.maxBufferLength = HLS_CFG.maxBufferLength;
  return w;
}

/* ======================= reprodução ======================= */
function playLive(ch, list = null, index = 0) { start({ kind: 'live', id: ch.id, title: ch.title, zap: list?.length > 1 ? list.map((x) => ({ id: x.id, title: x.title || x.name })) : null, zapIndex: index }); }
function playMovie(item, pos = 0) {
  call('remember', 'vod', item.id, item.name, true).catch(() => {});
  start({ kind: 'movie', id: item.id, ext: item.ext, title: item.title || item.name, name: item.name, art: item.art, start: pos });
}
function playSeries(series, all, ep) {
  const queue = all.map((x) => ({ id: x.id, ext: x.ext, season: x.season, num: x.num, epName: x.title, title: `${series.title || series.name} - ${x.title || `T${x.season}E${x.num}`}` }));
  const index = Math.max(0, queue.findIndex((q) => q.id === ep.id));
  start({ kind: 'series', series, queue, index });
}
async function resume(j) {
  if (j.kind !== 'ep') return playMovie({ id: j.id, ext: j.ext, name: j.name, title: j.title, art: j.art }, j.pos);
  // série: busca os episódios para os botões anterior/próximo funcionarem
  try {
    const d = await call('series-info', j.sid);
    const all = Object.keys(d.seasons).sort((a, b) => Number(a) - Number(b)).flatMap((s) => d.seasons[s].map((x) => ({ ...x, season: s })));
    const ep = all.find((x) => x.id === String(j.id));
    if (ep) return playSeries({ id: j.sid, name: j.sname, art: j.art, title: (j.name || '').split(' - ')[0] }, all, ep);
  } catch { /* sem a lista: toca só este episódio */ }
  playSeries({ id: j.sid, name: j.sname, art: j.art }, [{ id: String(j.id), ext: j.ext, season: j.season, num: j.num, title: j.epName }], { id: String(j.id) });
}
let current = null;
function start(o) { current?.stop(); current = new Player(o); window.__player = current; current.start(); }
const DIRECT = /^(mp4|m4v|webm|mov|m3u8|mp3|aac)$/i;
/** Filmes/episódios que precisaram de conversão: na próxima vez já abrem por ela (sem a tentativa direta). */
const convert = {
  key: (kind, id) => `${kind}:${id}`,
  get(kind, id) { return store.get('needs_convert', {})[this.key(kind, id)] || null; },
  set(kind, id, dur) { const all = store.get('needs_convert', {}); all[this.key(kind, id)] = { dur: Math.floor(dur || 0), at: Date.now() }; const k = Object.keys(all); if (k.length > 400) k.sort((x, y) => all[x].at - all[y].at).slice(0, 100).forEach((x) => delete all[x]); store.set('needs_convert', all); },
};
/** Este computador decodifica o vídeo sozinho? (o Chromium só diz "probably" quando a placa ou o próprio Chromium sabem tocar) */
function playableHere(info) {
  const v = document.createElement('video'); const can = (c) => v.canPlayType(`video/mp4; codecs="${c}"`) !== '';
  switch (info.vcodec) {
    case 'h264': return !info.tenBit;
    case 'hevc': case 'h265': return info.tenBit ? can('hvc1.2.4.L153.B0') : can('hvc1.1.6.L153.B0');
    case 'av1': return can('av01.0.08M.08');
    case 'vp9': return can('vp09.00.10.08');
    case 'vp8': case 'theora': return true;
    case '': return true; // não deu para ler: confia no navegador (a checagem de imagem ainda vale)
    default: return false; // mpeg2video, mpeg4, msmpeg4, vc1, wmv...
  }
}

const FITS = [['Ajustar', '', 'Ajustar à tela'], ['Preencher', 'fill', 'Preencher a tela (corta as bordas)'], ['Esticar', 'stretch', 'Esticar'], ['16:9', 'forced r169', 'Forçar 16:9'], ['4:3', 'forced r43', 'Forçar 4:3']];
const LANGS = { por: 'Português', pt: 'Português', pob: 'Português (Brasil)', eng: 'Inglês', en: 'Inglês', spa: 'Espanhol', es: 'Espanhol', jpn: 'Japonês', ja: 'Japonês', kor: 'Coreano', ko: 'Coreano', fre: 'Francês', fra: 'Francês', fr: 'Francês', ita: 'Italiano', it: 'Italiano', ger: 'Alemão', deu: 'Alemão', de: 'Alemão' };
class Player {
  constructor(o) { this.o = o; this.kind = o.kind; this.queue = o.queue || null; this.index = o.index || 0; this.zapIndex = o.zapIndex || 0; }
  get item() { return this.kind === 'series' ? this.queue[this.index] : this.kind === 'live' ? { id: this.o.id, title: this.o.title } : this.o; }
  urlKind() { return this.kind === 'movie' ? 'vod' : this.kind; }

  /** Diário curto do que aconteceu na reprodução (vai no diagnóstico da janela de erro). */
  note(text) { const d = new Date(); if (text.startsWith('abrindo')) this.openedAt = Date.now(); const el = this.openedAt ? ` (+${((Date.now() - this.openedAt) / 1000).toFixed(1)} s)` : ''; (this.events ||= []).push(`${d.toLocaleTimeString('pt-BR')}${el} ${text}`); if (this.events.length > 30) this.events.shift(); }

  start() {
    this.warm = takeWarm(this.kind === 'movie' ? 'movie' : this.kind, this.item.id);
    warmDrop();
    this.video = this.warm?.video || h('video', { preload: 'auto' });
    this.video.muted = false; this.video.autoplay = true; this.video.volume = store.get('volume', 1);
    this.loadEl = h('div', { class: 'load' }, loader(false));
    this.title = h('b');
    this.seekFill = h('i'); this.seekBuf = h('u'); this.seek = h('div', { class: 'seek', onClick: (e) => this.seekTo(e) }, this.seekBuf, this.seekFill);
    this.time = h('span', { class: 'tm' });
    this.playBtn = h('button', { class: 'cb', 'aria-label': 'Reproduzir ou pausar', onClick: () => this.toggle() });
    this.muteBtn = h('button', { class: 'cb', 'aria-label': 'Som', onClick: () => { this.video.muted = !this.video.muted; this.paintVol(); } });
    this.vol = h('input', { class: 'vol', type: 'range', min: 0, max: 1, step: 0.05, value: this.video.volume, 'aria-label': 'Volume' });
    this.vol.addEventListener('input', () => { this.video.volume = Number(this.vol.value); this.video.muted = false; store.set('volume', this.video.volume); this.paintVol(); });
    this.fit = store.get('fit', 0) % FITS.length; this.audio = 0; this.sub = -1; this.rate = 1;
    this.fitBtn = h('button', { class: 'pill', title: 'Ajustar a imagem na tela (Z)', onClick: () => this.nextFit() });
    this.tracksBtn = h('button', { class: 'cb', title: 'Áudio, legendas e velocidade (A)', 'aria-label': 'Áudio, legendas e velocidade', onClick: () => this.menu() }, svg('tracks'));
    this.posEl = h('span', { class: 'pos' });
    this.fullBtn = h('button', { class: 'cb', 'aria-label': 'Tela cheia', onClick: () => this.fullscreen() }, svg('full'));
    const live = this.kind === 'live'; const many = this.queue?.length > 1 || (live && this.o.zap);
    this.prevBtn = many && h('button', { class: 'cb', 'aria-label': live ? 'Canal anterior' : 'Episódio anterior', onClick: () => this.step(-1) }, svg('prev'));
    this.nextBtn = many && h('button', { class: 'cb', 'aria-label': live ? 'Próximo canal' : 'Próximo episódio', onClick: () => this.step(1) }, svg('next'));
    this.root = h('div', { class: 'player loading' }, this.video, this.loadEl,
      h('div', { class: 'hud' }, h('button', { class: 'cb', 'aria-label': 'Voltar', onClick: () => this.stop() }, svg('back')), this.title, this.posEl, h('span', { style: { flex: 1 } }), live && h('span', { class: 'livebadge' }, 'AO VIVO')),
      h('div', { class: 'ctl' }, !live && this.seek, h('div', { class: 'crow' }, this.prevBtn, this.playBtn, this.nextBtn, this.time, h('span', { style: { flex: 1 } }), this.fitBtn, this.tracksBtn, this.muteBtn, this.vol, this.fullBtn)));
    document.body.append(this.root);
    $app.inert = true; $layer.inert = false;
    call('player-state', true).catch(() => {});
    this.keys = (e) => this.key(e); document.addEventListener('keydown', this.keys, true);
    this.root.addEventListener('mousemove', () => this.wake());
    this.root.addEventListener('dblclick', (e) => { if (e.target === this.video) this.fullscreen(); });
    this.root.addEventListener('click', (e) => { if (e.target === this.video) this.toggle(); });
    this.root.addEventListener('wheel', (e) => { if (e.target.closest('.ctl')) return; this.volume(e.deltaY < 0 ? 0.05 : -0.05); }, { passive: true });
    this.root.addEventListener('mouseup', (e) => { if (e.button === 3) this.stop(); });
    this.paintPlay(); this.paintVol(); this.paintFit(); this.bind();
    call('is-fullscreen').then((v) => { this.wasFull = v; this.isFull = v; if (v) mount(this.fullBtn, svg('exitfull')); }).catch(() => {});
    this.tick = setInterval(() => this.paint(), 500);
    this.audit('opening');
    call('telemetry-seconds').then((s) => { if (!this.stopped) this.beat = setInterval(() => this.audit(this.state(), '', true), Math.max(15, s) * 1000); }).catch(() => {});
    this.load(true);
  }

  /* ---------- abrir ---------- */
  async load(first = false) {
    const it = this.item; this.loaded = false; this.root.classList.add('loading'); this.showLoader(true);
    this.title.textContent = this.kind === 'live' ? it.title : this.kind === 'series' ? it.title : this.o.title;
    this.tries = 0; this.failoverAsked = false; this.remuxed = false; this.base = 0; this.total = 0; this.retries = this.retries || 0; this.maint = false; this.triedRemux = false;
    this.pendingStart = this.kind === 'live' ? 0 : (first && this.o.start) || userData.map[this.progressKey()]?.pos || 0;
    this.forceTranscode = false; this.knownDur = 0; this.quality = 1080; this.audio = 0; this.sub = -1; this.tracksOf = ''; this.clearCues(); this.closeMenu();
    this.posEl.textContent = this.kind === 'live' && this.o.zap ? `${this.zapIndex + 1} de ${this.o.zap.length}` : ''; this.media = null; clearTimeout(this.picTimer);
    clearTimeout(this.reconnectTimer); clearTimeout(this.maintTimer);
    const w = first ? this.warm : null; this.warm = null;
    this.note(`abrindo ${this.kind} ${it.id}${it.ext || this.o.ext ? ` (.${it.ext || this.o.ext})` : ''}${this.pendingStart > 10 ? ` a partir de ${fmtTime(this.pendingStart)}` : ''}${w?.remux ? ' (conversão já adiantada)' : w?.urls ? ' (pré-carregado)' : ''}`);
    if (w?.urls && !w.remux) { this.adopt(w); return; }
    this.teardown();
    if (this.preRemux) { call('remux-cancel', this.preRemux.url).catch(() => {}); this.preRemux = null; }
    if (w?.remux) { this.urls = w.urls; this.preRemux = w.remux; }
    else try { this.urls = await call('urls', this.urlKind(), it.id, it.ext); } catch (e) { return this.fatal(e.message || 'Falha ao reproduzir'); }
    if (this.stopped || it.id !== this.item.id) return; // outro canal/episódio foi pedido enquanto buscava
    if (this.kind === 'live') { this.useTs = liveMode() === 'ts'; this.openLive(); }
    else this.openFile();
  }
  adopt(w) {
    this.urls = w.urls;
    if (w.hls) { this.hls = w.hls; this.hlsErrors(this.hls); this.useTs = false; this.mode = 'hls'; this.watch(); }
    else if (w.ts) { this.ts = w.ts; this.ts.on(window.mpegts.Events.ERROR, (t, d) => this.onError(`TS_${d || t}`)); this.useTs = true; this.mode = 'ts'; this.watch(); Promise.resolve(this.ts.play()).catch(() => {}); }
    else this.mode = 'file';
    if (this.video.readyState >= 1) this.onMeta();
    this.video.play().catch(() => {});
    if (this.video.readyState >= 3) this.ready();
  }
  teardown() {
    for (const k of ['hls', 'ts']) { try { this[k]?.destroy(); } catch { /* ok */ } this[k] = null; }
    clearTimeout(this.watchdog);
    this.video.removeAttribute('src'); this.video.load();
  }
  hlsErrors(hls) { hls.on(window.Hls.Events.ERROR, (_e, d) => { if (d.fatal) this.onError(`HLS_${d.details || d.type}`); }); }

  /** Ao vivo: alterna HLS e TS (e o ffmpeg depois de várias falhas), como o PlayerActivity. */
  openLive() {
    this.teardown(); const v = this.video;
    const useRemux = this.forceTranscode || (this.tries >= 4 && this.tries % 3 === 1 && S.ffmpeg);
    this.mode = useRemux ? 'remux' : this.useTs ? 'ts' : 'hls';
    this.note(`ao vivo: tentativa ${this.tries + 1} em ${this.mode.toUpperCase()}${this.forceTranscode ? ' (convertendo)' : ''}`);
    this.watch();
    if (this.mode === 'hls' && window.Hls?.isSupported()) {
      const hls = new window.Hls(HLS_CFG); this.hls = hls; this.hlsErrors(hls);
      hls.loadSource(this.urls.hls); hls.attachMedia(v); v.play().catch(() => {});
    } else if (this.mode === 'ts' && window.mpegts?.isSupported()) {
      const p = window.mpegts.createPlayer({ type: 'mpegts', isLive: true, url: this.urls.ts }, TS_CFG);
      this.ts = p; p.attachMediaElement(v); p.on(window.mpegts.Events.ERROR, (t, d) => this.onError(`TS_${d || t}`)); p.load(); Promise.resolve(p.play()).catch(() => {});
    } else if (this.mode === 'remux') {
      call('remux', this.urls.ts, { live: true, transcode: true }).then((r) => { if (this.stopped) return; if (r.error) return this.onError('REMUX'); this.remuxed = true; v.src = r.url; v.play().catch(() => {}); }).catch(() => this.onError('REMUX'));
    } else this.onError('UNSUPPORTED');
  }
  /** Sem imagem em 12 s depois de abrir conta como falha (o player do navegador às vezes fica tentando em silêncio). */
  watch() { clearTimeout(this.watchdog); if (this.kind === 'live') this.watchdog = setTimeout(() => { if (!this.loaded) this.onError('TIMEOUT'); }, 12000); }

  /** Filmes e séries: direto no navegador; formato que ele não toca passa pelo ffmpeg. */
  async openFile() {
    this.teardown(); const ext = (this.item.ext || this.o.ext || 'mp4').toLowerCase(); const v = this.video;
    const known = S.ffmpeg && convert.get(this.kind, this.item.id);
    if (known) { this.note('já se sabe que precisa de conversão: abre direto por ela'); this.forceTranscode = true; this.knownDur = known.dur; if (await this.useRemux(true)) return; this.forceTranscode = false; }
    if (!DIRECT.test(ext) && S.ffmpeg && await this.useRemux()) return;
    this.mode = 'file';
    if (ext === 'm3u8' && window.Hls?.isSupported()) { const hls = new window.Hls(HLS_CFG); this.hls = hls; this.hlsErrors(hls); hls.loadSource(this.urls.url); hls.attachMedia(v); }
    else v.src = this.urls.url;
    v.play().catch(() => {});
  }
  async useRemux(transcode = false) {
    this.triedRemux = true;
    this.note(`ffmpeg: ${transcode || this.forceTranscode ? `convertendo para ${this.quality || 1080}p` : 'trocando o contêiner'}`);
    const base = Math.floor(this.pendingStart > 10 ? this.pendingStart : 0);
    const pre = this.preRemux; this.preRemux = null;
    const usePre = pre && (transcode || this.forceTranscode) && (this.quality || 1080) === 1080 && pre.ss === base;
    if (pre && !usePre) call('remux-cancel', pre.url).catch(() => {});
    const r = usePre ? pre : await call('remux', this.urls.url, { live: false, transcode: transcode || !!this.forceTranscode, height: this.quality || 1080, duration: this.knownDur || 0, audio: this.audio, sub: this.sub }).catch(() => ({ error: 'fail' }));
    if (this.stopped || r.error) return false;
    this.teardown();
    if (r.transcoded && !usePre && this.kind !== 'live' && !convert.get(this.kind, this.item.id)) convert.set(this.kind, this.item.id, r.duration || 0); // da próxima vez já converte direto (e adiantado)
    this.remuxed = true; this.mode = 'remux'; this.remuxUrl = r.url; this.total = r.duration || 0; this.seekFrom = null; this.base = Math.floor(this.pendingStart > 10 ? this.pendingStart : 0); this.pendingStart = 0;
    this.video.src = `${r.url}?ss=${this.base}`; this.video.play().catch(() => {}); this.watchCues();
    return true;
  }

  /* ---------- eventos do vídeo ---------- */
  bind() {
    const v = this.video;
    v.addEventListener('playing', () => { this.ready(); this.checkPicture(4000); });
    v.addEventListener('canplay', () => { if (!v.paused) this.ready(); });
    v.addEventListener('pause', () => { this.paintPlay(); this.wake(); this.audit(this.state()); });
    v.addEventListener('play', () => { this.paintPlay(); this.audit(this.state()); });
    v.addEventListener('waiting', () => {
      this.showLoader(true); this.audit('buffering');
      // convertendo e travando (computador sem folga para 4K em 1080p): baixa para 720p, do mesmo ponto
      if (this.forceTranscode && this.kind !== 'live' && this.quality !== 720 && this.loaded) {
        const now = Date.now(); this.stalls = (this.stalls || []).filter((t) => now - t < 60_000); this.stalls.push(now);
        if (this.stalls.length >= 3) { this.quality = 720; this.stalls = []; toast('Reduzindo a qualidade para não travar...'); this.pendingStart = this.position(); this.useRemux(true); }
      }
      if (this.kind === 'live') this.recover(15000); // travou: reabre depois de 15 s sem voltar
    });
    v.addEventListener('loadedmetadata', () => this.onMeta());
    v.addEventListener('ended', () => {
      this.audit('finished');
      if (this.kind === 'live') return this.recover(1000);
      if (this.maint) return;
      // conversão que parou muito antes do fim (provedor caiu no meio): não é o fim do filme
      if (this.remuxed && this.total > 60 && this.position() < this.total - 30) { this.note(`conversão parou em ${fmtTime(this.position())} de ${fmtTime(this.total)}`); this.fatal('A reprodução parou antes do fim'); return; }
      this.save(true);
      if (this.kind === 'series' && this.index < this.queue.length - 1) this.step(1); else this.stop();
    });
    v.addEventListener('error', () => { if (v.currentSrc && v.getAttribute('src')) this.onError(`MEDIA_${v.error?.code ?? 0}`); }); // erro de um fluxo já fechado não conta
    v.addEventListener('timeupdate', () => this.save());
    v.addEventListener('volumechange', () => this.paintVol());
  }
  ready() {
    if (this.stopped) return;
    if (!this.loaded) this.note(`tocando (${this.mode}) ${this.video.videoWidth}x${this.video.videoHeight}`);
    clearTimeout(this.reconnectTimer); clearTimeout(this.watchdog);
    this.showLoader(false); this.paintPlay(); this.audit(this.state());
    if (this.rate !== 1 && this.kind !== 'live') this.video.playbackRate = this.rate;
    if (!this.loaded) { this.loaded = true; this.root.classList.remove('loading'); this.wake(); }
    if (this.kind === 'live') { this.tries = 0; if (this.mode === 'hls' || this.mode === 'ts') store.set('livemode', this.mode); }
  }
  /**
   * Enquanto o filme já começa a carregar, o ffmpeg lê o cabeçalho e diz o formato do vídeo. Formato que este computador
   * não decodifica (HEVC/H.265 sem suporte da placa, H.264 de 10 bits, MPEG-2/4...) vai direto para a conversão,
   * sem esperar a tela preta.
   */
  inspect() {
    if (!S.ffmpeg || this.kind === 'live' || !this.urls?.url) return;
    const id = this.item.id;
    call('probe', this.urls.url).then((info) => {
      if (this.stopped || this.remuxed || this.forceTranscode || id !== this.item.id || !info?.vcodec) return;
      this.media = info;
      this.note(`formato: ${info.vcodec} ${info.width}x${info.height}${info.tenBit ? ' 10 bits' : ''}`);
      if (!playableHere(info)) this.toTranscode();
    }).catch(() => {});
  }
  /** O navegador abriu só o som (vídeo HEVC/H.265, 10 bits, 4K...): converte pelo ffmpeg a partir do mesmo ponto. */
  checkPicture(delay) {
    clearTimeout(this.picTimer);
    if (this.remuxed || this.forceTranscode) return;
    this.picTimer = setTimeout(() => {
      const v = this.video; if (this.stopped || this.remuxed || !v.currentSrc || v.readyState < 1) return;
      const frames = v.getVideoPlaybackQuality?.().totalVideoFrames ?? 1;
      if (v.videoWidth === 0 || (frames === 0 && v.currentTime > 1)) {
        if (S.ffmpeg) this.toTranscode(); else { this.note('sem imagem e sem conversor (ffmpeg) funcionando'); this.fatal('Este vídeo precisa do conversor de vídeo'); }
      }
    }, delay);
  }
  async toTranscode() {
    this.forceTranscode = true; this.showLoader(true); toast('Ajustando o vídeo para este computador...');
    this.note('sem imagem direta: vai converter pelo ffmpeg');
    this.audit('buffering', 'NO_VIDEO_TRANSCODE'); this.stalls = [];
    if (this.kind === 'live') { this.loaded = false; this.openLive(); return; }
    this.pendingStart = this.position(); this.knownDur = this.duration();
    convert.set(this.kind, this.item.id, this.knownDur);
    // solta a conexão do player antes de o ffmpeg abrir a dele (muitos provedores aceitam 1 conexão por vez; se recusar, o ffmpeg tenta de novo)
    this.teardown(); await new Promise((ok) => setTimeout(ok, 400)); if (this.stopped) return;
    if (!(await this.useRemux(true))) this.fatal('Falha ao reproduzir este vídeo.');
  }
  onMeta() {
    // sem largura de imagem já nos metadados = o navegador não tem como mostrar este vídeo: converte na hora
    if (!this.remuxed && !this.forceTranscode && this.kind !== 'live' && this.video.videoWidth === 0 && S.ffmpeg) { this.toTranscode(); return; }
    this.checkPicture(1500);
    const dur = this.duration();
    // Filme/episódio com menos de 1 minuto é o aviso de manutenção do provedor: repete o aviso e tenta de novo em 15 s
    if (this.kind !== 'live' && dur > 0 && dur < 60 && !this.maint && this.retries < 20) {
      this.maint = true; this.retries++; this.video.loop = true;
      clearTimeout(this.maintTimer);
      this.maintTimer = setTimeout(() => { if (this.stopped) return; this.video.loop = false; this.maint = false; this.load(); }, 15000);
      return;
    }
    if (this.pendingStart > 10 && !this.remuxed && dur > 60) { this.video.currentTime = Math.min(this.pendingStart, dur - 5); }
    this.pendingStart = 0;
  }
  onError(code) {
    if (this.stopped) return;
    this.note(`erro ${code}${this.video.error?.message ? `: ${this.video.error.message}` : ''}`);
    this.audit('error', code);
    if (this.kind === 'live') return this.recover(this.tries === 0 ? 0 : 3000);
    // filmes/séries: formato que o navegador não abriu → tenta pelo ffmpeg; sem jeito, avisa e volta
    if (!this.remuxed && !this.triedRemux && S.ffmpeg && this.urls?.url) { this.showLoader(true); this.useRemux().then((ok) => { if (!ok) this.fatal('Falha ao reproduzir'); }); return; }
    this.fatal(!S.ffmpeg && !DIRECT.test(this.item.ext || 'mp4') ? 'Falha ao reproduzir: este formato precisa do ffmpeg.' : 'Falha ao reproduzir');
  }
  fatal(text) { this.note(`falha: ${text}`); this.errorPopup(text); }
  /** Janela de erro: explica, deixa tentar de novo e copia o diagnóstico completo (usuário e senha mascarados). */
  errorPopup(text) {
    if (this.stopped || this.popupOpen) return;
    this.popupOpen = true; this.showLoader(false); clearTimeout(this.closeTimer); clearTimeout(this.reconnectTimer);
    const pre = h('pre', {}, 'Coletando informações para o diagnóstico...'); const cause = h('p', { style: { color: '#FFB84D', fontWeight: 700 } });
    let report = '';
    const copy = btn('Copiar diagnóstico', null, false, async () => { if (!report) return; await call('copy', report); toast('Diagnóstico copiado. Cole na conversa com o suporte.'); });
    modal((close) => [
      h('h1', {}, text),
      h('p', {}, this.kind === 'live' ? 'Este canal não abriu. Copie o diagnóstico abaixo e envie ao suporte para descobrirmos o motivo.' : 'Este vídeo não abriu. Copie o diagnóstico abaixo e envie ao suporte para descobrirmos o motivo.'),
      cause, pre,
      h('div', { class: 'row' },
        copy,
        btn('Voltar', null, false, () => { close(); this.stop(); }),
        btn('Tentar novamente', null, true, () => { close(); this.retries = 0; this.tries = 0; this.forceTranscode = false; this.note('tentar novamente'); this.load(); })),
    ], () => { this.popupOpen = false; });
    this.diagnostic(text).then((t) => { report = t; pre.textContent = t; const c = /^Provável causa: (.*)$/m.exec(t)?.[1]; cause.textContent = c ? `Provável causa: ${c}` : ''; cause.style.display = c ? '' : 'none'; }).catch(() => { report = pre.textContent = 'Não foi possível coletar o diagnóstico.'; });
  }
  async diagnostic(text) {
    const v = this.video; const it = this.item;
    const url = this.kind === 'live' ? (this.mode === 'ts' || this.mode === 'remux' ? this.urls?.ts : this.urls?.hls) : this.urls?.url;
    const d = await call('diagnose', url || '').catch(() => ({}));
    const can = (c) => v.canPlayType(`video/mp4; codecs="${c}"`) || 'não';
    const q = v.getVideoPlaybackQuality?.() || {};
    const m = d.media || this.media;
    // causa provável em linguagem simples (primeira resposta do servidor e formato)
    const first = d.http?.[0] || ''; const st = /^(\d{3}) /.exec(first)?.[1];
    const last = d.http?.[d.http.length - 1] || ''; const lastSt = /^(\d{3}) /.exec(last)?.[1];
    const code = lastSt || st;
    const cause = /^nenhum/.test(d.ffmpeg || '') && (m?.vcodec ? !playableHere(m) : this.forceTranscode || this.video.videoWidth === 0) ? 'o conversor de vídeo (ffmpeg) não funciona neste computador. Instale pelo terminal: sudo apt install ffmpeg'
      : /^FALHOU/.test(last) ? 'o servidor do vídeo não respondeu (fora do ar ou bloqueando a conexão).'
      : code === '404' || code === '410' ? `o provedor não tem este arquivo (erro ${code}).`
        : code === '401' || code === '403' ? `o provedor recusou o acesso (erro ${code}): confira se a assinatura está ativa e o limite de telas.`
          : code === '429' || code === '503' || code === '509' ? `o provedor está sobrecarregado ou limitou as conexões (erro ${code}).`
            : code && code[0] === '5' ? `erro no servidor do provedor (${code}).`
              : m?.vcodec && !playableHere(m) && !S.ffmpeg ? `formato ${m.vcodec}${m.tenBit ? ' 10 bits' : ''}, que precisa do ffmpeg para converter.`
                : m?.vcodec && !playableHere(m) ? `formato ${m.vcodec}${m.tenBit ? ' 10 bits' : ''} ${m.width}x${m.height}: a conversão não conseguiu acompanhar ou falhou.`
                  : '';
    return [
      `DIAGNÓSTICO DELTA TV · ${new Date().toLocaleString('pt-BR')}`,
      `Erro: ${text}`,
      ...(cause ? [`Provável causa: ${cause}`] : []),
      `App: ${d.app || S.version}`,
      `Placa de vídeo: ${d.gpu || '-'} · ffmpeg: ${d.ffmpeg || '-'} · ${d.provider || ''}`,
      `Conteúdo: ${this.kind} · ${this.kind === 'live' ? it.title : this.kind === 'series' ? it.title : this.o.title} · id ${it.id}${it.ext || this.o.ext ? ` · .${it.ext || this.o.ext}` : ''}`,
      `Endereço: ${d.url || '-'}`,
      `Modo: ${this.mode || '-'}${this.forceTranscode ? ` · convertendo ${this.quality || 1080}p` : ''}${this.kind === 'live' ? ` · tentativas ${this.tries}` : ''}`,
      `Vídeo: erro ${v.error ? `${v.error.code} ${v.error.message || ''}` : 'nenhum'} · estado ${v.readyState}/${v.networkState} · imagem ${v.videoWidth}x${v.videoHeight} · quadros ${q.totalVideoFrames ?? '-'} (perdidos ${q.droppedVideoFrames ?? '-'}) · tempo ${fmtTime(this.position())}${this.duration() ? ` de ${fmtTime(this.duration())}` : ''}`,
      `Formato do arquivo: ${m?.vcodec ? `${m.vcodec} ${m.width}x${m.height}${m.tenBit ? ' 10 bits' : ''}${m.duration ? ` · ${fmtTime(m.duration)}` : ''}` : `não foi possível ler${m?.error ? ` (${m.error})` : ''}`}`,
      `Este computador toca: HEVC ${can('hvc1.1.6.L153.B0')} · HEVC 10 bits ${can('hvc1.2.4.L153.B0')} · AV1 ${can('av01.0.08M.08')} · H.264 ${can('avc1.640033')}`,
      'Resposta do servidor:', ...(d.http?.length ? d.http.map((x) => `  ${x}`) : ['  -']),
      'O que aconteceu:', ...((this.events || []).map((x) => `  ${x}`)),
      'Mensagens do ffmpeg:', ...(d.ffmpegLog ? d.ffmpegLog.split('\n').map((x) => `  ${x}`) : ['  (nenhuma)']),
    ].join('\n');
  }
  /** Reconexão do ao vivo: 2ª falha pede outra origem ao servidor (uma vez); até 10 tentativas, depois "Canal indisponível". */
  recover(delay) {
    clearTimeout(this.reconnectTimer);
    if (this.tries >= 1 && !this.failoverAsked) {
      this.failoverAsked = true;
      call('failover').then(async (ok) => { if (ok && !this.stopped) { const u = await call('urls', 'live', this.item.id).catch(() => null); if (u) this.urls = u; } }).catch(() => {});
    }
    if (this.tries < 10) this.reconnectTimer = setTimeout(() => this.reconnect(), delay);
    else { this.note('10 tentativas sem sucesso'); this.errorPopup('Canal indisponível'); }
  }
  reconnect() { if (this.stopped) return; this.tries++; this.useTs = !this.useTs; this.loaded = false; this.showLoader(true); this.openLive(); }

  /** O painel trocou o DNS: vídeo saudável segue (a próxima reconexão já usa o endereço novo); travado ou com erro reabre na hora. */
  async routeChanged() {
    const u = await call('urls', this.urlKind(), this.item.id, this.item.ext).catch(() => null); if (!u || this.stopped) return;
    this.urls = u;
    const healthy = this.loaded && !this.video.error && this.video.readyState >= 3;
    if (healthy) return;
    this.pendingStart = this.position();
    if (this.kind === 'live') this.openLive(); else this.openFile();
  }

  /* ---------- progresso: só com 60 s ou mais; passou de 95% apaga; guarda depois de 10 s ---------- */
  progressKey() { return this.kind === 'series' ? `ep/${this.item.id}` : `movie/${this.o.id}`; }
  save(force = false) {
    if (this.kind === 'live' || this.maint || !this.loaded) return;
    const now = Date.now(); if (!force && now - (this.savedAt || 0) < 5000) return; this.savedAt = now;
    const dur = this.duration(); const pos = this.position(); if (dur < 60) return;
    const key = this.progressKey(); const it = this.item;
    if (pos > dur * 0.95) {
      call('progress-save', key, null).catch(() => {}); delete userData.map[key];
      // terminou o episódio: "Continuar assistindo" passa para o próximo (antes a série sumia da lista)
      const nx = this.kind === 'series' && this.queue[this.index + 1];
      if (nx && !userData.map[`ep/${nx.id}`]) { const v = { kind: 'ep', id: nx.id, sid: this.o.series.id, sname: this.o.series.name, art: this.o.series.art, ext: nx.ext, season: nx.season, num: nx.num, epName: nx.epName, name: nx.title, pos: 0, dur: 0, at: now }; userData.map[`ep/${nx.id}`] = v; call('progress-save', `ep/${nx.id}`, v).catch(() => {}); }
      return;
    }
    if (pos <= 10) return;
    const value = this.kind === 'series'
      ? { kind: 'ep', id: it.id, sid: this.o.series.id, sname: this.o.series.name, art: this.o.series.art, ext: it.ext, season: it.season, num: it.num, epName: it.epName, name: it.title, pos: Math.floor(pos), dur: Math.floor(dur), at: now }
      : { kind: 'movie', id: this.o.id, name: this.o.name, art: this.o.art, ext: this.o.ext, pos: Math.floor(pos), dur: Math.floor(dur), at: now };
    userData.map[key] = value;
    call('progress-save', key, value).catch(() => {});
  }

  /* ---------- ajuste da imagem (igual ao Android: cada toque muda o modo e o app lembra) ---------- */
  nextFit() { this.fit = (this.fit + 1) % FITS.length; store.set('fit', this.fit); this.paintFit(); toast(FITS[this.fit][2]); }
  paintFit() { this.video.className = FITS[this.fit][1]; this.fitBtn.textContent = `Tela: ${FITS[this.fit][0]}`; }

  /* ---------- áudio, legendas e velocidade ---------- */
  closeMenu() { this.menuEl?.remove(); this.menuEl = null; this.wake(); }
  async menu() {
    if (this.menuEl) return this.closeMenu();
    if (!this.loaded) return;
    const box = h('div', { class: 'menu2' }); this.menuEl = box; this.root.append(box); clearTimeout(this.idleTimer);
    const live = this.kind === 'live'; const id = this.item.id;
    if (!live && S.ffmpeg && this.tracksOf !== id) {
      mount(box, h('div', { class: 'muted' }, 'Lendo os áudios e as legendas...'));
      const t = await call('tracks', this.remuxed ? this.remuxUrl : this.urls?.url || '').catch(() => null);
      if (this.stopped || id !== this.item.id) return;
      if (t?.audio) { this.tracks = t; if (t.audio.length) this.tracksOf = id; }
    }
    if (this.menuEl !== box) return;
    const group = (name, list) => list.length > 0 && [h('div', { class: 'lbl' }, name), list.map(([label, onNow, run]) => h('button', { class: `opt${onNow ? ' on' : ''}`, onClick: () => { this.closeMenu(); toast(label); run(); } }, label))];
    const nameOf = (x, kind) => { const l = LANGS[x.lang] || (x.lang && x.lang !== 'und' ? x.lang.toUpperCase() : ''); return [l, x.title && x.title !== l ? x.title : ''].filter(Boolean).join(' · ') + (x.forced ? ' (forçada)' : '') || `${kind} ${x.n + 1}`; };
    const hls = this.hls; const t = !live && this.tracksOf === id ? this.tracks : { audio: [], subs: [] };
    const audio = hls ? (hls.audioTracks || []).map((x, i) => [x.name || nameOf({ lang: x.lang, n: i }, 'Áudio'), hls.audioTrack === i, () => { hls.audioTrack = i; }])
      : t.audio.map((x) => [nameOf(x, 'Áudio'), this.audio === x.n, () => { if (this.audio !== x.n) { this.audio = x.n; this.reopenTracks(); } }]);
    const subs = hls ? (hls.subtitleTracks || []).map((x, i) => [x.name || nameOf({ lang: x.lang, n: i }, 'Legenda'), hls.subtitleTrack === i, () => { hls.subtitleTrack = i; hls.subtitleDisplay = true; }])
      : t.subs.map((x) => [nameOf(x, 'Legenda'), this.sub === x.n, () => { if (this.sub !== x.n) { this.sub = x.n; this.reopenTracks(); } }]);
    if (subs.length) subs.unshift(['Sem legenda', hls ? hls.subtitleTrack < 0 : this.sub < 0, () => { if (hls) hls.subtitleTrack = -1; else { this.sub = -1; this.clearCues(); this.watchCues(); } }]);
    const speed = live ? [] : [0.75, 1, 1.25, 1.5, 2].map((v) => [v === 1 ? 'Normal' : `${String(v).replace('.', ',')}x`, this.rate === v, () => { this.rate = v; this.video.playbackRate = v; }]);
    const all = [group('ÁUDIO', audio), group('LEGENDAS', subs), group('VELOCIDADE', speed)];
    if (!all.some(Boolean)) { this.closeMenu(); toast('Este canal tem só um áudio e nenhuma legenda'); return; }
    mount(box, all); (box.querySelector('.opt.on') || box.querySelector('.opt'))?.focus();
  }
  /** Outro áudio ou uma legenda: reabre do mesmo ponto pelo conversor, que entrega a faixa escolhida. */
  async reopenTracks() {
    this.showLoader(true); this.loaded = false; this.pendingStart = this.position(); this.knownDur = this.duration() || this.tracks?.duration || 0;
    this.note(`áudio ${this.audio + 1}, legenda ${this.sub < 0 ? 'nenhuma' : this.sub + 1}`); this.teardown();
    if (!(await this.useRemux())) this.fatal('Não foi possível trocar o áudio ou a legenda deste vídeo.');
  }
  clearCues() { clearInterval(this.cueTimer); this.cueTimer = null; const t = this.cueTrack; if (t) { t.mode = 'hidden'; for (const c of [...(t.cues || [])]) t.removeCue(c); t.mode = this.sub >= 0 ? 'showing' : 'disabled'; } }
  /** Acompanha a conversão: acerta o ponto em que ela começou de verdade e recebe a legenda, que chega aos poucos. */
  watchCues() {
    this.clearCues(); if (!this.remuxed || this.kind === 'live') return;
    const sub = this.sub >= 0; const asked = this.base; let start = null; let from = 0; let rest = ''; let busy = false;
    if (sub) { this.cueTrack ||= this.video.addTextTrack('subtitles', 'Legenda', 'pt'); this.cueTrack.mode = 'showing'; }
    const url = this.remuxUrl.replace('/s/', '/v/');
    // o ffmpeg escreve tempos antes do início como "00:-3.-994": cada parte tem o próprio sinal
    const secs = (x) => { const [rest2, ms] = x.split('.'); return rest2.split(':').reduce((t, n) => t * 60 + Number(n), 0) + Number(ms) / 1000; };
    const timer = this.cueTimer = setInterval(() => pull(), 500);
    const pull = async () => {
      if (busy) return; busy = true;
      const r = await fetch(`${url}?ss=${asked}&from=${from}`).then((x) => x.json()).catch(() => null); busy = false;
      if (!r || this.stopped || timer !== this.cueTimer) return;
      if (start === null) { if (r.start === null) return; start = r.start; if (start) this.base = Math.max(0, asked + start);
        // avançou, mas o quadro-chave anterior ao ponto pedido fica antes de onde a pessoa já estava: pula para o próximo
        if (this.seekFrom != null && this.base <= this.seekFrom + 1 && asked + 5 < this.duration() - 10) { this.jump(asked + 5); return; } if (!sub) { clearInterval(timer); return; } }
      from += r.vtt.length; rest += r.vtt; const blocks = rest.split('\n\n'); rest = blocks.pop();
      for (const b of blocks) {
        const m = /^(\S+\.\S+) --> (\S+\.\S+)[^\n]*\n([\s\S]+)/m.exec(b); if (!m) continue;
        const end = secs(m[2]) - start; if (!(end > 0)) continue;
        this.cueTrack.addCue(new VTTCue(Math.max(0, secs(m[1]) - start), end, m[3].replace(/<\/?(?:font|c|v)[^>]*>/gi, '').trim()));
      }
    };
    pull();
  }

  /* ---------- controles ---------- */
  position() { return this.base + (this.video.currentTime || 0); }
  duration() { return this.total || (Number.isFinite(this.video.duration) ? this.base + this.video.duration : 0); }
  state() { const v = this.video; if (v.error) return 'error'; if (v.ended) return 'finished'; if (!this.loaded) return 'opening'; if (v.readyState < 3 && !v.paused) return 'buffering'; return v.paused ? 'paused' : 'playing'; }
  // nunca mostra o carregamento e os controles ao mesmo tempo (como no Android)
  showLoader(on) { this.buffering = on; this.paintLoader(); }
  paintLoader() { const controls = this.loaded && !this.root.classList.contains('idle'); this.loadEl.style.display = this.buffering && !controls ? '' : 'none'; }
  wake() {
    this.root.classList.remove('idle'); this.paintLoader();
    clearTimeout(this.idleTimer); this.idleTimer = setTimeout(() => { if (!this.video.paused && this.loaded && !this.menuEl) { this.root.classList.add('idle'); this.paintLoader(); } }, 3500);
  }
  toggle() { if (!this.loaded) return; const v = this.video; if (v.paused) v.play().catch(() => {}); else v.pause(); }
  volume(d) { const v = this.video; v.muted = false; v.volume = Math.min(1, Math.max(0, v.volume + d)); this.vol.value = v.volume; store.set('volume', v.volume); this.wake(); }
  paintPlay() { mount(this.playBtn, svg(this.video.paused && this.loaded ? 'play' : 'pause')); }
  paintVol() { mount(this.muteBtn, svg(this.video.muted || this.video.volume === 0 ? 'mute' : 'vol')); }
  async fullscreen(on) { const onNow = await call('fullscreen', on).catch(() => false); this.isFull = onNow; mount(this.fullBtn, svg(onNow ? 'exitfull' : 'full')); }
  exitOrStop() { if (this.isFull && !this.wasFull) this.fullscreen(false); else this.stop(); }
  seekTo(e) { const r = this.seek.getBoundingClientRect(); const dur = this.duration(); if (dur) this.setPosition(dur * Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); }
  setPosition(t) {
    if (!this.loaded) return;
    const from = this.position(); this.seekFrom = t > from ? from : null;
    this.jump(t);
  }
  jump(t) {
    t = Math.max(0, Math.min(t, this.duration() - 1));
    if (this.remuxed && this.kind !== 'live') { this.base = Math.floor(t); this.video.src = `${this.remuxUrl}?ss=${this.base}`; this.video.play().catch(() => {}); this.watchCues(); }
    else this.video.currentTime = t;
    this.paint();
  }
  step(d) {
    if (this.kind === 'live') {
      const list = this.o.zap; if (!list) return;
      this.zapIndex = (this.zapIndex + d + list.length) % list.length; const ch = list[this.zapIndex];
      this.o.id = ch.id; this.o.title = ch.title; this.newPlayback(); this.load(); toast(`${this.zapIndex + 1}/${list.length}  ${ch.title}`); return;
    }
    if (!this.queue) return;
    const n = this.index + d; if (n < 0 || n >= this.queue.length) return;
    this.save(true); this.index = n; this.retries = 0; this.video.loop = false;
    this.newPlayback(); toast(this.item.title); this.load();
  }
  newPlayback() { this.audit('stopped', '', true); this.playbackId = null; this.started = performance.now(); this.startupSent = false; this.lastState = ''; this.audit('opening'); }
  key(e) {
    if (document.querySelector('.modal')) return;
    if (this.menuEl) { // menu de áudio/legendas aberto: setas e Enter andam nele
      const list = [...this.menuEl.querySelectorAll('.opt')]; const i = list.indexOf(document.activeElement);
      if (['Escape', 'Backspace', 'a', 'A'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); this.closeMenu(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
      return;
    }
    if (e.target === this.vol && /Arrow/.test(e.key)) return;
    const k = e.key; const live = this.kind === 'live';
    const map = {
      Escape: () => this.exitOrStop(), Backspace: () => this.stop(), BrowserBack: () => this.stop(),
      ' ': () => this.toggle(), Enter: () => this.toggle(), k: () => this.toggle(), MediaPlayPause: () => this.toggle(),
      f: () => this.fullscreen(), F: () => this.fullscreen(), F11: () => this.fullscreen(),
      m: () => { this.video.muted = !this.video.muted; }, M: () => { this.video.muted = !this.video.muted; },
      ArrowRight: () => !live && this.setPosition(this.position() + 10), ArrowLeft: () => !live && this.setPosition(this.position() - 10),
      ArrowUp: () => (live && this.o.zap ? this.step(-1) : this.volume(0.1)), ArrowDown: () => (live && this.o.zap ? this.step(1) : this.volume(-0.1)),
      PageUp: () => this.step(-1), PageDown: () => this.step(1), ChannelUp: () => this.step(-1), ChannelDown: () => this.step(1),
      z: () => this.nextFit(), Z: () => this.nextFit(), a: () => this.menu(), A: () => this.menu(), ContextMenu: () => this.menu(),
      n: () => this.step(1), N: () => this.step(1), p: () => this.step(-1), P: () => this.step(-1), MediaTrackNext: () => this.step(1), MediaTrackPrevious: () => this.step(-1),
    };
    const fn = map[k]; if (!fn) return;
    if (k === 'Enter' && e.target.closest?.('.ctl,.hud') && e.target.tagName === 'BUTTON') return;
    e.preventDefault(); e.stopPropagation(); this.wake(); fn();
  }
  paint() {
    if (this.kind === 'live') { this.time.textContent = ''; return; }
    const v = this.video; const dur = this.duration(); const pos = this.position();
    this.time.textContent = dur ? `${fmtTime(pos)} / ${fmtTime(dur)}` : fmtTime(pos);
    this.seekFill.style.width = dur ? `${Math.min(100, (pos / dur) * 100)}%` : '0';
    if (dur && v.buffered.length) this.seekBuf.style.width = `${Math.min(100, ((this.base + v.buffered.end(v.buffered.length - 1)) / dur) * 100)}%`;
  }

  /* ---------- telemetria (Audit): estado a cada mudança e um sinal por minuto; nunca usuário/senha ---------- */
  audit(state, error = '', force = false) {
    if (!this.playbackId) { this.playbackId = crypto.randomUUID(); this.started = this.started || performance.now(); }
    if (!force && state === this.lastState && !error) return;
    this.lastState = state;
    const body = { state, playback_id: this.playbackId, build: String(S.version || '0').replace(/[^\w.-]/g, '') || '0', kind: this.kind };
    const url = this.kind === 'live' ? this.urls?.base || '' : this.urls?.url || '';
    const m = /^(https?:\/\/)([^/?#]+)/i.exec(url); if (m) { const origin = m[1] + m[2].split('@').pop(); if (origin.length <= 512) body.origin = origin; }
    body.position = Math.max(0, Math.min(2e9, Math.floor(this.video ? this.position() : 0)));
    const d = this.video ? this.duration() : 0; if (d > 0 && this.kind !== 'live') body.duration = Math.floor(d);
    const title = this.kind === 'live' ? this.item.title : this.kind === 'series' ? this.item.title : this.o.title; if (title) body.title = String(title).slice(0, 140);
    if (error) body.error_code = String(error).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'ERROR';
    if (state === 'playing' && !this.startupSent) { this.startupSent = true; const ms = Math.round(performance.now() - this.started); if (ms > 0 && ms < 600000) body.startup_ms = ms; }
    call('report', body).catch(() => {});
  }

  stop() {
    if (this.stopped) return; this.stopped = true;
    if (this.preRemux) { call('remux-cancel', this.preRemux.url).catch(() => {}); this.preRemux = null; }
    this.save(true); clearInterval(this.cueTimer);
    for (const t of [this.beat, this.tick]) clearInterval(t);
    for (const t of [this.idleTimer, this.reconnectTimer, this.maintTimer, this.closeTimer, this.watchdog, this.picTimer]) clearTimeout(t);
    this.audit('stopped', '', true);
    this.teardown();
    document.removeEventListener('keydown', this.keys, true);
    this.root.remove(); $app.inert = false;
    if (this.isFull && !this.wasFull) call('fullscreen', false).catch(() => {});
    call('player-state', false).catch(() => {});
    if (current === this) current = null;
    onReturn?.(); setTimeout(applyTheme, 0);
  }
}

boot();
