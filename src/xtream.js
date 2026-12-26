// Cliente do painel Xtream do provedor (porta do Xtream.kt). Mensagens de erro nunca incluem a URL (tem usuário e senha).
import { ApiError } from './license.js';
import { itemId, itemArt } from './intel.js';

const WANTED = ['name', 'stream_id', 'series_id', 'stream_icon', 'cover', 'container_extension', 'category_id', 'rating', 'added', 'year', 'releaseDate', 'epg_channel_id'];
const hashCode = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return String(h); };

export class Provider {
  constructor(config, stableId) {
    this.config = config;
    this.base = String(config.baseUrl).replace(/\/+$/, '');
    this.user = config.username; this.pass = config.password;
    this.agent = config.userAgent || '';
    this.ua = this.agent || 'Mozilla/5.0';
    this.id = stableId || hashCode(`${config.baseUrl}|${config.username}`);
    this.cache = new Map();
  }
  url(path) { return this.base + path; }
  account() { return `${encodeURIComponent(this.user)}/${encodeURIComponent(this.pass)}`; }
  live(id) { return `${this.base}/live/${this.account()}/${id}`; }
  api(action) { return `${this.base}/player_api.php?username=${encodeURIComponent(this.user)}&password=${encodeURIComponent(this.pass)}${action ? `&action=${action}` : ''}`; }

  async fetchJson(action, timeout = 40000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(this.api(action), { headers: { 'User-Agent': this.ua }, signal: ctl.signal });
      if (!res.ok) throw new Error('http');
      return await res.json();
    } catch { throw new ApiError('Não foi possível carregar o conteúdo do provedor.'); } finally { clearTimeout(t); }
  }

  async cached(key, load, ttl = 10 * 60_000) {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < ttl) return hit.value;
    const value = await load();
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  info(action) { return this.fetchJson(action); }
  categories(type) { return this.cached(`cat:${type}`, async () => { const a = await this.fetchJson(`get_${type}_categories`); return Array.isArray(a) ? a : []; }); }
  actionOf(type) { return type === 'series' ? 'get_series' : type === 'live' ? 'get_live_streams' : 'get_vod_streams'; }
  slim(o) { const r = {}; for (const k of WANTED) if (o[k] != null && typeof o[k] !== 'object') r[k] = String(o[k]); return r; }

  /** Lê a lista (já reduzida aos campos usados) e filtra durante a leitura; `stop` interrompe. */
  async items(action, limit, timeout = 40000, stop = () => false, accept = () => true) {
    const raw = await this.cached(`raw:${action}`, async () => { const a = await this.fetchJson(action, timeout); return Array.isArray(a) ? a : []; }, 5 * 60_000);
    const found = [];
    for (const o of raw) {
      if (found.length >= limit || stop()) break;
      if (!o || typeof o !== 'object') continue;
      const item = this.slim(o);
      if (accept(item)) found.push(item);
    }
    return found;
  }

  category(type, gid, limit = 15000, stop = () => false) {
    return this.items(`${this.actionOf(type)}&category_id=${encodeURIComponent(gid)}`, limit, 40000, stop);
  }

  /** Todos os itens de um tipo (busca). */
  all(type) { return this.items(this.actionOf(type), Infinity, 90000); }

  async seriesInfo(id) {
    const j = await this.fetchJson(`get_series_info&series_id=${encodeURIComponent(id)}`);
    const eps = j.episodes && !Array.isArray(j.episodes) ? j.episodes : {};
    const seasons = {};
    for (const [k, list] of Object.entries(eps)) seasons[k] = (Array.isArray(list) ? list : []).map((e) => ({ id: String(e.id), num: Number(e.episode_num) || 0, title: e.title || '', ext: e.container_extension || 'mp4', plot: e.info?.plot || '', duration: e.info?.duration && e.info.duration !== 'null' ? String(e.info.duration) : '' }));
    if (Array.isArray(j.episodes)) j.episodes.forEach((list, i) => { if (Array.isArray(list)) seasons[String(i + 1)] = list.map((e) => ({ id: String(e.id), num: Number(e.episode_num) || 0, title: e.title || '', ext: e.container_extension || 'mp4', plot: '', duration: '' })); });
    return { info: j.info || {}, seasons };
  }
  async vodInfo(id) { const j = await this.fetchJson(`get_vod_info&vod_id=${encodeURIComponent(id)}`); return { info: j.info || {}, data: j.movie_data || {} }; }

  urls(kind, id, ext) {
    if (kind === 'live') { const b = this.live(id); return { hls: `${b}.m3u8`, ts: `${b}.ts`, base: b }; }
    const e = ext || 'mp4';
    return { url: kind === 'series' ? `${this.base}/series/${this.account()}/${id}.${e}` : `${this.base}/movie/${this.account()}/${id}.${e}` };
  }

  clear() { this.cache.clear(); }
}
export { itemId, itemArt };
