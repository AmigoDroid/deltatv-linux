// Tema da revenda ("Personalizar Sistema"): cores, cursor, fundo com efeitos, logo e nome. Mesmas contas do app Android.
// Sem tema (versão "0"), nada é trocado: vale o style.css como está.
const { call } = window.delta;
const root = document.documentElement;
let T = { version: '0', json: null, logo: '', lw: 0, lh: 0, bg: '' };

/* ---------- cores ---------- */
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const hexOf = (a) => `#${a.map((v) => Math.max(0, Math.min(255, Math.floor(v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return hexOf(x.map((v, i) => v * (1 - t) + y[i] * t)); };
const color = (c, k) => (/^#[0-9a-f]{6}$/i.test(c?.[k] || '') ? c[k] : null);
/** Só entra o que a revenda mudou: cor não escolhida continua exatamente a original. */
function vars(c) {
  const a = color(c, 'accent'); const b = color(c, 'background'); const p = color(c, 'panel'); const k = color(c, 'card'); const t = color(c, 'text'); const cur = color(c, 'cursor') || a;
  const W = '#ffffff'; const A = a || '#6B47E6'; const B = b || '#090B14'; const P = p || '#101321'; const K = k || '#141830'; const X = t || W; const v = {};
  if (a) Object.assign(v, { accent: A, accent2: mix(A, W, 0.12), light: mix(A, W, 0.52), brand: mix(A, W, 0.25) });
  if (a || b) v.soft = mix(A, B, 0.5);
  if (b) v.bg = B;
  if (p || t) Object.assign(v, { panel: P, line: mix(P, X, 0.09), hover: mix(P, X, 0.06), thumb: mix(P, X, 0.18), cbox: P, cside: mix(P, B, 0.5), cline: mix(P, X, 0.22), dlg: mix(P, X, 0.06), toastbg: mix(P, X, 0.12) });
  if (k || t) Object.assign(v, { card: K, field: mix(K, X, 0.09), cardh: mix(K, X, 0.06), input: mix(K, X, 0.05) });
  if (t) Object.assign(v, { text: X, dim: mix(X, B, 0.2), mute: mix(X, B, 0.45), hint: mix(X, B, 0.45), cdim: mix(X, B, 0.3), ctext: mix(X, B, 0.12) });
  if (cur) Object.assign(v, { cur, 'cur-head': mix(cur, W, 0.85), 'cur-tail': mix(cur, W, 0.35) });
  return v;
}
let applied = [];
function backdrop() {
  if (!T.bg) return '';
  const g = T.json.effects?.gradient; const s = 'color-mix(in srgb,var(--bg) 90%,transparent)';
  const over = { bottom: `linear-gradient(180deg,transparent 25%,${s}),`, left: `linear-gradient(90deg,${s},transparent 80%),`, vignette: `radial-gradient(circle,transparent 45%,${s}),` }[g] || '';
  return `${over}url("${T.bg}") center/cover no-repeat`;
}

/* ---------- imagens ---------- */
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('imagem do tema inválida')); i.src = src; });
function canvas(i, side) {
  const k = Math.min(1, side / Math.max(i.width, i.height)); const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c;
}
/** Média móvel de cada linha, gravada deitada; três idas e voltas = desfoque suave. */
function average(s, d, w, h, r) {
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let ch = 0; ch < 3; ch++) {
    let sum = 0; const row = y * w;
    for (let i = -r; i <= r; i++) sum += s[(row + Math.min(w - 1, Math.max(0, i))) * 4 + ch];
    for (let x = 0; x < w; x++) {
      const o = (x * h + y) * 4; d[o + ch] = sum / n; d[o + 3] = 255;
      sum += s[(row + Math.min(w - 1, x + r + 1)) * 4 + ch] - s[(row + Math.max(0, x - r)) * 4 + ch];
    }
  }
}
const lim = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const num = (v, def, max) => { const n = Number(v); return v == null || !Number.isFinite(n) ? def : Math.max(0, Math.min(max, n)); };
/** Desfoque, saturação, filtro e escurecimento, UMA vez: depois a tela só mostra uma imagem pronta. */
function effects(img, json) {
  const fx = json.effects || {}; const c = json.colors || {}; const cv = canvas(img, 1280); const g = cv.getContext('2d'); const w = cv.width; const h = cv.height;
  const px = g.getImageData(0, 0, w, h); const d = px.data; const r = Math.round(num(fx.blur, 0, 100) * 0.4 * Math.max(w, h) / 1280);
  if (r >= 1) { const b = new Uint8ClampedArray(d.length); for (let z = 0; z < 3; z++) { average(d, b, w, h, r); average(b, d, h, w, r); } }
  const f = fx.filter; const s = f === 'pb' || f === 'cor' ? 0 : num(fx.saturation, 100, 200) / 100;
  const tint = f === 'cor' ? rgb(color(c, 'accent') || '#6B47E6') : null; const dim = num(fx.dim, 45, 90) / 100; const bg = rgb(color(c, 'background') || '#090B14');
  for (let z = 0; z < d.length; z += 4) {
    let R = d[z]; let G = d[z + 1]; let B = d[z + 2]; const l = R * 0.213 + G * 0.715 + B * 0.072;
    if (s !== 1) { R = lim(l + (R - l) * s); G = lim(l + (G - l) * s); B = lim(l + (B - l) * s); }
    if (f === 'sepia') { const x = R; const y = G; const v = B; R = lim(x * 0.393 + y * 0.769 + v * 0.189); G = lim(x * 0.349 + y * 0.686 + v * 0.168); B = lim(x * 0.272 + y * 0.534 + v * 0.131); }
    if (tint) { R *= tint[0] / 255; G *= tint[1] / 255; B *= tint[2] / 255; }
    d[z] = R + (bg[0] - R) * dim; d[z + 1] = G + (bg[1] - G) * dim; d[z + 2] = B + (bg[2] - B) * dim;
  }
  g.putImageData(px, 0, 0); return cv.toDataURL('image/jpeg', 0.92);
}
async function build(raw) {
  const o = { version: raw.version, json: raw.json, logo: '', lw: 0, lh: 0, bg: '' };
  if (!raw.json) return o;
  if (raw.logo) { const c = canvas(await picture(raw.logo), 640); o.logo = c.toDataURL('image/png'); o.lw = c.width; o.lh = c.height; }
  if (raw.background) o.bg = effects(await picture(raw.background), raw.json);
  return o;
}

/* ---------- aplicar ---------- */
function use(o) {
  T = o;
  for (const k of applied) root.style.removeProperty(`--${k}`);
  const v = T.json ? vars(T.json.colors) : {}; applied = Object.keys(v);
  for (const [k, x] of Object.entries(v)) root.style.setProperty(`--${k}`, x);
  root.classList.toggle('themed', !!T.json); root.classList.toggle('themed-bg', !!T.bg); root.classList.toggle('rebranded', theme.rebranded);
  document.getElementById('back').style.background = backdrop();
  document.title = theme.name;
  call('theme-window', { name: theme.name, icon: T.logo && !theme.wide ? T.logo : '', bg: v.bg || '' }).catch(() => {});
}

let waiting = null; let busy = null;
export const theme = {
  get version() { return T.version; },
  get name() { return String(T.json?.appName || '').trim() || 'Delta TV'; },
  get rebranded() { return !!(T.logo || String(T.json?.appName || '').trim()); },
  /** Logo larga (com o nome escrito): vai sozinha. Quadrada (símbolo): o nome vai junto. */
  get wide() { return !!(T.logo && T.lw > T.lh * 1.6); },
  get hasLogo() { return !!T.logo; },
  logo(cls = '') { const i = document.createElement('img'); i.className = `tl ${theme.wide ? 'w' : ''} ${cls}`; i.src = T.logo; i.alt = theme.name; return i; },
  /** Tema guardado: o app já abre com ele, sem internet. */
  async init() { try { const t = await call('theme-load'); if (t) use({ ...T, ...t }); } catch { /* fica o padrão */ } },
  reset() { waiting = null; use({ version: '0', json: null, logo: '', lw: 0, lh: 0, bg: '' }); },
  /** Busca se a versão for outra (null = pergunta ao servidor). Devolve true se há tema novo esperando. O tema nunca impede o app de abrir. */
  check(version) {
    if (version === undefined || version === '' || (version !== null && version === (waiting || T).version)) return Promise.resolve(!!waiting);
    busy ||= (async () => {
      try { const raw = await call('theme-fetch', (waiting || T).version); if (raw) { const o = await build(raw); await call('theme-save', o); waiting = o; } }
      catch (e) { console.warn('[tema]', e?.message); } finally { busy = null; }
      return !!waiting;
    })();
    return busy;
  },
  /** Troca para o tema que está esperando. A tela precisa ser refeita se devolver true. */
  apply() { if (!waiting) return false; const o = waiting; waiting = null; use(o); return true; },
};
