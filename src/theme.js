// Tema da revenda ("Personalizar Sistema" no painel): nome, logo, imagem de fundo, cores e efeitos.
// Aqui fica a parte do disco e da rede; as contas da imagem e das cores são da tela (renderer/theme.js).
// O tema pronto (JSON, logo e fundo já com os efeitos) fica em ~/.config/DeltaTV/tema.json: o app abre com ele na hora,
// mesmo sem internet, e só baixa de novo quando a versão muda no servidor.
import fs from 'node:fs';
import path from 'node:path';

const MAX = 6_000_000;
const MIME = [[/^\x89PNG/, 'image/png'], [/^\xff\xd8\xff/, 'image/jpeg'], [/^RIFF....WEBP/s, 'image/webp']];

export class ThemeStore {
  constructor(dir, license) { this.file = path.join(dir, 'tema.json'); this.license = license; }
  load() { try { const t = JSON.parse(fs.readFileSync(this.file, 'utf8')); return typeof t.version === 'string' ? t : null; } catch { return null; } }
  save(t) {
    if (!t?.json) return this.reset();
    const tmp = `${this.file}.tmp`; fs.writeFileSync(tmp, JSON.stringify(t)); fs.renameSync(tmp, this.file);
  }
  reset() { try { fs.unlinkSync(this.file); } catch { /* já é o padrão */ } }

  /** Diz a versão guardada ao servidor; devolve null se é a mesma, ou { version, json, logo, background } com as imagens em data URL. */
  async fetch(have) {
    const r = await this.license.client(`/theme?v=${encodeURIComponent(have || '0')}`);
    const version = String(r.version || '');
    if (r.unchanged || !version || version === have || !/^[A-Za-z0-9-]{1,40}$/.test(version)) return null;
    const json = r.theme || null; const im = json?.images || {};
    // se a internet cair no meio, dá erro aqui e o tema anterior continua inteiro
    return { version, json, logo: im.logo ? await this.image(im.logo) : '', background: im.background ? await this.image(im.background) : '' };
  }
  async image(url) {
    if (!/^https?:\/\//.test(String(url))) throw new Error('endereço de imagem inválido');
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`imagem do tema: ${res.status}`);
    const parts = []; let n = 0;
    for await (const c of res.body) { n += c.length; if (n > MAX) throw new Error('imagem do tema grande demais'); parts.push(c); }
    const b = Buffer.concat(parts); const head = b.subarray(0, 16).toString('latin1');
    const type = MIME.find(([rx]) => rx.test(head))?.[1]; if (!type) throw new Error('imagem do tema inválida');
    return `data:${type};base64,${b.toString('base64')}`;
  }
}
