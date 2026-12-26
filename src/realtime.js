// Canal em tempo real por MAC (igual ao do Roku/Android): WSS /ws/device. Só carrega AVISOS e COMANDOS do painel.
import os from 'node:os';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { UA, OS_NAME } from './license.js';

let appVersion = '';
/** Versão do app: vai na conexão para os painéis mostrarem. */
export const setAppVersion = (v) => { appVersion = v; };

export const BUILD = '70';
const URL_WS = (process.env.DELTATV_API || 'https://api.deltatv.com.br').replace(/^http/, 'ws') + '/ws/device';
const BEAT_MS = 45_000; const DEAD_MS = 95_000; const AUTH_MS = 15_000;
const rand = (n) => Math.floor(Math.random() * n);

export class Realtime {
  constructor(license, listener) {
    this.license = license; this.listener = listener;
    this.launchId = crypto.randomUUID();
    this.running = false; this.online = false; this.socket = null; this.gen = 0; this.failures = 0;
    this.lastFrame = 0; this.openedAt = 0; this.lastBeat = 0; this.tick = null; this.retry = null; this.acks = new Map();
  }

  start() { if (this.running) return; this.running = true; this.failures = 0; this.open(); }

  stop() {
    this.running = false; clearTimeout(this.retry); this.retry = null; clearInterval(this.tick); this.tick = null; this.gen++;
    try { this.socket?.close(1000, 'bye'); } catch { /* já fechado */ }
    this.socket = null;
    if (this.online) { this.online = false; this.listener.onLink(false); }
    this.failAcks();
  }

  nudge() { if (!this.running || this.online) return; clearTimeout(this.retry); this.failures = 0; this.open(); }

  send(obj) { try { if (this.socket?.readyState === WebSocket.OPEN) { this.socket.send(JSON.stringify(obj)); return true; } } catch { /* sem canal */ } return false; }

  ack(commandId, status, errorCode, result, done) {
    const body = { type: 'action', action: 'ack', commandId, status };
    if (errorCode) body.errorCode = errorCode;
    if (result && Object.keys(result).length) body.result = result;
    if (!this.online || !this.send(body)) { setImmediate(() => done(false)); return; }
    this.acks.set(commandId, done);
    setTimeout(() => { const cb = this.acks.get(commandId); if (cb) { this.acks.delete(commandId); cb(false); } }, 6000);
  }

  failAcks() { const all = [...this.acks.values()]; this.acks.clear(); for (const cb of all) cb(false); }

  open() {
    if (!this.running) return;
    clearTimeout(this.retry); this.retry = null;
    try { this.socket?.terminate(); } catch { /* ok */ }
    const gen = ++this.gen;
    this.openedAt = Date.now(); this.lastFrame = this.openedAt;
    let ws;
    try { ws = new WebSocket(URL_WS, { headers: { 'User-Agent': UA }, handshakeTimeout: 10000 }); } catch { this.dropped(gen, -1); return; }
    this.socket = ws;
    ws.on('open', () => {
      if (gen !== this.gen) return;
      // O token nunca vai na URL: a autenticação é o primeiro quadro (aqui, o MAC).
      this.send({ type: 'auth', mode: 'device', token: 'device', mac: this.license.mac, installationId: this.license.installationId,
        build: BUILD, appVersion, launchId: this.launchId, model: `${OS_NAME} Desktop`, osMajor: Math.min(100, parseInt(os.release(), 10) || 0) });
    });
    ws.on('message', (data) => { if (gen === this.gen) this.handle(gen, String(data)); });
    ws.on('ping', () => { this.lastFrame = Date.now(); });
    ws.on('close', (code) => this.dropped(gen, code));
    ws.on('error', () => this.dropped(gen, -1));
    if (!this.tick) this.tick = setInterval(() => this.watch(), 5000);
  }

  watch() {
    if (!this.running) return;
    const gen = this.gen; const now = Date.now();
    if (this.online) {
      if (now - this.lastFrame > DEAD_MS) { this.dropped(gen, -2); return; }
      if (now - this.lastBeat >= BEAT_MS) { this.lastBeat = now; this.send({ type: 'heartbeat' }); }
    } else if (this.socket && !this.retry && now - this.openedAt > AUTH_MS) this.dropped(gen, -3);
  }

  handle(gen, text) {
    let msg; try { msg = JSON.parse(text); } catch { return; }
    this.lastFrame = Date.now();
    switch (msg.type) {
      case 'ready':
        this.failures = 0; this.lastBeat = this.lastFrame;
        if (!this.online) { this.online = true; this.listener.onLink(true); }
        break;
      case 'command-ready': this.send({ type: 'commands-get' }); break;
      case 'check-status': this.listener.onHint(String(msg.topic || ''), String(msg.scope || ''), msg.providerId ? String(msg.providerId) : '', msg.message ? String(msg.message) : ''); break;
      case 'remote-commands': if (Array.isArray(msg.commands) && msg.commands.length) this.listener.onCommands(msg.commands); break;
      case 'action-result': case 'action-error': {
        if (msg.action !== 'ack') break;
        const cb = this.acks.get(msg.commandId); if (!cb) break;
        this.acks.delete(msg.commandId); cb(msg.type === 'action-result'); break;
      }
      default: break; // heartbeat-ack, pong
    }
  }

  dropped(gen, code) {
    if (gen !== this.gen) return;
    this.gen++;
    try { this.socket?.terminate(); } catch { /* ok */ }
    this.socket = null;
    if (!this.running) return;
    const was = this.online; this.online = false;
    if (was) this.listener.onLink(false);
    this.failAcks();
    this.failures++;
    let pause = 5000 + rand(10000);
    if (this.failures > 2) pause = 20000 + rand(20000);
    if (this.failures > 5) pause = 60000 + rand(60000);
    if (code === 1008) { this.listener.onHint('session', 'targeted', '', ''); pause = 90000 + rand(60000); }
    else if (was) pause = 1000 + rand(3000);
    this.retry = setTimeout(() => this.open(), pause);
  }
}
