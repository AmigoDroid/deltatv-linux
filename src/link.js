// Elo do aparelho com o painel: canal em tempo real, comandos remotos, troca de DNS, aviso de vencimento e telemetria.
// Regra de ouro: o canal só AVISA. Quem muda algo é o app, consultando a API normal.
import os from 'node:os';
import { Realtime, BUILD } from './realtime.js';
import { ApiError } from './license.js';

const rand = (n) => Math.floor(Math.random() * n);
const same = (a, b) => ['baseUrl', 'username', 'password', 'selectedProviderId'].every((k) => String(a?.[k] ?? '') === String(b?.[k] ?? ''));

export class Link {
  /** ui: { send(channel, payload) } - ponte com a janela. app: { license, store, clearCaches(), wipe(), setConfig(cfg, changed) } */
  constructor(app, ui) {
    this.app = app; this.ui = ui;
    this.license = app.license;
    this.realtime = new Realtime(this.license, this);
    this.config = null;
    this.telemetrySeconds = 55 + rand(10);
    this.needLists = false; this.needRoute = false; this.checkTimer = null; this.routeBusy = false; this.lastRouteAt = 0;
    this.expiryPending = null; this.expiryFetchAt = 0; this.expiryRetry = false; this.expiryTimer = null;
    this.queue = []; this.seen = new Set(); this.busy = false; this.current = null; this.message = null; this.lastFailoverAt = 0;
    this.routeListeners = [];
    this.renewPending = null; this.renewOpen = false; this.wasOnline = false;
  }

  telemetryToken() { return this.config?.telemetryToken || ''; }
  foreground() { this.realtime.start(); this.realtime.nudge(); }
  background() { this.realtime.stop(); }

  // ---------- canal ----------
  onLink(online) {
    this.ui.send('link', { online });
    if (online) { this.expiryCheckSoon(1500); if (!this.busy) this.next(); if (this.wasOnline) this.themeSoon(2000 + rand(10000)); this.wasOnline = true; }
  }

  /** Confere o tema. Também ao reconectar: um aviso mandado com o canal caído se perdia. */
  themeSoon(ms) { clearTimeout(this.themeTimer); this.themeTimer = setTimeout(() => { if (this.license.hasSession()) this.ui.send('theme-check'); }, ms); }

  onCommands(commands) {
    for (const cmd of commands) {
      const id = String(cmd.id || ''); if (!id || this.seen.has(id)) continue;
      this.seen.add(id); if (this.queue.length < 20) this.queue.push(cmd);
      if (this.seen.size > 200) { let n = 0; for (const k of this.seen) { this.seen.delete(k); if (++n >= 100) break; } }
    }
    this.next();
  }

  onHint(topic, scope, providerId, message) {
    const targeted = scope === 'targeted';
    if (!this.license.hasSession()) {
      if (['devices', 'reconnect', 'session', 'activations'].includes(topic)) this.ui.send('pair-now');
      return;
    }
    switch (topic) {
      case 'expiry-notice': this.expiryCheckSoon(targeted ? 500 + rand(1100) : 3000 + rand(24000)); return;
      case 'renew-charge': this.renewCharge(); return; // "Cobrar na TV": a revenda mandou a cobrança agora
      case 'theme': this.themeSoon(targeted ? 300 + rand(700) : 2000 + rand(10000)); return; // outro tema salvo: sem irem todos ao mesmo tempo
      case 'dns-emergency': case 'dns-device':
        if (message) this.notice('Atualização de servidor', message.slice(0, 300));
        this.refreshRoute(); return;
      case 'dns-emergency-end': case 'dns-device-end': this.refreshRoute(); return;
      case 'dns-changed': this.app.clearCaches(); this.refreshRoute(); return;
      case 'dns-failover': {
        const mine = this.config?.selectedProviderId || '';
        if (mine && providerId && mine !== providerId) return;
        this.refreshRoute(); return;
      }
      case 'reconnect': this.needRoute = true; break;
      case 'devices': case 'activations': case 'config': this.needLists = true; break;
      default: break;
    }
    this.scheduleCheck(targeted);
  }

  scheduleCheck(targeted) {
    const delay = targeted ? 200 + rand(1000) : 3000 + rand(27000);
    if (this.checkTimer && !targeted) return;
    clearTimeout(this.checkTimer);
    this.checkTimer = setTimeout(() => this.check(), delay);
  }

  check() {
    this.checkTimer = null;
    if (!this.license.hasSession()) return;
    if (this.needLists) { this.needLists = false; this.ui.send('sync-lists'); }
    const recent = Date.now() - this.lastRouteAt < 60_000;
    if (this.needRoute && recent) { this.needRoute = false; return; }
    this.needRoute = false;
    this.refreshRoute();
  }

  // ---------- rota (DNS) e acesso ----------
  async refreshRoute(done = () => {}) {
    if (!this.license.hasSession()) return done(false, 'NO_SESSION');
    if (this.routeBusy) return done(false, 'ROUTE_BUSY');
    this.routeBusy = true;
    const before = this.config;
    try {
      const cfg = await this.license.xtream();
      this.routeBusy = false; this.lastRouteAt = Date.now();
      const changed = !before || !same(before, cfg);
      this.config = cfg;
      this.app.setConfig(cfg, changed);
      if (changed && before) for (const l of this.routeListeners) l(before, cfg);
      this.expiryCheckSoon(2000);
      return done(true, '');
    } catch (e) {
      this.routeBusy = false;
      const status = e instanceof ApiError ? e.status : -1;
      if (status === 401 || status === 403 || !this.license.hasSession()) {
        this.ui.send('access-lost', e.message || 'Acesso não liberado.');
        return done(false, 'ACCESS_DENIED');
      }
      return done(false, 'ROUTE_FAILED');
    }
  }

  async requestFailover(done = () => {}) {
    const token = this.telemetryToken(); const now = Date.now();
    if (!token || now - this.lastFailoverAt < 20_000) return done(false);
    this.lastFailoverAt = now;
    const accepted = await this.license.raw('/heartbeat/realtime/failover', {}, token, 9500).then((r) => !!r.accepted).catch(() => false);
    if (accepted) this.refreshRoute((ok) => done(ok)); else done(false);
  }

  // ---------- aviso de vencimento ----------
  expiryCheckSoon(ms = 2000) { clearTimeout(this.expiryTimer); this.expiryTimer = setTimeout(() => this.expiryRun(), ms); }

  async expiryRun() {
    const token = this.telemetryToken();
    if (!token || !this.license.hasSession()) return;
    const now = Date.now();
    if (this.expiryFetchAt && now - this.expiryFetchAt < 20_000) { this.expiryCheckSoon(20_500 - (now - this.expiryFetchAt)); return; } // pedido logo depois de outro: espera, não se perde
    this.expiryFetchAt = now;
    // Renovação pelo app: só vem "visible" se a rede ligou a função e a revenda recebe por Pix/InfinitePay.
    const offer = await this.license.client(`/renew/offer?launchId=${this.realtime.launchId}`).catch(() => null);
    this.renewPending = this.renewUsable(offer) ? offer : null;
    if (this.renewPending) this.pump();
    const data = await this.license.raw(`/heartbeat/realtime/expiry-notice?launchId=${this.realtime.launchId}`, null, token, 10_000).catch(() => null);
    if (!data) { if (!this.expiryRetry) { this.expiryRetry = true; this.expiryCheckSoon(60_000 + rand(30_000)); } return; }
    this.expiryRetry = false;
    const key = String(data.noticeKey || '');
    if (data.visible && key && data.message) { this.expiryPending = data; this.pump(); } else this.expiryPending = null;
    clearTimeout(this.expiryTimer); this.expiryTimer = setTimeout(() => this.expiryRun(), 6 * 3600_000);
  }

  // ---------- renovação do pacote e "Cobrar na TV" ----------
  renewUsable(o) { return !!(o?.visible && o.key && (o.charge || o.options?.length)); }
  async renewCharge() {
    if (this.renewOpen || !this.license.hasSession()) return;
    const offer = await this.license.client(`/renew/offer?launchId=${this.realtime.launchId}`).catch(() => null);
    if (this.renewUsable(offer) && offer.charge) { this.renewPending = offer; this.pump(); }
  }
  /** "Deseja renovar seu pacote hoje?" toma o lugar do aviso simples de vencimento (mesma chave: um dos dois por vez). */
  showRenew() {
    const o = this.renewPending; if (!o) return false; const key = String(o.key);
    if (this.seenKeys().includes(key)) { this.renewPending = null; return false; }
    if (this.renewOpen) return true;
    if (!this.ui.renew(o)) return false;
    this.renewOpen = true; this.markSeen(key); this.renewPending = null;
    if (String(this.expiryPending?.noticeKey || '') === key) this.expiryPending = null;
    return true;
  }
  renewClosed(renewed) { this.renewOpen = false; if (renewed) { this.expiryPending = null; this.refreshRoute(); } this.noticeClosed(); }
  markSeen(key) { this.app.store.set('expiry_seen', [...this.seenKeys().filter((k) => k !== key), key].slice(-20)); }

  seenKeys() { return this.app.store.get('expiry_seen', []); }
  pump() {
    if (this.ui.playing()) return; // nenhum aviso aparece por cima de um vídeo: espera ele acabar
    if (this.showRenew()) return;
    if (this.ui.update()) return;
    this.pumpMessage();
    const p = this.expiryPending; if (!p) return;
    const key = String(p.noticeKey);
    if (this.seenKeys().includes(key)) { this.expiryPending = null; return; }
    if (this.notice('Aviso de vencimento', String(p.message))) {
      this.markSeen(key);
      this.expiryPending = null;
    }
  }

  notice(title, message) { return this.ui.notice(title, message); }
  noticeClosed() { setTimeout(() => this.pump(), 400); }

  // ---------- telemetria do player ----------
  report(payload) { const t = this.telemetryToken(); if (t) this.license.raw('/heartbeat/connection', payload, t, 5000).catch(() => {}); }

  // ---------- comandos remotos ----------
  next() {
    if (this.busy) return;
    const cmd = this.queue.shift(); if (!cmd) return;
    this.busy = true; this.current = cmd; this.run(cmd);
  }

  done(status, error = '', details = null, after = () => {}) {
    const cmd = this.current; if (!cmd) return;
    const id = String(cmd.id || '');
    const finish = () => { this.current = null; this.busy = false; after(); this.next(); };
    if (!id) return finish();
    this.realtime.ack(id, status, error || null, details, async (ok) => {
      if (ok) return finish();
      const token = cmd.ackToken || this.telemetryToken();
      if (token) {
        const body = { status }; if (error) body.errorCode = error; if (details && Object.keys(details).length) body.result = details;
        for (let i = 0; i < 2; i++) { try { await this.license.raw(`/heartbeat/realtime/commands/${id}/ack`, body, token, 9000); break; } catch { /* tenta de novo */ } }
      }
      finish();
    });
  }

  run(cmd) {
    const payload = cmd.payload; const lic = this.license;
    switch (cmd.type) {
      case 'reset-app': return this.done('executed', '', null, () => this.app.wipe());
      case 'refresh-catalog': case 'clear-cache':
        if (cmd.type === 'refresh-catalog' && !lic.hasSession()) return this.done('refused', 'NO_SESSION');
        this.app.clearCaches();
        if (!lic.hasSession()) return this.done('executed');
        return this.refreshRoute((ok, code) => (ok ? this.done('executed') : this.done('failed', code === 'ROUTE_BUSY' ? 'ROUTE_BUSY' : 'EXECUTION_FAILED')));
      case 'sync-access':
        if (!lic.hasSession()) return this.done('failed', 'NO_SESSION');
        return this.refreshRoute((ok) => (ok ? this.done('executed') : this.done('failed', 'EXECUTION_FAILED')));
      case 'disconnect':
        return this.done('executed', '', null, async () => { await lic.dropActiveList(); this.app.listsChanged(); });
      case 'show-message': case 'test-expiry-notice': {
        const text = String(payload?.text ?? '');
        if (!payload) return this.done('refused', 'MESSAGE_MISSING');
        if (!text || text.length > 180) return this.done('refused', 'MESSAGE_INVALID');
        this.message = cmd; return this.pumpMessage();
      }
      case 'set-telemetry': {
        const s = Number(payload?.telemetryIntervalSeconds || 0);
        if (s < 45 || s > 180) return this.done('refused', 'INVALID_INTERVAL');
        this.telemetrySeconds = s; return this.done('executed');
      }
      case 'switch-list': {
        const target = String(cmd.targetActivationId || '');
        if (!target || !lic.hasSession()) return this.done('failed', 'TARGET_UNAVAILABLE');
        return lic.switchTo(target).catch(() => false).then((ok) => { if (ok) { this.app.listsChanged(); this.done('executed'); } else this.done('failed', 'TARGET_UNAVAILABLE'); });
      }
      case 'ping': return this.ensureConfig().then(() => this.ping()).then((ms) => (ms != null ? this.done('executed', '', { rttMs: ms }) : this.done('failed', 'EXECUTION_FAILED')));
      case 'diagnose': return this.ensureConfig().then(() => this.diagnose()).then((d) => this.done('rttMs' in d ? 'executed' : 'failed', 'rttMs' in d ? '' : 'EXECUTION_FAILED', d));
      case 'failover': return this.requestFailover((ok) => (ok ? this.done('executed', '', { failoverAccepted: true }) : this.done('failed', 'EXECUTION_FAILED', { failoverAccepted: false })));
      default: return this.done('refused', 'UNKNOWN_COMMAND');
    }
  }

  pumpMessage() {
    const cmd = this.message; if (!cmd || this.ui.playing()) return;
    const test = cmd.type === 'test-expiry-notice';
    if (!this.notice(test ? 'TESTE - Aviso de vencimento' : `Mensagem ${this.ui.appName()}`, String(cmd.payload?.text ?? ''))) return;
    this.message = null;
    if (this.current === cmd) this.done('executed'); // confirmação = exibido na tela
  }

  /** Comando que chega antes da primeira consulta da conexão: busca a conexão primeiro (precisa do token de telemetria). */
  async ensureConfig() {
    for (let i = 0; i < 12 && !this.config && this.license.hasSession(); i++) {
      if (!this.routeBusy) await new Promise((r) => this.refreshRoute(() => r()));
      else await new Promise((r) => setTimeout(r, 500));
    }
  }

  async ping() {
    const token = this.telemetryToken(); if (!token) return null;
    const t0 = Date.now();
    const ok = await this.license.raw('/heartbeat/realtime/ping', null, token, 7000).then(() => true).catch(() => false);
    const ms = Date.now() - t0;
    if (!ok || ms < 0 || ms > 30000) return null;
    this.license.raw('/heartbeat/realtime/latency', { rttMs: ms, build: BUILD }, token, 8000).catch(() => {});
    return ms;
  }

  async diagnose() {
    const d = { networkUp: Object.values(os.networkInterfaces()).flat().some((i) => i && !i.internal), osMajor: Math.min(100, parseInt(os.release(), 10) || 0) };
    const ms = await this.ping(); if (ms != null) d.rttMs = ms;
    const base = this.config?.baseUrl || '';
    const m = /^(https?:\/\/)([^/?#@]+)/i.exec(base);
    if (m) {
      const t0 = Date.now(); const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6500);
      try {
        const res = await fetch(`${m[1]}${m[2]}/player_api.php`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: ctl.signal });
        const ms2 = Date.now() - t0;
        if (ms2 >= 0 && ms2 <= 30000) d.originRttMs = ms2;
        if (res.status >= 100 && res.status <= 599) d.originHttpStatus = res.status;
      } catch { /* origem sem resposta */ } finally { clearTimeout(t); }
    }
    return d;
  }
}
