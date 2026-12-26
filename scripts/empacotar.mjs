// Gera o instalador .deb: node scripts/empacotar.mjs [versão]
// Usa o Electron já instalado (npm ci) e o conversor de vídeo (ffmpeg) do pacote ffmpeg-static. Sai em out/.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..'); const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = process.argv[2] || pkg.version; const arch = { x64: 'amd64', arm64: 'arm64' }[process.arch];
const stage = path.join(root, 'out', 'deb'); const app = path.join(stage, 'opt', 'DeltaTV'); const res = path.join(app, 'resources');
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });
const put = (file, text, mode = 0o644) => { const f = path.join(stage, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, { mode }); fs.chmodSync(f, mode); };
fs.rmSync(stage, { recursive: true, force: true }); fs.mkdirSync(app, { recursive: true });

fs.cpSync(path.join(root, 'node_modules/electron/dist'), app, { recursive: true });
fs.renameSync(path.join(app, 'electron'), path.join(app, 'deltatv')); fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
for (const l of fs.readdirSync(path.join(app, 'locales'))) if (!/^(pt-BR|en-US)\.pak$/.test(l)) fs.rmSync(path.join(app, 'locales', l));

// o app: só o código e as bibliotecas que ele usa rodando
const target = path.join(res, 'app'); fs.cpSync(path.join(root, 'src'), path.join(target, 'src'), { recursive: true });
fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version, main: pkg.main, type: pkg.type }, null, 2));
const need = new Set(); const walk = (name) => { if (need.has(name)) return; need.add(name); const p = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8')); Object.keys(p.dependencies || {}).forEach(walk); };
Object.keys(pkg.dependencies).forEach(walk);
for (const n of need) fs.cpSync(path.join(root, 'node_modules', n), path.join(target, 'node_modules', n), { recursive: true });

const ff = path.join(root, 'node_modules/ffmpeg-static/ffmpeg'); if (!fs.existsSync(ff)) throw new Error('faltou o ffmpeg: rode "npm ci"');
fs.mkdirSync(path.join(res, 'ffmpeg')); fs.copyFileSync(ff, path.join(res, 'ffmpeg/ffmpeg')); fs.chmodSync(path.join(res, 'ffmpeg/ffmpeg'), 0o755);
const lic = path.join(root, 'node_modules/ffmpeg-static/ffmpeg.LICENSE'); if (fs.existsSync(lic)) fs.copyFileSync(lic, path.join(res, 'ffmpeg/LICENSE'));

put('usr/share/applications/deltatv.desktop', `[Desktop Entry]\nName=Delta TV\nComment=Canais, filmes e séries\nExec=/opt/DeltaTV/deltatv %U\nIcon=deltatv\nTerminal=false\nType=Application\nCategories=AudioVideo;Video;TV;Player;\nStartupWMClass=DeltaTV\n`);
fs.mkdirSync(path.join(stage, 'usr/share/icons/hicolor/512x512/apps'), { recursive: true }); fs.copyFileSync(path.join(root, 'src/renderer/icon.png'), path.join(stage, 'usr/share/icons/hicolor/512x512/apps/deltatv.png'));
fs.mkdirSync(path.join(stage, 'usr/bin'), { recursive: true }); fs.symlinkSync('/opt/DeltaTV/deltatv', path.join(stage, 'usr/bin/deltatv'));

const size = Number(execFileSync('du', ['-sk', stage], { encoding: 'utf8' }).split('\t')[0]);
// Conflicts/Replaces: nomes possíveis de um pacote antigo do Delta TV, que sai sozinho ao instalar este (os dados do usuário ficam em ~/.config/DeltaTV)
put('DEBIAN/control', `Package: deltatv\nVersion: ${version}\nArchitecture: ${arch}\nMaintainer: DeltaTV <suporte@deltatv.com.br>\nInstalled-Size: ${size}\nDepends: libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0 | libatspi2.0-0t64, libuuid1, libasound2 | libasound2t64, libgbm1\nRecommends: pkexec | policykit-1\nConflicts: delta-tv, deltatv-linux, delta-tv-linux, deltatv-desktop\nReplaces: delta-tv, deltatv-linux, delta-tv-linux, deltatv-desktop\nSection: video\nPriority: optional\nHomepage: https://loja.deltatv.com.br\nDescription: Delta TV para Linux\n Reprodutor de canais, filmes e séries.\n`);
put('DEBIAN/postinst', `#!/bin/sh\nset -e\n# proteção do Chromium: o Ubuntu 24.04 bloqueia o modo sem este arquivo com dono root\nchown root:root /opt/DeltaTV/chrome-sandbox && chmod 4755 /opt/DeltaTV/chrome-sandbox\ncommand -v update-desktop-database >/dev/null && update-desktop-database -q /usr/share/applications || true\ncommand -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true\nexit 0\n`, 0o755);
run('chmod', '-R', 'u+rwX,go+rX,go-w', stage);
const deb = path.join(root, 'out', `deltatv_${version}_${arch}.deb`); run('dpkg-deb', '--root-owner-group', '-Zxz', '--build', stage, deb);
console.log(deb, `${(fs.statSync(deb).size / 1048576).toFixed(1)} MB`);
