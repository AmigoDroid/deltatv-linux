// Imagens e sinopses do TMDB, sempre pelo backend do Delta (GET /client/tmdb): o app nunca guarda a chave.
import { ApiError } from './license.js';
import * as Intel from './intel.js';

export const tmdbImage = (size, path) => (String(path || '').startsWith('/') ? `https://image.tmdb.org/t/p/${size}${path}` : '');

export class Tmdb {
  constructor(store, license) {
    this.store = store; this.license = license;
    this.deadUntil = store.get('tmdb_dead', 0);
    this.cache = store.get('tmdb_cache', {});
    this.dirty = false;
  }
  get enabled() { return this.store.get('tmdb_on', true); }
  get available() { return this.enabled && Date.now() > this.deadUntil; }
  kill() { this.deadUntil = Date.now() + 3_600_000; this.store.set('tmdb_dead', this.deadUntil); }

  async get(path, query) {
    if (!this.available) return null;
    try { return await this.license.client(`/tmdb?path=${encodeURIComponent(path)}&query=${encodeURIComponent(query)}`); }
    catch (e) { if (e instanceof ApiError && [400, 401, 403].includes(e.status) || (e.status >= 500 && e.status <= 599)) this.kill(); return null; }
  }

  key(kind, title) { return `${kind}|${Intel.canon(title)}|${Intel.yearOf(title)}`; }

  score(query, year, e, tv) {
    const q = Intel.canon(query); if (!q) return 0;
    const first = Intel.canon(e[tv ? 'name' : 'title'] ?? ''); const second = Intel.canon(e[tv ? 'original_name' : 'original_title'] ?? '');
    const release = e[tv ? 'first_air_date' : 'release_date'] ?? '';
    let score = 0;
    if (first === q || second === q) score = 100;
    else if (q.length > 5 && (first.startsWith(q) || second.startsWith(q))) score = 77;
    else if (first.length > 5 && q.startsWith(first)) score = 76;
    else if (second.length > 5 && q.startsWith(second)) score = 76;
    if (score > 0 && year) {
      const fy = Intel.yearOf(release);
      if (fy) { if (fy === year) score += 12; else if (Math.abs(parseInt(year, 10) - parseInt(fy, 10)) > 1) score -= 40; }
    }
    return score;
  }

  /** Procura um filme/série e devolve { backdrop, poster, overview } (null = sem confiança ou serviço indisponível). */
  async find(rawTitle, kind) {
    const title = Intel.cleanTitle(rawTitle);
    if (!this.enabled || !title) return null;
    const k = this.key(kind, rawTitle);
    const hit = this.cache[k];
    if (hit) return hit.n === 1 ? null : { backdrop: hit.b, poster: hit.p, overview: hit.o };
    const tv = kind === 'series';
    const data = await this.get(`search/${tv ? 'tv' : 'movie'}`, `&language=pt-BR&include_adult=false&page=1&query=${encodeURIComponent(title)}`);
    const results = data?.results; if (!Array.isArray(results)) return null;
    const year = Intel.yearOf(rawTitle);
    let best = 0; let match = null;
    for (const e of results) { const sc = this.score(title, year, e, tv); if (sc > best) { best = sc; match = e; } }
    let entry;
    if (!match || best < 75) entry = { n: 1 };
    else {
      const b = String(match.backdrop_path || '').startsWith('/') ? match.backdrop_path : '';
      const p = String(match.poster_path || '').startsWith('/') ? match.poster_path : '';
      entry = !b && !p ? { n: 1 } : { b, p, o: match.overview || '' };
    }
    this.cache[k] = entry; this.dirty = true;
    return entry.n === 1 ? null : { backdrop: entry.b, poster: entry.p, overview: entry.o };
  }

  noRecs(k) { this.cache[k] = { at: Date.now(), n: 1 }; this.dirty = true; this.save(); return []; }

  /** Recomendações do TMDB para um título: [{title, original, year}] (vazio = indisponível ou não achado). */
  async recommend(rawTitle, kind) {
    const title = Intel.cleanTitle(rawTitle);
    if (!this.enabled || !title) return [];
    const tv = kind === 'series'; const k = `rec|${this.key(kind, rawTitle)}`;
    const saved = this.cache[k];
    if (saved) {
      const ttl = saved.n === 1 ? 6 * 3_600_000 : 3 * 86_400_000;
      if (Date.now() - (saved.at || 0) < ttl) return (saved.l || []).map(([t, o, y]) => ({ title: t, original: o, year: y }));
    }
    const data = await this.get(`search/${tv ? 'tv' : 'movie'}`, `&language=pt-BR&include_adult=false&page=1&query=${encodeURIComponent(title)}`);
    const results = data?.results; if (!Array.isArray(results)) return [];
    const year = Intel.yearOf(rawTitle);
    let best = 0; let id = 0;
    for (const e of results) { const sc = this.score(title, year, e, tv); if (sc > best) { best = sc; id = e.id || 0; } }
    if (best < 75 || !id) return this.noRecs(k);
    const out = []; const seen = new Set();
    for (const of of ['recommendations', 'similar']) {
      const page = await this.get(`${tv ? 'tv' : 'movie'}/${id}/${of}`, '&language=pt-BR&page=1');
      for (const e of page?.results || []) {
        if (e.adult || seen.has(e.id) || e.id === id) continue; seen.add(e.id);
        const name = e[tv ? 'name' : 'title']; if (!name) continue;
        out.push({ title: name, original: e[tv ? 'original_name' : 'original_title'] || '', year: Intel.yearOf(e[tv ? 'first_air_date' : 'release_date'] || '') });
      }
      if (out.length >= 20) break;
    }
    if (!out.length) return this.noRecs(k);
    this.cache[k] = { at: Date.now(), l: out.map((r) => [r.title, r.original, r.year]) }; this.dirty = true; this.save();
    return out;
  }

  /** Logos dos apps de streaming: nome normalizado -> caminho. Guardado por 3 dias. */
  async providers() {
    const saved = this.cache.providers;
    if (saved && Date.now() - saved.at < 3 * 86_400_000) return saved.map || {};
    const out = {};
    for (const tk of ['tv', 'movie']) {
      const data = await this.get(`watch/providers/${tk}`, '&language=pt-BR&watch_region=BR');
      if (!data || !Array.isArray(data.results)) return out;
      for (const p of data.results) {
        const name = Intel.norm(p.provider_name || ''); const logo = p.logo_path || '';
        if (name && logo.startsWith('/') && !(name in out)) out[name] = logo;
      }
    }
    if (Object.keys(out).length) { this.cache.providers = { at: Date.now(), map: out }; this.dirty = true; }
    return out;
  }

  save() {
    if (!this.dirty) return;
    if (Object.keys(this.cache).length > 600) this.cache = {};
    this.store.set('tmdb_cache', this.cache); this.dirty = false;
  }
  clear() { this.cache = {}; this.store.remove('tmdb_cache'); this.dirty = false; }
}
