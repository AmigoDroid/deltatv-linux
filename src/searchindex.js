// Índice de busca no aparelho: cada catálogo é lido uma vez (vale 6 h) e pesquisado em memória.
import * as Intel from './intel.js';

export class SearchIndex {
  constructor(provider) { this.provider = provider; }

  async ready(type) {
    const p = this.provider;
    return p.cached(`index:${type}`, async () => {
      const all = await p.all(type);
      return all.map((o) => ({ plain: Intel.norm(o.name || '').replaceAll(' ', ' '), o }));
    }, 6 * 3_600_000);
  }

  async search(type, term, limit, stop = () => false) {
    const idx = await this.ready(type); const found = [];
    for (const e of idx) {
      if (found.length >= limit || stop()) break;
      if (e.plain.includes(term)) found.push(e.o);
    }
    return found;
  }

  /** Procura no catálogo os títulos pedidos (nome canônico + ano); devolve [posição pedida, item]. */
  async matchIndexed(type, wanted, stop = () => false) {
    const idx = await this.ready(type);
    if (!wanted.length) return [];
    const map = new Map();
    wanted.forEach((r, i) => { for (const n of [r.title, r.original]) { const c = Intel.canon(n || ''); if (c.length > 2 && !map.has(c)) map.set(c, i); } });
    const hit = new Array(wanted.length).fill(null);
    for (const { o } of idx) {
      if (stop()) break;
      const c = Intel.canon(Intel.cleanTitle(o.name || '')); const i = map.get(c);
      if (i === undefined || hit[i] || !Intel.itemArt(type, o)) continue;
      const y = parseInt(Intel.yearOf(o.name), 10); const w = parseInt(wanted[i].year, 10);
      if (!Number.isNaN(y) && !Number.isNaN(w) && Math.abs(y - w) > 1) continue;
      hit[i] = o;
    }
    return hit.map((e, i) => (e ? [i, e] : null)).filter(Boolean);
  }
}
