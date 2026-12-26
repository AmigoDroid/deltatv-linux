# Delta TV para Linux (Ubuntu/Debian)

App em Electron. Dados do usuário em `~/.config/DeltaTV` (não se perdem ao atualizar).

- **Rodar:** `npm ci` e `npm start`
- **Gerar o instalador:** `npm run deb` → `out/deltatv_<versão>_amd64.deb` (já leva o conversor de vídeo ffmpeg)
- **Instalar:** `sudo apt install ./deltatv_<versão>_amd64.deb`

## Lançar uma versão nova
1. Suba `version` em `package.json` e envie para `main`: o GitHub gera o `.deb` em **Releases**.
2. Publique o `.deb` na Loja, sistema **Linux**, com **o mesmo número**. Os computadores com 1.5.0 ou mais novo avisam e se atualizam
   sozinhos (o sistema pede a senha do computador).

## 1.5.0: paridade com o Android
- **Renovação do pacote** pelo app (planos, Pix/InfinitePay) e **"Cobrar na TV"**. Nenhum aviso aparece por cima de um vídeo.
- **Tema da revenda**: nome, logo em caixa de tamanho fixo, fundo com efeitos, cores e cursor. Guardado no computador; só baixa quando a
  versão muda e troca na hora pelo canal em tempo real. No CSS use sempre as variáveis (`var(--accent)`...), nunca cor fixa.
- **Atualização pelo app** (`src/updater.js`): baixa, confere o pacote, instala e reabre.
- **Player**: ajuste da imagem (Z), áudio, legendas e velocidade (A), posição do canal na pasta.
- Terminou um episódio: "Continuar assistindo" passa para o próximo. Cada série aparece uma vez só.
- Avançar em MKV: tempo, som e legenda ficam certos (a conversão começa num quadro-chave, antes do ponto pedido).

## Teste automático
`npm i --no-save playwright-core`, depois `xvfb-run node test/teste.mjs <pasta com os vídeos> <pasta das fotos> [/opt/DeltaTV/deltatv]`
(vídeos: v4k.mp4, v.mp4, v.mkv, live.ts, poster.jpg, logo.png, fundo.jpg e, para a atualização, novo.deb).
