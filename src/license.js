// Mesmo protocolo de ativação dos apps Roku/Android (identidade por MAC virtual derivada da máquina).
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export class ApiError extends Error {
  constructor(message, status = -1) { super(message); this.status = status; }
}

const API = (process.env.DELTATV_API || 'https://api.deltatv.com.br') + '/api/v1/client';
/** O servidor aceita "<prefixo>-<12 hex>" e o prefixo diz qual é o app: "linuxtv-" é o app Linux (plataforma linux). */
// Cada sistema tem o seu prefixo (o backend já aceita todos; os apps saem um a um).
const PREFIX_BY_OS = { linux: 'linuxtv-', win32: 'windowstv-', darwin: 'macostv-' };
const PREFIX = PREFIX_BY_OS[process.platform] || 'linuxtv-';
export const OS_NAME = { linux: 'Linux', win32: 'Windows', darwin: 'macOS' }[process.platform] || 'Linux';
export const MAX_LISTS = 8;
export const UA = `DeltaTV-${OS_NAME}/1.1`;
const OSKEY = process.platform === 'linux' ? 'linux' : process.platform; // preserva o MAC de quem já usa no Linux

const str = (o, k) => (o?.[k] == null ? '' : String(o[k]));

function systemId() {
  try {
    if (process.platform === 'linux') for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) { try { const v = fs.readFileSync(f, 'utf8').trim(); if (v) return v; } catch { /* próximo */ } }
    if (process.platform === 'win32') {
      const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', timeout: 5000, windowsHide: true });
      const m = /MachineGuid\s+REG_SZ\s+(\S+)/i.exec(out); if (m) return m[1];
    }
    if (process.platform === 'darwin') {
      const out = execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8', timeout: 5000 });
      const m = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(out); if (m) return m[1];
    }
  } catch { /* usa a semente local */ }
  return '';
}
function machineSeed(store) {
  const id = systemId(); if (id) return id;
  let s = store.get('seed');
  if (!s) { s = crypto.randomBytes(16).toString('hex'); store.set('seed', s); }
  return s;
}

export class License {
  constructor(store) {
    this.store = store;
    const seed = machineSeed(store);
    const bytes = crypto.createHash('sha256').update(`DELTATV|MAC|v1|${OSKEY}|${seed}`).digest().subarray(0, 6);
    bytes[0] = (bytes[0] | 2) & 254;
    this.mac = [...bytes].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
    this.installationId = PREFIX + this.mac.replaceAll(':', '');
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const d = crypto.createHash('sha256').update(`DELTATV|CODE|v1|${OSKEY}|${seed}`).digest();
    const letters = Array.from({ length: 8 }, (_, i) => alphabet[d[i] % 32]).join('');
    this.code = `DLT-${letters.slice(0, 4)}-${letters.slice(4)}`;
    this.shortId = seed.length > 10 ? `${seed.slice(0, 4)}...${seed.slice(-4)}` : seed;
    this.queue = Promise.resolve(); // o refresh token gira: chamadas de sessão uma por vez
  }

  /** Executa em fila (equivalente ao @Synchronized do Android). */
  serial(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  async call(path, body, token, timeout = 15000) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const headers = { Accept: 'application/json', 'User-Agent': UA };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body) headers['Content-Type'] = 'application/json';
      let res;
      try {
        res = await fetch(API + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
      } catch { throw new ApiError('Sem conexão com o servidor DeltaTV.', -1); }
      const text = await res.text().catch(() => '');
      let json = null;
      try { json = JSON.parse(text); } catch { /* corpo sem JSON */ }
      if (!res.ok || !json) throw new ApiError(json?.message || `Erro do servidor (${res.status})`, res.status);
      return json;
    } finally { clearTimeout(timer); }
  }

  raw(path, body, token, timeout) { return this.call(path, body, token, timeout); }
  identity() { return { mac: this.mac, installationId: this.installationId }; }

  get lists() { return this.store.get('lists', []); }
  set lists(v) { this.store.set('lists', v); }
  get active() { const n = this.lists.length; return Math.min(Math.max(0, this.store.get('active', 0)), Math.max(0, n - 1)); }
  set active(v) { this.store.set('active', v); }
  hasSession() { return this.lists.length > 0; }
  get ignored() { return new Set(this.store.get('ignored', [])); }
  set ignored(v) { this.store.set('ignored', [...v]); }
  get pendingRemove() { return this.store.get('pendingRemove', []); }
  set pendingRemove(v) { this.store.set('pendingRemove', v); }
  get pendingPlaylist() { return this.store.get('pending', null) != null; }
  clearPending() { this.store.remove('pending'); }
  registered() { return this.store.get('regToken', null) != null; }
  get pairingUrl() { return this.store.get('pairingUrl', ''); }
  get uploadUrl() { return `https://deltatv.com.br/upload/playlist?mac=${this.mac.replaceAll(':', '')}`; }

  entry(source, tokens) {
    const access = tokens?.accessToken || ''; const refresh = tokens?.refreshToken || '';
    if (!access || !refresh) return null;
    return { name: str(source, 'listName'), access, refresh, id: str(source, 'activationId') };
  }

  trialOf(data) { return data.trial?.active ? str(data.trial, 'expiresAt') : null; }

  saveSessions(data) {
    const found = [];
    for (const a of data.activations || []) {
      if (String(a.status || '').startsWith('configured')) { const e = this.entry(a, a.tokens); if (e) found.push(e); }
    }
    if (!found.length) { const e = this.entry(data, data.tokens); if (e) found.push(e); }
    if (!found.length) return false;
    this.lists = found; this.active = 0;
    const ign = this.ignored; for (const e of found) ign.delete(e.id); this.ignored = ign;
    this.store.remove('regToken', 'pairingUrl');
    return true;
  }

  register() {
    return this.serial(async () => {
      if (this.registered() && this.pairingUrl) return { done: false };
      const data = await this.call('/register', this.identity());
      const pairing = data.pairing;
      if (String(data.status || '').startsWith('configured') && this.saveSessions(data)) return { done: true };
      if (!pairing) {
        if (this.saveSessions(data)) return { done: true };
        throw new ApiError(str(data, 'message') || 'Este aparelho precisa de uma nova sessão.');
      }
      this.store.set('regToken', pairing.registrationToken);
      this.store.set('pairingUrl', str(pairing, 'url'));
      return { done: false, trialUntil: this.trialOf(data) };
    });
  }

  poll() {
    return this.serial(async () => {
      try {
        const data = await this.call('/register/status', { ...this.identity(), registrationToken: this.store.get('regToken', '') });
        const status = data.status;
        if (['expired', 'disabled', 'deactivated'].includes(status)) {
          throw new ApiError(status === 'expired' ? 'O pareamento expirou. Gerando outro QR Code...' : status === 'disabled' ? 'Este dispositivo foi desativado pelo administrador.' : 'Este dispositivo foi desconectado.', 410);
        }
        return this.saveSessions(data) ? { done: true } : { done: false, trialUntil: this.trialOf(data) };
      } catch (e) {
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) this.store.remove('regToken', 'pairingUrl');
        throw e;
      }
    });
  }

  addEntry(entry) {
    const all = this.lists; const id = entry.id;
    const same = id ? all.findIndex((x) => x.id === id) : -1;
    if (same < 0 && all.length >= MAX_LISTS) throw new ApiError(`Limite de ${MAX_LISTS} listas. Exclua uma para adicionar outra.`);
    if (same >= 0) all[same] = entry; else all.push(entry);
    this.lists = all; this.active = same >= 0 ? same : all.length - 1;
    if (id) { const ign = this.ignored; ign.delete(id); this.ignored = ign; }
    this.store.remove('regToken', 'pairingUrl', 'pending');
  }

  activate({ mode, code, user, pass, name, url }) {
    return this.serial(async () => {
      if (mode === 'partner') {
        const data = await this.call('/activate/partner', { ...this.identity(), code, username: user, password: pass });
        const session = this.entry(data, data.tokens);
        if (!session) throw new ApiError('O servidor não retornou a sessão do dispositivo.');
        this.addEntry(session); return;
      }
      let item;
      if (!this.pendingPlaylist) {
        const data = await this.call('/activate/license', { ...this.identity(), code });
        item = this.entry(data, data.tokens);
        if (!item) throw new ApiError('O servidor não retornou a sessão da licença.');
        this.store.set('pending', item);
      } else item = this.store.get('pending');
      try {
        const res = await this.authed(item, '/configure/playlist', { name, url }, () => this.store.set('pending', item));
        item.name = str(res, 'listName') || name;
        if (str(res, 'activationId')) item.id = str(res, 'activationId');
        this.addEntry(item);
      } catch (e) {
        if (e.status === 401) this.clearPending();
        throw new ApiError(e.status === 401 ? 'A sessão da licença expirou. Informe o código novamente.' : (e.message || 'Não foi possível salvar a playlist. Confira o nome e a URL.'), e.status);
      }
    });
  }

  dropActive() { const all = this.lists; all.splice(this.active, 1); this.lists = all; this.active = 0; }

  async renew(item) {
    const data = await this.call('/session/refresh', { refreshToken: item.refresh, installationId: this.installationId });
    if (!data.allowed || !data.tokens) throw new ApiError(data.message || 'Acesso não liberado.', 403);
    item.access = data.tokens.accessToken; item.refresh = data.tokens.refreshToken;
  }

  async refresh() {
    const all = this.lists; const item = all[this.active];
    try { await this.renew(item); this.lists = all; } catch (e) { if (e.status === 401) this.dropActive(); throw e; }
  }

  async authed(item, path, body, saved) {
    try { return await this.call(path, body, item.access); } catch (e) {
      if (e.status !== 401) throw e;
      await this.renew(item); saved(); return this.call(path, body, item.access);
    }
  }

  dropActiveList() { return this.serial(async () => { if (!this.hasSession()) return false; this.dropActive(); return this.hasSession(); }); }
  wipe() { return this.serial(async () => { this.store.clear(); }); }

  switchTo(activationId) {
    return this.serial(async () => {
      const all = this.lists; if (!all.length) return false;
      const known = all.findIndex((x) => x.id === activationId);
      const data = await this.authed(all[this.active], `/lists/${encodeURIComponent(activationId)}/session`, { installationId: this.installationId }, () => { this.lists = all; });
      const session = this.entry(data, data.tokens); if (!session) return false;
      if (!session.id) session.id = activationId;
      if (known >= 0) { session.name = all[known].name || session.name; all[known] = session; this.lists = all; this.active = known; }
      else { if (all.length >= MAX_LISTS) return false; all.push(session); this.lists = all; this.active = all.length - 1; }
      const ign = this.ignored; ign.delete(activationId); this.ignored = ign;
      return true;
    });
  }

  /** Conexão com o provedor: baseUrl, username, password, userAgent, telemetryToken... */
  xtream() { return this.serial(() => this.withSession('/xtream')); }
  client(path) { return this.serial(() => this.withSession(path)); }
  /** POST com a sessão da lista ativa (renovação do pacote pelo app). */
  clientPost(path, body) { return this.serial(() => this.withSession(path, body || {})); }
  async withSession(path, body = null) {
    const req = () => this.call(path, body, this.lists[this.active].access, body ? 30000 : 15000);
    try { return await req(); } catch (e) { if (e.status !== 401) throw e; await this.refresh(); return req(); }
  }

  verifyLists() {
    return this.serial(async () => {
      const all = this.lists; let failed = 0;
      for (const item of all) {
        try {
          const data = await this.authed(item, '/status', null, () => { this.lists = all; });
          if (str(data, 'activationId')) item.id = str(data, 'activationId');
          if (str(data, 'listName')) item.name = str(data, 'listName');
          item.state = str(data, 'status') || str(data, 'configurationStatus');
        } catch (e) { failed++; item.state = e.status === 401 ? 'session_required' : 'offline'; }
        this.lists = all;
      }
      return failed;
    });
  }

  syncLists(drop) {
    return this.serial(async () => {
      const all = this.lists; if (!all.length) return { added: 0, removed: 0, changed: 0, activeRemoved: false };
      const current = all[this.active];
      const server = (await this.authed(current, '/lists', null, () => { this.lists = all; })).lists || [];
      const live = new Set(server.map((s) => str(s, 'activationId')));
      const entries = [...all];
      const identified = entries.every((e) => e.id);
      let added = 0; let changed = 0; const ignored = this.ignored;
      for (const s of server) {
        const id = str(s, 'activationId'); if (!id || ignored.has(id)) continue;
        const name = str(s, 'listName'); const known = entries.find((e) => e.id === id);
        if (known) { if (name && name !== known.name) { known.name = name; changed++; } }
        else if (identified && s.allowed && s.configured && entries.length < MAX_LISTS) {
          const tokens = await this.call(`/lists/${encodeURIComponent(id)}/session`, { installationId: this.installationId }, current.access).then((d) => d.tokens).catch(() => null);
          const e = this.entry(s, tokens); if (e) { entries.push(e); added++; }
        }
      }
      const gone = drop ? entries.filter((e) => e.id && !live.has(e.id)) : [];
      const left = entries.filter((e) => !gone.includes(e));
      const activeRemoved = gone.includes(current);
      this.lists = left; this.active = Math.max(0, left.indexOf(current));
      return { added, removed: gone.length, changed, activeRemoved };
    });
  }

  allowRemoved() { const waiting = new Set(this.pendingRemove.map((x) => x.id)); this.ignored = new Set([...this.ignored].filter((x) => waiting.has(x))); }

  removeList(index) {
    return this.serial(async () => {
      const all = this.lists; if (index < 0 || index >= all.length) return false;
      const was = this.active; const item = all[index];
      if (item.id) { const ign = this.ignored; ign.add(item.id); this.ignored = ign; this.pendingRemove = [...this.pendingRemove, item]; }
      all.splice(index, 1); this.lists = all;
      this.active = index < was ? was - 1 : index === was ? 0 : was;
      return index === was;
    });
  }

  flushRemovals() {
    return this.serial(async () => {
      const left = [];
      for (const item of this.pendingRemove) {
        try { await this.authed(item, `/lists/${encodeURIComponent(item.id)}/remove`, {}, () => {}); }
        catch (e) {
          if (![401, 403, 404].includes(e.status)) { const tries = (item.tries || 0) + 1; if (tries < 8) left.push({ ...item, tries }); }
        }
      }
      this.pendingRemove = left;
    });
  }

  deviceKey() {
    return this.serial(async () => {
      const all = this.lists;
      const data = await this.authed(all[this.active], '/device-key', {}, () => { this.lists = all; });
      if (String(data.key || '').length !== 6) throw new ApiError('Não foi possível gerar a chave.');
      return { key: data.key, ttl: data.ttlSeconds || 0 };
    });
  }

  setActive(i) { if (i >= 0 && i < this.lists.length) this.active = i; }
}
