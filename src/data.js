// Dados do usuário por lista (id estável do provedor): favoritos, progresso, gosto e "já apareceu".
export class UserData {
  constructor(store, pid) { this.store = store; this.pid = pid; }
  k(name) { return `${name}:${this.pid}`; }
  get(name) { return this.store.get(this.k(name), {}); }
  put(name, v) { this.store.set(this.k(name), v); }

  favorites() { return this.get('fav'); }
  isFavorite(type, id) { return `${type}/${id}` in this.favorites(); }
  toggleFavorite(type, item, id) {
    const all = this.favorites(); const key = `${type}/${id}`; const had = key in all;
    if (had) delete all[key]; else all[key] = item;
    this.put('fav', all); return !had;
  }
  clearFavorites() { this.store.remove(this.k('fav')); }

  progress() { return this.get('prog'); }
  saveProgress(key, value) { const all = this.progress(); if (value == null) delete all[key]; else all[key] = value; this.put('prog', all); }
  clearProgress() { this.store.remove(this.k('prog')); }

  taste() { return this.get('taste'); }
  remember(type, id, name, played) {
    if (!id) return;
    const all = this.taste(); const key = `${type}/${id}`; const old = all[key] || {};
    all[key] = { ...old, name, at: Date.now(), n: (old.n || 0) + 1, ...(played ? { played: true } : {}) };
    const keys = Object.keys(all);
    if (keys.length > 300) keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 250).forEach((k) => delete all[k]);
    this.put('taste', all);
  }
  shown() { return this.get('shown'); }
  markShown(type, items, idOf) {
    const all = this.shown(); const now = Date.now();
    if (Object.keys(all).length > 400) Object.keys(all).sort((a, b) => all[a][1] - all[b][1]).slice(0, 150).forEach((k) => delete all[k]);
    for (const e of items) {
      const key = `${type}/${idOf(e)}`; const old = all[key];
      all[key] = old && now - old[1] < 3 * 86_400_000 ? [old[0] + 1, now] : [1, now];
    }
    this.put('shown', all);
  }
}
