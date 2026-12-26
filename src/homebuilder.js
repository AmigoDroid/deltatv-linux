// Monta a tela inicial do servidor em uso (porta do HomeBuilder.kt). Cada etapa publica um plano completo;
// a tela só troca o que mudou. Categorias adultas nunca entram na Home.
import * as Intel from './intel.js';
import { tmdbImage } from './tmdb.js';

const isBad = (name) => name.includes('###') || name.includes('===') || name.includes('***');
const entry = (type, item, gname, gid) => ({ t: type, id: Intel.itemId(type, item), name: item.name || '', art: Intel.itemArt(type, item), ext: item.container_extension || '', gname, gid });
const usable = (e) => e.id && String(e.name).trim() && !isBad(e.name);
const HOT = ['lancamentos', 'emalta', 'oscar'];

export class HomeBuilder {
  constructor({ provider, tmdb, store, stop, publish }) {
    this.provider = provider; this.tmdb = tmdb; this.store = store; this.stop = stop; this.publish = publish;
    this.artKey = `home_art:${provider.id}`;
    this.art = { ...store.get(this.artKey, {}) };
    this.shelves = new Map(); this.hero = [];
    const now = new Date(); this.year = now.getFullYear();
    // sorteio estável por 6 horas: a Home não muda a cada abertura
    let seed = (((this.year * 12 + now.getMonth()) * 31 + now.getDate()) * 4 + Math.floor(now.getHours() / 6)) >>> 0;
    this.rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    this.rndInt = (n) => Math.floor(this.rnd() * n);
  }

  emit() {
    if (this.stop()) return;
    const list = [...this.shelves.values()].sort((a, b) => a.ord - b.ord).map((s) => ({
      ...s, entries: s.entries.map((e) => (e.t === 'cat' ? { ...e, art: this.art[e.key] || '', logo: this.art[`l|${e.ckey}`] || '' } : e)),
    }));
    this.publish({ hero: this.hero, shelves: list });
  }
  shelf(key, ord, style, title, entries) { this.shelves.set(key, { key, ord, style, title, entries }); }

  async run() {
    const p = this.provider; const year = this.year;
    const [vod, series] = await Promise.allSettled([p.categories('vod'), p.categories('series')]);
    if (vod.status === 'rejected' && series.status === 'rejected') throw vod.reason;
    const folders = [];
    for (const [kind, res] of [['vod', vod], ['series', series]]) {
      for (const c of res.status === 'fulfilled' ? res.value : []) {
        const raw = String(c.category_name ?? ''); const cls = Intel.classify(raw, year);
        if (cls.type !== 'adult') folders.push({ kind, gid: String(c.category_id), raw, cls, kids: Intel.kidsTier(raw) });
      }
    }
    const brandMap = new Map(); const genreMap = new Map(); const others = [];
    for (const f of folders) {
      if (f.cls.type === 'brand') { const k = `${f.cls.key}|${f.kind}`; if (!brandMap.has(k)) brandMap.set(k, f); }
      else if (f.cls.type === 'genre') { const k = `${f.cls.key}|${f.kind}`; if (!genreMap.has(k)) genreMap.set(k, f); }
      else others.push(f);
    }
    const brandTiles = this.tiles([...brandMap.values()], 16);
    const genreTiles = this.tiles([...genreMap.values()], 20);
    const otherTiles = this.otherTiles(others);
    this.shelves.clear();
    if (brandTiles.length) this.shelf('brands', 60, 'tile', 'Streamings e estúdios', brandTiles);
    if (genreTiles.length) this.shelf('genres', 80, 'tile', 'Explore por categoria', genreTiles);
    if (otherTiles.length) this.shelf('others', 200, 'tile', 'Mais categorias', otherTiles);
    this.emit(); if (this.stop()) return;

    const hasKids = folders.some((f) => f.kids > 0);
    const cands = []; const seen = new Set();
    const push = (t) => { if (!seen.has(t.key)) { seen.add(t.key); cands.push(t); } };
    genreTiles.filter((t) => t.ckey === 'lancamentos').forEach(push);
    genreTiles.filter((t) => t.ckey === 'emalta').forEach(push);
    brandTiles.forEach(push); genreTiles.forEach(push);
    const posters = []; let attempts = 0;
    for (const t of cands) {
      if (posters.length >= 5 || attempts >= 10 || this.stop()) break;
      if (hasKids && t.ckey === 'kids') continue;
      attempts++;
      const items = await p.category(t.kind, t.gid, 16, this.stop).catch(() => []);
      const entries = items.map((it) => entry(t.kind, it, t.name, t.gid)).filter(usable);
      if (entries.length < 5) continue;
      if (!this.art[t.key]) { const f = entries.find((e) => e.art); if (f) this.art[t.key] = f.art; }
      const key = `p|${t.kind}|${t.gid}`; const word = t.kind === 'series' ? 'Séries' : 'Filmes';
      this.shelf(key, posters.length === 0 ? 70 : 90 + posters.length, 'poster', `${t.name} · ${word}`, [...entries, { t: 'more', kind: t.kind, gid: t.gid, name: t.name }]);
      posters.push(this.shelves.get(key)); this.emit();
    }

    const reco = await this.recoShelf(folders);
    if (reco) { this.shelves.set('reco', reco); this.emit(); }
    const kids = await this.kidsShelf(folders);
    if (kids) { this.shelves.set('kids', kids); this.emit(); }

    const sources = []; if (reco) sources.push(reco); sources.push(...posters);
    const picked = []; const heroSeen = new Set();
    for (let pass = 0; pass <= 3; pass++) for (const sh of sources) {
      if (picked.length >= 5 || pass >= sh.entries.length) continue;
      const e = sh.entries[pass];
      if (!['vod', 'series'].includes(e.t)) continue;
      const clean = Intel.cleanTitle(e.name); const canon = Intel.canon(clean);
      if (!clean || !canon || !e.art || heroSeen.has(canon)) continue; heroSeen.add(canon);
      picked.push({ ...e, cover: e.art, title: clean, kicker: `${e.t === 'series' ? 'SÉRIE' : 'FILME'} · ${Intel.folderName(e.gname).toUpperCase()}`, sub: '' });
    }
    this.hero = picked; this.emit();
    await this.enrichHero();
    await this.tileArt([...brandTiles, ...genreTiles, ...otherTiles]);
    await this.live().catch(() => {});
    this.tmdb.save(); this.saveArt(); this.emit();
  }

  tileEntry(f, name, color, ckey) {
    return { t: 'cat', kind: f.kind, gid: f.gid, name, raw: f.raw, badge: f.kind === 'series' ? 'SÉRIES' : 'FILMES', accent: color, ckey, key: `t|${f.kind}|${ckey}` };
  }
  tiles(folders, limit) {
    return [...folders].sort((a, b) => (a.cls.ord * 10 + (a.kind === 'series' ? 1 : 0)) - (b.cls.ord * 10 + (b.kind === 'series' ? 1 : 0)))
      .slice(0, limit).map((f) => this.tileEntry(f, f.cls.label, f.cls.color, f.cls.key));
  }
  otherTiles(others) {
    const palette = [0xFF4B3A9E, 0xFF1F5F8B, 0xFF8B2F6E, 0xFF1E6B5C, 0xFF9B4A1E, 0xFF3A3F9E, 0xFF7A2A3A, 0xFF2A6F9B].map((x) => x >>> 0);
    const out = []; let n = 0;
    for (const [kind, max] of [['vod', 10], ['series', 8]]) {
      let count = 0;
      for (const f of others) {
        if (f.kind !== kind || count >= max) continue;
        const name = Intel.folderName(f.raw); if (name === 'Outros') continue;
        out.push(this.tileEntry(f, name, palette[n % palette.length], `o${f.gid}`)); count++; n++;
      }
    }
    return out;
  }

  recoScore(name, art, bonus) {
    if (!String(name).trim() || !art.startsWith('http') || isBad(name)) return -1;
    if (!Intel.canon(Intel.cleanTitle(name))) return -1;
    if (Intel.isAdultName(` ${Intel.norm(name)} `)) return -1;
    let score = 4 + bonus + this.rndInt(3);
    const y = parseInt(Intel.yearOf(name), 10) || 0;
    if (y >= this.year - 1) score += 4; else if (y >= this.year - 5) score += 2;
    return score;
  }

  async recoShelf(folders) {
    const clock = Date.now();
    const scored = folders.filter((f) => f.kids !== 1).map((f) => {
      let w = 10;
      w += HOT.includes(f.cls.key) ? 30 : f.cls.type === 'brand' ? 18 : f.cls.type === 'genre' ? 12 : 4;
      w += this.rndInt(24); return [f, w];
    }).sort((a, b) => b[1] - a[1]);
    const perKey = new Map(); const picks = []; let nMovie = 0; let nSeries = 0;
    for (const [f] of scored) {
      const tag = `${f.kind}|${f.cls.key || `o${f.gid}`}`; const used = perKey.get(tag) || 0;
      if (used >= 2) continue;
      if (f.kind === 'series') { if (nSeries >= 3) continue; nSeries++; } else { if (nMovie >= 6) continue; nMovie++; }
      perKey.set(tag, used + 1); picks.push(f);
    }
    const movieCats = []; const seriesCats = [];
    for (const f of picks) {
      if (Date.now() - clock > 14000 || this.stop()) break;
      const items = await this.provider.category(f.kind, f.gid, 200, this.stop).catch(() => []);
      if (!items.length) continue;
      const bonus = HOT.includes(f.cls.key) ? 2 : 0;
      const idxs = new Set(); for (let i = 0; i < Math.min(6, items.length); i++) idxs.add(i);
      let tries = 0; while (idxs.size < Math.min(items.length, 36) && tries < 120) { idxs.add(this.rndInt(items.length)); tries++; }
      const gname = f.cls.label || Intel.folderName(f.raw);
      const rows = [...idxs].map((i) => {
        const e = entry(f.kind, items[i], gname, f.gid); const sc = this.recoScore(e.name, e.art, bonus);
        return sc < 0 || !usable(e) ? null : { ...e, sk: sc };
      }).filter(Boolean).sort((a, b) => b.sk - a.sk);
      if (rows.length) (f.kind === 'series' ? seriesCats : movieCats).push({ rows, pos: 0 });
    }
    const order = []; let mi = 0; let si = 0;
    while (mi < movieCats.length || si < seriesCats.length) {
      if (mi < movieCats.length) order.push(movieCats[mi++]);
      if (mi < movieCats.length) order.push(movieCats[mi++]);
      if (si < seriesCats.length) order.push(seriesCats[si++]);
    }
    const seen = new Set(); const out = []; let progress = true;
    while (out.length < 24 && progress) {
      progress = false;
      for (const c of order) {
        if (out.length >= 24) break;
        while (c.pos < c.rows.length) {
          const row = c.rows[c.pos++]; const k = `${row.t}|${Intel.canon(Intel.cleanTitle(row.name))}`;
          if (!seen.has(k)) { seen.add(k); out.push(row); progress = true; break; }
        }
      }
    }
    if (out.length < 6) return null;
    return { key: 'reco', ord: 30, style: 'poster', title: 'Recomendados para você', entries: out };
  }

  async kidsShelf(folders) {
    const tiers = folders.filter((f) => f.kids > 0).map((f) => f.kids); if (!tiers.length) return null;
    const tier = Math.min(...tiers); const lists = { vod: [], series: [] }; const seen = new Set();
    for (const kind of ['vod', 'series']) {
      const list = lists[kind];
      for (const f of folders.filter((x) => x.kids === tier && x.kind === kind).slice(0, 2)) {
        if (this.stop()) return null;
        const items = await this.provider.category(kind, f.gid, 16, this.stop).catch(() => []);
        for (const it of items) {
          if (list.length >= 12) break;
          const e = entry(kind, it, 'Infantil', f.gid); const canon = Intel.canon(Intel.cleanTitle(e.name));
          const name = ` ${Intel.norm(e.name).replace('terror', '').replace('horror', '')} `;
          if (usable(e) && canon && !Intel.isAdultName(name) && !seen.has(canon)) { seen.add(canon); list.push(e); }
        }
      }
    }
    const items = [];
    for (let i = 0; i < 12; i++) { if (i < lists.vod.length) items.push(lists.vod[i]); if (i < lists.series.length) items.push(lists.series[i]); }
    if (items.length < 3) return null;
    const title = !lists.series.length ? 'Infantil · Filmes' : !lists.vod.length ? 'Infantil · Séries' : 'Infantil · Filmes e Séries';
    return { key: 'kids', ord: 40, style: 'poster', title, entries: items };
  }

  short(text, limit) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= limit) return t;
    let cut = t.slice(0, limit); const sp = cut.lastIndexOf(' ');
    if (sp > limit * 0.6) cut = cut.slice(0, sp);
    return `${cut}...`;
  }

  async enrichHero() {
    for (const h of this.hero) {
      if (this.stop()) return;
      let backdrop = ''; let overview = '';
      const found = await this.tmdb.find(h.name, h.t).catch(() => null);
      if (found) { backdrop = tmdbImage('w1280', found.backdrop); overview = found.overview || ''; }
      if (!backdrop || !overview) {
        const info = await (h.t === 'series' ? this.provider.info(`get_series_info&series_id=${h.id}`) : this.provider.info(`get_vod_info&vod_id=${h.id}`)).then((j) => j.info).catch(() => null);
        if (info) {
          if (!backdrop) { const b = Array.isArray(info.backdrop_path) ? info.backdrop_path[0] : info.backdrop_path; if (/^http/.test(b || '')) backdrop = b; }
          if (!overview) overview = info.plot || info.description || '';
        }
      }
      if (backdrop) h.art = backdrop;
      h.sub = this.short(overview, 170); this.emit();
    }
  }

  async tileArt(all) {
    const needLogos = all.some((t) => Intel.brands.some((b) => b.key === t.ckey && b.logoNames.length) && !this.art[`l|${t.ckey}`]);
    if (needLogos && this.tmdb.available) {
      const map = await this.tmdb.providers().catch(() => ({}));
      if (Object.keys(map).length) {
        for (const t of all) {
          const rule = Intel.brands.find((b) => b.key === t.ckey); if (!rule) continue;
          const path = rule.logoNames.map((n) => map[Intel.norm(n)]).find(Boolean); if (!path) continue;
          this.art[`l|${rule.key}`] = tmdbImage('w154', path);
        }
        this.emit();
      }
    }
    let lookups = 0; const budget = Date.now() + 15000;
    for (const t of all) {
      if (this.stop() || lookups >= 22 || Date.now() > budget) break;
      if (this.art[t.key]) continue;
      lookups++;
      const items = await this.provider.category(t.kind, t.gid, 6, this.stop).catch(() => []);
      let url = '';
      for (const it of items) {
        if (Intel.isAdultName(` ${Intel.norm(it.name || '')} `)) continue;
        const found = await this.tmdb.find(it.name, t.kind).catch(() => null);
        if (found?.backdrop) { url = tmdbImage('w500', found.backdrop); break; }
      }
      if (!url) url = items.map((i) => Intel.itemArt(t.kind, i)).find(Boolean) || '';
      if (url) this.art[t.key] = url;
      if (lookups % 4 === 0) this.emit();
    }
    this.emit();
  }

  saveArt() { const o = {}; for (const [k, v] of Object.entries(this.art)) if (v) o[k] = v; this.store.set(this.artKey, o); }

  // ---------------- TV ao vivo ----------------
  async live() {
    const p = this.provider; const cats = await p.categories('live');
    const names = new Map(); const skip = new Set(); const kidsGroup = new Set(); const eventKind = new Map();
    for (const c of cats) {
      const gid = String(c.category_id); const name = String(c.category_name ?? '');
      if (Intel.classify(name, 2000).type === 'adult') continue;
      const norm = Intel.norm(name); const ev = Intel.eventCatKind(norm); const isKids = Intel.kidsTier(name) === 1;
      if (!ev && Intel.skipChanCat(norm) && !isKids) continue;
      names.set(gid, name);
      if (Intel.skipChanCat(norm)) skip.add(gid);
      if (isKids) kidsGroup.add(gid);
      if (ev) eventKind.set(gid, ev);
    }
    const now = new Date(); const day = now.getDate(); const month = now.getMonth() + 1; const minutes = now.getHours() * 60 + now.getMinutes();
    const events = []; const eventSeen = new Set();
    for (const [gid, kind] of eventKind) {
      if (this.stop() || events.length >= 60) break;
      const items = await p.category('live', gid, 400, this.stop).catch(() => []);
      for (const item of items) {
        const raw = item.name || ''; const ev = Intel.parseEvent(raw, day, month, minutes); if (!ev) continue;
        if (!(kind === 'strong' || ev.vs || ev.minutes >= 0)) continue;
        if (eventSeen.has(Intel.norm(ev.title))) continue; eventSeen.add(Intel.norm(ev.title));
        let channel = Intel.channelLabel(raw); if (!channel) channel = Intel.channelLabel(names.get(gid) || '');
        let sub = ev.league || ev.sport.label; if (Intel.channelLabel(sub)) sub = ev.sport.label;
        const chip = ev.live ? 'AO VIVO' : ev.minutes >= 0 ? Intel.clock(ev.minutes) : 'HOJE';
        events.push({ t: 'live', id: String(item.stream_id), name: raw, title: Intel.dropChannelPrefix(ev.title), sub, chip, liveNow: ev.live, badge: channel, accent: ev.sport.color,
          art: /^http/.test(item.stream_icon || '') ? item.stream_icon : '', sk: ev.live ? ev.minutes - 2000 : ev.minutes >= 0 ? ev.minutes : 5000 });
      }
    }
    events.sort((a, b) => a.sk - b.sk);
    if (events.length) { this.shelf('events', 10, 'events', 'Eventos de hoje · jogos e lutas', events.slice(0, 16)); this.emit(); }

    const best = new Map(); const kids = new Map(); const limitAt = Date.now() + 25000;
    await p.items('get_live_streams', Infinity, 60000, () => this.stop() || Date.now() > limitAt, (item) => {
      const gid = String(item.category_id); if (!names.has(gid)) return false;
      const line = item.name || ''; if (!line) return false;
      const isKidsGroup = kidsGroup.has(gid); const skipChan = skip.has(gid);
      if (isKidsGroup || (!skipChan && Intel.kidsPrefilter.test(line))) this.kidsLine(item, line, gid, isKidsGroup, kids);
      if (skipChan || !Intel.chanPrefilter.test(line)) return false;
      const norm = Intel.norm(line); const padded = ` ${norm} `;
      for (const rule of Intel.chanRules) {
        if (Intel.hasAny(padded, rule.anyOf) && !Intel.hasAny(padded, rule.noneOf)) {
          const score = Intel.chanScore(norm); const vk = Intel.variantKey(norm);
          if (!best.has(rule.key)) best.set(rule.key, new Map());
          const bucket = best.get(rule.key); const cur = bucket.get(vk);
          if (!cur || score > cur.score) bucket.set(vk, { score, entry: { t: 'live', id: String(item.stream_id), name: line, title: Intel.chanName(line), accent: rule.color, rkey: rule.key, logo: /^http/.test(item.stream_icon || '') ? item.stream_icon : '' } });
          break;
        }
      }
      return false;
    });
    const channels = [];
    for (const rule of Intel.chanRules) {
      const bucket = best.get(rule.key); if (!bucket) continue;
      const list = [...bucket.values()].sort((a, b) => b.score - a.score || a.entry.title.length - b.entry.title.length);
      let limit = rule.maxN;
      if (rule.regional) { const inRegion = list.filter((x) => x.score >= 100).length; limit = inRegion > 0 ? Math.min(inRegion, 5) : 1; }
      list.slice(0, limit).forEach((x) => channels.push(x.entry));
    }
    const kidsList = [...kids.values()].sort((a, b) => b[0] - a[0] || a[1].title.toLowerCase().localeCompare(b[1].title.toLowerCase())).slice(0, 20).map((x) => x[1]);
    let general = channels.length < 3 ? [] : channels;
    if (kidsList.length >= 2) general = general.filter((e) => e.rkey !== 'kids');
    if (general.length) this.shelf('channels', 20, 'channels', 'TV ao vivo', general);
    if (kidsList.length >= 2) this.shelf('kidsch', 50, 'channels', 'Infantil · Canais', kidsList);
    this.emit();
  }

  kidsLine(item, line, gid, kidsGroup, kids) {
    if (isBad(line)) return;
    const norm = Intel.norm(line); if (!norm) return; const padded = ` ${norm} `;
    if (Intel.isAdultName(padded)) return;
    const known = Intel.isKidsChannel(padded); if (!known && !kidsGroup) return;
    let score = Intel.chanScore(norm); if (known) score += 200;
    const vk = Intel.variantKey(norm); const cur = kids.get(vk);
    if (!cur) { if (kids.size >= 60 && !known) return; } else if (score <= cur[0]) return;
    kids.set(vk, [score, { t: 'live', id: String(item.stream_id), name: line, title: Intel.chanName(line), accent: 0xFF1F9E8A, rkey: 'kids', gid, logo: /^http/.test(item.stream_icon || '') ? item.stream_icon : '' }]);
  }
}
