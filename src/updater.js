// Atualização do app pela Loja Delta TV (sistema "linux"). Ao abrir (no máximo a cada 30 min) pergunta se há versão nova;
// "Agora não" só é perguntado de novo depois de 6 h. O servidor também fica sabendo a versão deste app (painel da revenda).
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { ApiError } from './license.js';

const PLATFORM = { linux: 'linux', win32: 'windows', darwin: 'macos' }[process.platform] || 'linux';
const run = (cmd, args) => new Promise((ok, fail) => execFile(cmd, args, { encoding: 'utf8', timeout: 20000 }, (e, out) => (e ? fail(e) : ok(out.trim()))));
export const parts = (v) => String(v || '').trim().replace(/^v/i, '').split(/[-+~\s]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
export function compare(a, b) { const x = parts(a); const y = parts(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; }

const isDeb = (file) => { const b = Buffer.alloc(7); const fd = fs.openSync(file, 'r'); fs.readSync(fd, b, 0, 7, 0); fs.closeSync(fd); return b.toString('latin1') === '!<arch>'; };

export class Updater {
  /** ask(latest): mostra a pergunta; devolve false se não dá agora (vídeo tocando, outro aviso). */
  constructor({ store, license, version, dir, ask }) { Object.assign(this, { store, license, version, ask }); this.dir = path.join(dir, 'atualizacao'); this.last = 0; this.waiting = null; this.latest = null; this.ctl = null; }

  async check(force = false) {
    if (this.checking) return { text: '' };
    if (!force && Date.now() - this.last < 30 * 60_000) return { text: '' };
    this.checking = true; this.last = Date.now();
    try {
      const q = new URLSearchParams({ platform: PLATFORM, version: this.version, mac: this.license.mac, installationId: this.license.installationId });
      const r = await this.license.raw(`/app-update?${q}`, null, null, 15000);
      if (!r.updateAvailable || !r.latest?.downloadUrl) return { text: `Você já está na versão mais nova (${this.version}).` };
      const asked = this.store.get('update_asked', null);
      if (!force && asked?.v === r.latest.version && Date.now() - asked.at < 6 * 3600_000) return { text: '' };
      this.waiting = r.latest; this.pump(); return { text: '' };
    } catch { return { text: 'Não foi possível consultar agora. Tente de novo em instantes.' }; }
    finally { this.checking = false; }
  }
  /** Mostra a pergunta que estava esperando o vídeo acabar. */
  pump() {
    if (!this.waiting || !this.ask(this.waiting)) return false;
    this.latest = this.waiting; this.waiting = null; this.store.set('update_asked', { v: this.latest.version, at: Date.now() }); return true;
  }
  cancel() { this.ctl?.abort(); }

  /** Baixa e confere: tem que ser o pacote do Delta TV, do processador deste computador e mais novo que este. */
  async download(progress) {
    const url = String(this.latest?.downloadUrl || '');
    if (!/^https:\/\//.test(url) && !process.env.DELTATV_API) throw new ApiError('O endereço da atualização não é seguro (https). Baixe pela Loja Delta TV.');
    this.cancel(); const ctl = this.ctl = new AbortController();
    fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
    const file = path.join(this.dir, 'deltatv.deb');
    let idle; const alive = () => { clearTimeout(idle); idle = setTimeout(() => ctl.abort(new Error('mudo')), 30000); }; // 30 s sem receber nada = a internet caiu
    try {
      alive(); const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) throw new ApiError(`O servidor não entregou o arquivo (código ${res.status}).`);
      const total = Number(res.headers.get('content-length')) || 0; let done = 0; let told = 0;
      const out = fs.createWriteStream(file);
      for await (const c of res.body) { alive(); done += c.length; if (!out.write(c)) await new Promise((ok) => out.once('drain', ok)); if (done - told > 512 * 1024) { told = done; progress(done, total); } }
      await new Promise((ok, fail) => out.end((e) => (e ? fail(e) : ok()))); progress(done, total);
      if (total && done !== total) throw new ApiError('O download veio incompleto. Tente de novo.');
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (ctl.signal.aborted && ctl.signal.reason?.message !== 'mudo') throw new ApiError('cancelado', 0);
      throw new ApiError('A internet caiu durante o download. Tente de novo.');
    } finally { clearTimeout(idle); }
    if (PLATFORM !== 'linux' || !isDeb(file)) throw new ApiError('O arquivo publicado não é um pacote .deb. Baixe a versão nova pela Loja Delta TV.');
    let name = ''; let version = ''; let arch = '';
    try { [name, version, arch] = await Promise.all(['Package', 'Version', 'Architecture'].map((f) => run('dpkg-deb', ['-f', file, f]))); }
    catch { throw new ApiError('Não foi possível conferir o pacote baixado. Baixe a versão nova pela Loja Delta TV.'); }
    if (!/delta-?tv/i.test(name)) throw new ApiError('O arquivo baixado não é o Delta TV. Por segurança ele não foi aberto. Avise o suporte.');
    const mine = { x64: 'amd64', arm64: 'arm64' }[process.arch]; if (mine && arch !== mine && arch !== 'all') throw new ApiError(`O pacote publicado é para outro tipo de computador (${arch}).`);
    if (compare(version, this.version) <= 0) throw new ApiError(`O arquivo publicado é a versão ${version}, que não é mais nova que a sua (${this.version}). Avise o suporte.`);
    this.file = file; return { version };
  }
  /** Instala pedindo a senha do computador numa janela do sistema (pkexec). O app reabre sozinho depois. */
  install() {
    return new Promise((ok, fail) => {
      const cmd = process.env.DELTATV_PKEXEC || 'pkexec'; // o teste automático troca o pkexec por um comando sem senha
      const p = spawn(cmd, ['/usr/bin/env', 'DEBIAN_FRONTEND=noninteractive', 'apt-get', 'install', '-y', '--allow-downgrades', this.file], { stdio: ['ignore', 'pipe', 'pipe'] });
      let log = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { log = `${log}${d}`.slice(-4000); });
      p.on('error', () => fail(new ApiError(`Este sistema não tem a janela de senha para instalar. Abra o terminal e digite:\nsudo apt install ${this.file}`)));
      p.on('close', (code) => {
        if (code === 0) return ok(true);
        if (code === 126) return fail(new ApiError('A instalação precisa da senha do computador. Tente de novo e digite a senha quando o sistema pedir.'));
        if (code === 127) return fail(new ApiError(`O sistema não deixou instalar por aqui. Abra o terminal e digite:\nsudo apt install ${this.file}`));
        console.error('[atualização]', log);
        fail(new ApiError(/lock|unattended/i.test(log) ? 'O sistema está instalando outra coisa agora. Espere um pouco e tente de novo.' : `A instalação falhou. Abra o terminal e digite:\nsudo apt install ${this.file}`));
      });
    });
  }
}
