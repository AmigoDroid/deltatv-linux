// Motor de sugestões do detalhe (porta do Suggest.kt): TMDB do título + gosto da pessoa + semelhança local.
import * as Intel from './intel.js';
import { SearchIndex } from './searchindex.js';

const SHOWN_WINDOW = 3 * 86_400_000;
const sig = (name) => Intel.norm(Intel.cleanTitle(name)).split(' ').filter((w) => w.length > 3);
const franchise = (name) => { const w = sig(name); return w.length >= 2 ? w[0] + w[1] : (w[0] ?? Intel.canon(name)); };
const strHash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; };

export class Suggester {
  constructor(prov, tmdb, data) { this.prov = prov; this.tmdb = tmdb; this.data = data; }

  shownPenalty(type, id) {
    const old = this.data.shown()[`${type}/${id}`];
    if (!old || Date.now() - old[1] > SHOWN_WINDOW) return 0;
    return Math.min(18, 6 * (old[0] || 1));
  }

  /** ids que a pessoa já tem: favoritos, em andamento e assistidos. */
  owned(type) {
    const ids = new Set();
    for (const k of Object.keys(this.data.favorites())) if (k.startsWith(`${type}/`)) ids.add(k.slice(k.indexOf('/') + 1));
    for (const [k, j] of Object.entries(this.data.progress())) {
      if (type === 'vod' && k.startsWith('movie/')) ids.add(k.slice(k.indexOf('/') + 1));
      if (type === 'series' && j.sid && j.sid !== 'null') ids.add(String(j.sid));
    }
    for (const [k, j] of Object.entries(this.data.taste())) if (k.startsWith(`${type}/`) && j.played) ids.add(k.slice(k.indexOf('/') + 1));
    return ids;
  }

  seeds(type, exceptCanon, limit) {
    const found = [];
    for (const [k, j] of Object.entries(this.data.favorites())) if (k.startsWith(`${type}/`)) found.push([1, j.name || '']);
    for (const [k, j] of Object.entries(this.data.progress())) {
      if (type === 'vod' && k.startsWith('movie/')) found.push([j.at || 0, j.name || '']);
      if (type === 'series' && j.sname && j.sname !== 'null') found.push([j.at || 0, j.sname]);
    }
    for (const [k, j] of Object.entries(this.data.taste())) if (k.startsWith(`${type}/`) && (j.played || (j.n || 0) >= 2)) found.push([j.at || 0, j.name || '']);
    const seen = new Set();
    return found.sort((a, b) => b[0] - a[0]).map((x) => x[1])
      .filter((n) => n && Intel.canon(Intel.cleanTitle(n)) !== exceptCanon && !seen.has(Intel.canon(Intel.cleanTitle(n))) && seen.add(Intel.canon(Intel.cleanTitle(n))))
      .slice(0, limit);
  }

  async build(type, item, year, stop = () => false) {
    const prov = this.prov; const idOf = (o) => Intel.itemId(type, o);
    const me = idOf(item); const myName = item.name || '';
    const myCanon = Intel.canon(Intel.cleanTitle(myName)); const myWords = new Set(sig(myName));
    const have = this.owned(type); const cands = new Map();
    const accept = (e) => {
      const canon = Intel.canon(Intel.cleanTitle(e.name || ''));
      if (!canon || canon === myCanon || idOf(e) === me || have.has(idOf(e))) return null;
      if (!Intel.itemArt(type, e) || Intel.isAdultName(` ${Intel.norm(e.name)} `)) return null;
      return canon;
    };
    const add = (e, points) => { const canon = accept(e); if (!canon) return; const c = cands.get(canon); if (!c) cands.set(canon, { item: e, score: points }); else c.score += points; };

    let usedTmdb = false;
    const svc = this.tmdb;
    if (svc && svc.available) {
      const weight = new Map(); const wanted = [];
      const feed = (recs, base, step, max) => recs.slice(0, max).forEach((r, i) => {
        const c = Intel.canon(r.title) || Intel.canon(r.original); if (!c) return;
        if (!weight.has(c)) wanted.push(r);
        weight.set(c, (weight.get(c) || 0) + Math.max(5, base - i * step));
      });
      const mine = await svc.recommend(myName, type);
      if (mine.length) usedTmdb = true;
      feed(mine, 60, 2, 25);
      for (const seed of this.seeds(type, myCanon, 2)) { if (stop()) break; feed(await svc.recommend(seed, type), 24, 1.5, 12); }
      svc.save();
      if (wanted.length && !stop()) {
        for (const [i, e] of await new SearchIndex(prov).matchIndexed(type, wanted, stop)) {
          const c = Intel.canon(wanted[i].title) || Intel.canon(wanted[i].original);
          add(e, weight.get(c) ?? 5);
        }
      }
    }

    if (cands.size < 16 && !stop()) {
      const gid = item.category_id || '';
      let pool = [];
      try {
        if (gid) pool = await prov.category(type, gid, 400, stop);
        else if (myWords.size) pool = await new SearchIndex(prov).search(type, [...myWords][0], 60, stop);
      } catch { pool = []; }
      for (const e of pool) {
        const w = new Set(sig(e.name || '')); const y = parseInt(Intel.yearOf(e.name || ''), 10);
        let s = 4 + [...w].filter((x) => myWords.has(x)).length * 10;
        if (!Number.isNaN(y) && year) s += Math.max(0, 5 - Math.floor(Math.abs(y - year) / 2));
        add(e, s);
      }
    }

    const ranked = [...cands.values()].map((c) => {
      let s = c.score; const y = parseInt(Intel.yearOf(c.item.name || ''), 10);
      if (!Number.isNaN(y) && year) s += Math.max(0, 4 - Math.abs(y - year) / 3);
      const rating = parseFloat(c.item.rating); if (rating >= 1 && rating <= 10) s += rating / 2.5;
      s -= this.shownPenalty(type, idOf(c.item));
      return [s, c.item];
    }).sort((a, b) => b[0] - a[0] || strHash(idOf(a[1]) + me) - strHash(idOf(b[1]) + me));

    const per = new Map(); const out = [];
    for (const [, e] of ranked) {
      const f = franchise(e.name || ''); const n = per.get(f) || 0;
      if (n >= 2) continue; per.set(f, n + 1); out.push(e); if (out.length >= 10) break;
    }
    return { items: out, usedTmdb };
  }
}
