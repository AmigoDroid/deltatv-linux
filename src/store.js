// Armazenamento local simples (JSON em ~/.config/DeltaTV/state.json), gravação atômica.
import fs from 'node:fs';
import path from 'node:path';

export class Store {
  constructor(dir) {
    this.file = path.join(dir, 'state.json');
    try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { this.data = {}; }
  }
  get(key, fallback) { return this.data[key] ?? fallback; }
  set(key, value) { this.data[key] = value; this.flush(); }
  remove(...keys) { for (const k of keys) delete this.data[k]; this.flush(); }
  clear() { this.data = {}; this.flush(); }
  flush() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}
