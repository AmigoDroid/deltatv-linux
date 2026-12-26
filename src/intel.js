// Regras de reconhecimento portadas do app Android/Roku: o nome da categoria diz o que ela é.
const C = (n) => n >>> 0; // cores ARGB como número sem sinal (0xFFRRGGBB)
const rule = (key, name, color, ord, pats, logoNames = []) => ({ key, name, color: C(color), ord, pats, logoNames });
const chan = (key, name, color, ord, maxN, anyOf, noneOf, regional) => ({ key, name, color: C(color), ord, maxN, anyOf, noneOf, regional });

export const adult = ['adulto', 'adultos', 'adult', 'adults', 'xxx', 'erotico', 'erotica', 'erotic', 'sexo', 'sexy', 'sensual', 'porn', 'porno', 'hentai', 'playboy', '18', '18 plus', 'sem censura'];

export const brands = [
  rule('netflix', 'Netflix', 0xFFB81D24, 10, ['netflix'], ['netflix']),
  rule('disney', 'Disney+', 0xFF1B44B8, 20, ['disney plus', 'disneyplus', 'disney'], ['disney plus']),
  rule('prime', 'Prime Video', 0xFF0A7BA8, 30, ['prime video', 'primevideo', 'amazon prime', 'amazon'], ['amazon prime video', 'prime video']),
  rule('max', 'Max', 0xFF4B2A9C, 40, ['hbo max', 'hbomax', 'max originals', 'hbo', 'max'], ['max', 'hbo max']),
  rule('apple', 'Apple TV+', 0xFF2E2E36, 50, ['apple tv plus', 'appletv plus', 'apple tv', 'appletv', 'apple'], ['apple tv plus', 'apple tv']),
  rule('globoplay', 'Globoplay', 0xFFC8402B, 60, ['globoplay', 'globo play', 'globo'], ['globoplay']),
  rule('paramount', 'Paramount+', 0xFF0A4FD6, 70, ['paramount plus', 'paramountplus', 'paramount'], ['paramount plus']),
  rule('star', 'Star+', 0xFF3B2A8F, 80, ['star plus', 'starplus', 'star originals', 'star original'], ['star plus']),
  rule('discovery', 'Discovery+', 0xFF1F4BD8, 90, ['discovery plus', 'discoveryplus', 'discovery'], ['discovery plus']),
  rule('crunchyroll', 'Crunchyroll', 0xFFD9641A, 100, ['crunchyroll', 'crunchy roll'], ['crunchyroll']),
  rule('telecine', 'Telecine', 0xFFB32130, 110, ['telecine'], ['telecine', 'telecine amazon channel']),
  rule('claro', 'Claro', 0xFFC8202B, 120, ['claro video', 'clarovideo', 'claro tv plus', 'claro'], ['claro video', 'claro tv plus']),
  rule('looke', 'Looke', 0xFF7A2B8F, 130, ['looke'], ['looke']),
  rule('pluto', 'Pluto TV', 0xFF2E2E5E, 140, ['pluto tv', 'pluto'], ['pluto tv']),
  rule('tubi', 'Tubi', 0xFFD2491A, 150, ['tubi'], ['tubi']),
  rule('marvel', 'Marvel', 0xFFB5171F, 160, ['marvel studios', 'marvel', 'mcu']),
  rule('dc', 'DC', 0xFF1568B8, 170, ['dc comics', 'dc studios', 'dceu', 'dc']),
  rule('pixar', 'Pixar', 0xFF2C7FB8, 180, ['pixar']),
  rule('starwars', 'Star Wars', 0xFF2B2B33, 190, ['star wars', 'starwars']),
  rule('harrypotter', 'Harry Potter', 0xFF6B4A1E, 200, ['harry potter', 'wizarding world']),
  rule('warner', 'Warner', 0xFF1E4A9A, 210, ['warner bros', 'warner']),
  rule('dreamworks', 'DreamWorks', 0xFF1E5FA8, 220, ['dreamworks']),
  rule('bond', '007', 0xFF25252B, 230, ['james bond', '007']),
  rule('fastfurious', 'Velozes e Furiosos', 0xFF7A2A2A, 240, ['velozes e furiosos', 'velozes furiosos', 'fast and furious', 'fast furious']),
];

export const genres = [
  rule('lancamentos', 'Lançamentos', 0xFFD0472E, 10, ['lancamento', 'lancamentos', 'novidade', 'novidades', 'novo', 'novos', 'estreia', 'estreias', 'recem adicionados', 'recem adicionado', 'adicionados recentemente', 'em cartaz', 'new', 'recentes']),
  rule('emalta', 'Em alta', 0xFFC2185B, 20, ['top', 'top 10', 'top10', 'mais assistidos', 'mais assistido', 'mais vistos', 'populares', 'popular', 'em alta', 'trending', 'destaque', 'destaques', 'recomendados', 'recomendado']),
  rule('oscar', 'Premiados', 0xFFA07A1A, 30, ['oscar', 'oscars', 'premiados', 'premiado', 'indicados ao oscar']),
  rule('anime', 'Animes', 0xFFD9534F, 90, ['anime', 'animes', 'shounen', 'shonen']),
  rule('kids', 'Infantil', 0xFF1F9E8A, 80, ['infantil', 'infantis', 'kids', 'kid', 'crianca', 'criancas', 'desenho', 'desenhos', 'cartoon', 'cartoons']),
  rule('animacao', 'Animação', 0xFF2E86C1, 100, ['animacao', 'animacoes', 'animation', 'animados', 'animado']),
  rule('dorama', 'Doramas', 0xFFC0508A, 160, ['dorama', 'doramas', 'k drama', 'kdrama', 'kdramas', 'coreano', 'coreanos', 'coreana', 'coreanas', 'asiatico', 'asiaticos', 'asiatica', 'asiaticas']),
  rule('novela', 'Novelas', 0xFFB5543C, 170, ['novela', 'novelas', 'folhetim']),
  rule('romance', 'Romance', 0xFFC2456E, 130, ['romance', 'romances', 'romantico', 'romanticos', 'romantica', 'romanticas']),
  rule('terror', 'Terror', 0xFF5E1F2B, 60, ['terror', 'horror', 'sobrenatural']),
  rule('suspense', 'Suspense', 0xFF3E4A63, 140, ['suspense', 'thriller', 'misterio', 'policial', 'crime', 'crimes', 'detetive']),
  rule('ficcao', 'Ficção', 0xFF5B3FC4, 70, ['ficcao', 'ficcao cientifica', 'sci fi', 'scifi', 'super heroi', 'super herois', 'superheroi', 'superherois', 'herois']),
  rule('fantasia', 'Fantasia', 0xFF7B4FA8, 150, ['fantasia', 'fantasy', 'fantastico']),
  rule('acao', 'Ação', 0xFFB5502A, 40, ['acao', 'action', 'luta', 'lutas', 'artes marciais']),
  rule('aventura', 'Aventura', 0xFF2F7D4E, 110, ['aventura', 'aventuras', 'adventure']),
  rule('comedia', 'Comédia', 0xFFC49A1A, 50, ['comedia', 'comedias', 'comedy', 'humor', 'stand up', 'standup', 'sitcom']),
  rule('drama', 'Drama', 0xFF4A5A9A, 120, ['drama', 'dramas', 'dramatico', 'dramaticos']),
  rule('documentario', 'Documentários', 0xFF3F7F8C, 180, ['documentario', 'documentarios', 'documentary', 'docs', 'biografia', 'biografias']),
  rule('guerra', 'Guerra', 0xFF5A6B3A, 190, ['guerra', 'war', 'militar']),
  rule('faroeste', 'Faroeste', 0xFF9A6B3A, 200, ['faroeste', 'western', 'bangue bangue']),
  rule('reality', 'Reality', 0xFFA0457A, 270, ['reality', 'realities']),
  rule('musical', 'Música e Shows', 0xFF8A3FA0, 210, ['musical', 'musicais', 'musica', 'musicas', 'show', 'shows', 'concerto', 'concertos']),
  rule('familia', 'Família', 0xFF3F9A6B, 220, ['familia', 'family', 'familiar']),
  rule('religioso', 'Religioso', 0xFF6A7FA0, 230, ['gospel', 'religioso', 'religiosos', 'religiosa', 'cristao', 'cristaos', 'cristianismo', 'evangelico', 'evangelicos', 'biblico', 'biblicos', 'catolico', 'catolicos']),
  rule('nacional', 'Nacionais', 0xFF2F8F4A, 240, ['nacional', 'nacionais', 'brasileiro', 'brasileiros', 'brasileira', 'brasileiras', 'brasil']),
  rule('classicos', 'Clássicos', 0xFF8A7A5A, 250, ['classico', 'classicos', 'classic', 'classics', 'cult', 'retro']),
  rule('esportes', 'Esportes', 0xFF2A8A5A, 260, ['esporte', 'esportes', 'sport', 'sports', 'futebol', 'ufc']),
  rule('uhd', '4K Ultra HD', 0xFF2A2A2A, 280, ['4k', 'uhd', 'ultra hd']),
  rule('dublado', 'Dublados', 0xFF3A6EA5, 290, ['dublado', 'dublados', 'dublada', 'dub']),
  rule('legendado', 'Legendados', 0xFF4A7A8A, 300, ['legendado', 'legendados', 'legendada', 'legendadas', 'leg']),
];

export const chanRules = [
  chan('globo', 'Globo', 0xFF1B5FB5, 10, 1, ['globo', 'tv mirante', 'mirante'], ['news', 'noticias', 'play', 'filmes', 'filme', 'rural', 'multishow', 'gnt', 'sportv', 'cinemas', 'comedy', 'universal', 'novelas'], true),
  chan('sbt', 'SBT', 0xFF2A7A3A, 20, 1, ['sbt'], [], true),
  chan('record', 'Record', 0xFFB32130, 30, 1, ['record', 'rede record', 'tv record', 'recordtv'], ['news'], true),
  chan('band', 'Band', 0xFF2A5A9A, 40, 1, ['band', 'bandeirantes', 'tv band'], ['sports', 'sport', 'news', 'kids', 'folia', 'music'], true),
  chan('redetv', 'RedeTV', 0xFF7A2A8A, 50, 1, ['redetv', 'rede tv'], [], true),
  chan('globonews', 'GloboNews', 0xFFB5171F, 60, 1, ['globonews', 'globo news'], [], false),
  chan('cnn', 'CNN Brasil', 0xFFA01A1A, 70, 1, ['cnn brasil', 'cnn'], ['international'], false),
  chan('sportv', 'SporTV', 0xFF1F7A4A, 80, 2, ['sportv'], [], false),
  chan('espn', 'ESPN', 0xFFB5171F, 90, 2, ['espn'], [], false),
  chan('premiere', 'Premiere', 0xFF1A6A3A, 100, 2, ['premiere'], [], false),
  chan('combate', 'Combate', 0xFFA32A2A, 110, 1, ['combate'], [], false),
  chan('tnt', 'TNT Sports', 0xFF2A4A9A, 120, 1, ['tnt sports', 'tntsports'], [], false),
  chan('caze', 'CazéTV', 0xFF1A8A5A, 130, 1, ['cazetv', 'caze tv'], [], false),
  chan('telecine', 'Telecine', 0xFFB32130, 140, 2, ['telecine'], [], false),
  chan('hbo', 'HBO', 0xFF4B2A9C, 150, 1, ['hbo'], ['max', 'plus'], false),
  chan('kids', 'Infantil', 0xFF1F9E8A, 160, 2, ['cartoon network', 'discovery kids', 'gloob', 'gloobinho', 'nickelodeon', 'nick jr', 'disney channel', 'disney junior'], [], false),
];

// ---------------- texto ----------------
const brackets = /\[[^\]]*\]/g;
const parens = /\([^)]*\)/g;
const noise = /\b(?:4k|uhd|fhd|hd|1080p|720p|480p|2160p|dublado|dublada|legendado|legendada|dub|leg|web-dl|webdl|webrip|bluray|brrip|hdrip|hdtv|x264|x265|h264|h265|hevc)\b/gi;
const trailingYear = /\s+(?:19|20)[0-9]{2}\s*$/;
const yearParen = /[(\[]((?:19|20)[0-9]{2})[)\]]/;
const yearLoose = /(?:^|[^0-9])((?:19|20)[0-9]{2})(?:[^0-9]|$)/;
const trimChars = (s, chars) => { let a = 0; let b = s.length; while (a < b && chars.includes(s[a])) a++; while (b > a && chars.includes(s[b - 1])) b--; return s.slice(a, b); };

/** "⭐ FILMES | Ação & Aventura +18" -> "filmes acao aventura plus 18" */
export function norm(s) {
  let out = '';
  for (const ch of String(s ?? '').normalize('NFD')) {
    if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) out += ch;
    else if (ch >= 'A' && ch <= 'Z') out += ch.toLowerCase();
    else if (ch === '+') out += ' plus ';
    else if (/\p{Mn}/u.test(ch)) { /* acento */ } else out += ' ';
  }
  return out.replace(/ +/g, ' ').trim();
}
export const canon = (s) => norm(s).replaceAll(' ', '');
export const hasAny = (padded, pats) => pats.some((p) => padded.includes(` ${p} `));
export function yearOf(s) { const a = yearParen.exec(s); if (a) return a[1]; const b = yearLoose.exec(s); return b ? b[1] : ''; }

/** "NF | Duna: Parte 2 (2024) [4K] LEG" -> "Duna: Parte 2" */
export function cleanTitle(s) {
  let t = String(s ?? '');
  if (t.includes('|')) t = t.slice(t.lastIndexOf('|') + 1);
  t = t.replace(brackets, ' ').replace(parens, ' ');
  if (!t.trim().includes(' ') && t.includes('.')) t = t.replaceAll('.', ' ');
  t = t.replace(noise, ' ').replace(trailingYear, '').replace(/\s+/g, ' ').trim();
  return trimChars(t, '-:., ');
}

/** Nome de pasta para exibir: sem emoji e sem o prefixo "FILMES |". */
export function folderName(group) {
  let g = [...String(group ?? '')].filter((c) => /[\p{L}\p{N}]/u.test(c) || ' |:-+&.,/()\'!?[]"$%#@_ªº'.includes(c)).join('').trim();
  let p = g.indexOf('|'); if (p < 0) p = g.indexOf(':');
  if (p >= 1 && p <= 12) {
    const head = g.slice(0, p).toLowerCase().trim();
    if (['canais', 'canal', 'filmes', 'filme', 'series', 'séries', 'serie', 'live', 'movies'].includes(head)) g = g.slice(p + 1);
  }
  g = trimChars(g.trim(), '|- ');
  return g || 'Outros';
}

// ---------------- categorias ----------------
const OTHER_COLOR = C(0xFF2A2F55);
export function classify(name, year) {
  const n = norm(name);
  const other = { type: 'other', key: '', label: '', color: OTHER_COLOR, ord: 9999 };
  if (!n) return other;
  const padded = ` ${n} `;
  if (hasAny(padded, adult)) return { ...other, type: 'adult' };
  for (const r of brands) if (hasAny(padded, r.pats)) return { type: 'brand', key: r.key, label: r.name, color: r.color, ord: r.ord };
  for (const r of genres) if (hasAny(padded, r.pats)) return { type: 'genre', key: r.key, label: r.name, color: r.color, ord: r.ord };
  if (year > 0 && (padded.includes(` ${year} `) || padded.includes(` ${year - 1} `))) { const r = genres[0]; return { type: 'genre', key: r.key, label: r.name, color: r.color, ord: r.ord }; }
  return other;
}
export const isAdultName = (padded) => hasAny(padded, adult) || hasAny(padded, ['adulta', 'adultas', 'adult swim', 'terror', 'horror']);

/** 1 = infantil declarado; 2 = animação (reserva); 0 = não. */
export function kidsTier(name) {
  const padded = ` ${norm(name)} `;
  if (isAdultName(padded)) return 0;
  if (hasAny(padded, ['infantil', 'infantis', 'infanto', 'infantojuvenil', 'kids', 'kid', 'crianca', 'criancas', 'desenho', 'desenhos', 'cartoon', 'cartoons', 'junior', 'baby', 'children', 'infancia'])) return 1;
  if (hasAny(padded, ['animacao', 'animacoes', 'animation', 'animados', 'pixar', 'dreamworks'])) return 2;
  return 0;
}

const kidsChannels = ['cartoon network', 'cartoonito', 'discovery kids', 'gloob', 'gloobinho', 'nickelodeon', 'nick jr', 'nickjr', 'nick junior', 'disney channel', 'disney junior', 'disney jr', 'disney xd', 'boomerang', 'tooncast', 'zoomoo', 'ratimbum', 'rat tim bum', 'baby tv', 'babytv', 'dreamworks', 'nick'];
export const kidsPrefilter = /cartoon|discovery kids|gloob|nick|disney|boomerang|tooncast|zoomoo|tim bum|ratimbum|baby|dreamworks/i;
export const chanPrefilter = /globo|mirante|sbt|record|band|redetv|rede tv|cnn|sportv|espn|premiere|combate|tnt sports|tntsports|caze|telecine|hbo|cartoon network|discovery kids|gloob|nickelodeon|nick jr|disney channel|disney junior/i;
export const isKidsChannel = (padded) => !isAdultName(padded) && hasAny(padded, kidsChannels);

// ---------------- canais ----------------
export const settings = { regionHints: ['ma', 'maranhao', 'mirante', 'sao luis', 'cocais', 'imperatriz', 'timon', 'bacabal', 'balsas'] };
export const skipChanCat = (n) => hasAny(` ${n} `, ['radio', 'radios', '24h', '24 horas', 'evento', 'eventos', 'jogos', 'jogo', 'ppv', 'agenda', 'filmes', 'series', 'vod']);
const qualityMarks = /\b(?:fhd|uhd|hd|sd|4k|h265|hevc|h264|1080p|720p|backup|reserva)\b/gi;

/** "[BR] GLOBO MA FHD H265" -> "GLOBO MA" */
export function chanName(raw) {
  let t = String(raw ?? '');
  if (t.includes('|')) t = t.slice(t.lastIndexOf('|') + 1);
  t = t.replace(brackets, ' ').replace(parens, ' ').replace(qualityMarks, ' ').replace(/\s+/g, ' ').trim();
  t = trimChars(t, '-:.,| ');
  return t || String(raw ?? '').trim();
}
/** Nome do canal para listas: mantém o que diferencia canais da mesma pasta, tira só prefixo e qualidade. */
export function liveName(raw) {
  let t = String(raw ?? '');
  if (t.includes('|')) t = t.slice(t.lastIndexOf('|') + 1);
  t = t.replace(qualityMarks, ' ').replace(/\s+/g, ' ').trim();
  t = trimChars(t, '-:.,| ');
  return t || String(raw ?? '').trim();
}
const variantMarks = /\b(?:fhd|uhd|hd|sd|4k|h265|hevc|h264|1080p|720p|backup|reserva|lento|alt|b2|b3)\b/g;
export const variantKey = (n) => n.replace(variantMarks, ' ').replace(/ +/g, ' ').trim();
export function chanScore(n) {
  const padded = ` ${n} `; let s = 0;
  if (hasAny(padded, settings.regionHints)) s += 100;
  s += padded.includes(' fhd ') ? 6 : padded.includes(' hd ') ? 5 : (padded.includes(' 4k ') || padded.includes(' uhd ')) ? 2 : 0;
  if (hasAny(padded, ['backup', 'reserva', 'lento', 'alt', 'b2', 'b3'])) s -= 4;
  return s;
}

// ---------------- eventos do dia ----------------
export function eventCatKind(n) {
  const padded = ` ${n} `;
  if (hasAny(padded, ['evento', 'eventos', 'jogos', 'jogo', 'jogos do dia', 'jogos de hoje', 'agenda', 'ppv', 'pay per view', 'ao vivo agora', 'eventos esportivos', 'live events'])) return 'strong';
  if (hasAny(padded, ['futebol', 'lutas', 'luta', 'ufc', 'mma', 'boxe', 'copa', 'libertadores', 'champions', 'brasileirao', 'nba', 'nfl', 'formula 1', 'f1', 'campeonato', 'campeonatos', 'esporte', 'esportes', 'sport', 'sports'])) return 'weak';
  return '';
}
const S = (key, label, color) => ({ key, label, color: C(color) });
export function sportOf(n, isVs) {
  const p = ` ${n} `;
  if (hasAny(p, ['ufc', 'mma', 'boxe', 'luta', 'lutas', 'combate', 'bellator', 'pfl', 'one championship', 'wwe', 'fight', 'fight night', 'card principal', 'main card'])) return S('fight', 'Luta', 0xFFA32A2A);
  if (hasAny(p, ['formula 1', 'f1', 'motogp', 'nascar', 'indycar', 'stock car', 'gp'])) return S('motor', 'Automobilismo', 0xFF8A5A1A);
  if (hasAny(p, ['nba', 'basquete', 'nbb'])) return S('basket', 'Basquete', 0xFFB5602A);
  if (hasAny(p, ['nfl', 'futebol americano'])) return S('nfl', 'Futebol americano', 0xFF2A5A9A);
  if (hasAny(p, ['tenis', 'atp', 'wta', 'roland garros', 'wimbledon', 'us open'])) return S('tennis', 'Tênis', 0xFF5A7A2A);
  if (hasAny(p, ['volei', 'volleyball'])) return S('volley', 'Vôlei', 0xFF2A7A8A);
  if (isVs || hasAny(p, ['futebol', 'brasileirao', 'serie a', 'serie b', 'copa', 'libertadores', 'champions', 'sul americana', 'premier league', 'la liga', 'bundesliga', 'paulistao', 'carioca', 'campeonato', 'eliminatorias', 'mundial', 'nations league'])) return S('football', 'Futebol', 0xFF1F7A4A);
  return S('event', 'Evento', 0xFF4B3A9E);
}
const reDate = /(?:^|[^0-9])([0-3]?[0-9])\/([01]?[0-9])(?:\/[0-9]{2,4})?(?:[^0-9]|$)/;
const reTime = /(?:^|[^0-9])([0-2]?[0-9])\s*[:hH]\s*([0-5][0-9])(?:[^0-9]|$)/;
const reHour = /(?:^|[^0-9])([0-2]?[0-9])\s*[hH](?:[^0-9a-zA-Z]|$)/;
const reVs = /\s+(?:x|vs\.?|versus)\s+/i;
const reDateStrip = /[0-3]?[0-9]\/[01]?[0-9](?:\/[0-9]{2,4})?/g;
const reTimeStrip = /[0-2]?[0-9]\s*[:hH]\s*[0-5][0-9]|[0-2]?[0-9]\s*[hH]\b/g;
const reLiveWords = /\b(?:fhd|uhd|hd|sd|4k|1080p|720p|ao vivo|live)\b/gi;

/** "BRASILEIRÃO | Flamengo x Palmeiras - 21:30" -> evento do dia, ou null (outro dia, já acabou, não é evento). */
export function parseEvent(raw, day, month, nowMinutes) {
  const n = norm(raw); if (!n) return null;
  if (hasAny(` ${n} `, ['sem jogos', 'sem jogo', 'sem evento', 'sem eventos', 'nenhum evento', 'no event', 'no events', 'aguarde', 'em breve', 'fora do ar', 'off air', 'offline', 'teste'])) return null;
  const dm = reDate.exec(raw);
  if (dm) { const d = parseInt(dm[1], 10) || 0; const mo = parseInt(dm[2], 10) || 0; if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && (d !== day || mo !== month)) return null; }
  let minutes = -1;
  const tm = reTime.exec(raw);
  if (tm) { const hh = parseInt(tm[1], 10); if (hh <= 23) minutes = hh * 60 + (parseInt(tm[2], 10) || 0); }
  else { const hm = reHour.exec(raw); if (hm) { const hh = parseInt(hm[1], 10); if (hh <= 23) minutes = hh * 60; } }
  let live = false;
  if (minutes >= 0) { const diff = nowMinutes - minutes; if (diff > 180) return null; live = diff >= 0; }
  const parts = raw.split(reVs);
  const vs = parts.length >= 2 && norm(parts[0]).length >= 3 && norm(parts[1]).length >= 3;
  const sport = sportOf(n, vs);
  let t = raw; let league = '';
  if (t.includes('|')) { league = chanName(t.slice(0, t.indexOf('|'))); t = t.slice(t.lastIndexOf('|') + 1); }
  t = t.replace(brackets, ' ').replace(parens, ' ').replace(reDateStrip, ' ').replace(reTimeStrip, ' ').replace(reLiveWords, ' ').replace(new RegExp(reVs.source, 'gi'), ' x ');
  t = trimChars(t.replace(/\s+/g, ' ').trim(), '-:.,|/ ');
  if (norm(t).length < 3) return null;
  return { title: t, league, minutes, live, sport, vs };
}
export const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const channelLabels = [
  ['sportv', 'SporTV'], ['espn', 'ESPN'], ['premiere', 'Premiere'], ['combate', 'Combate'], ['tnt ?sports?', 'TNT Sports'], ['tnt', 'TNT'],
  ['caz[eé] ?tv', 'CazéTV'], ['globoplay', 'Globoplay'], ['ge ?tv', 'GE TV'], ['globo', 'Globo'], ['band ?sports?', 'BandSports'], ['band', 'Band'],
  ['record', 'Record'], ['sbt', 'SBT'], ['prime video', 'Prime Video'], ['paramount', 'Paramount+'], ['disney', 'Disney+'], ['dazn', 'DAZN'],
  ['n ?sports', 'NSports'], ['xsports', 'XSports'], ['goat', 'GOAT'], ['hbo ?max', 'HBO Max'], ['ufc fight ?pass', 'UFC Fight Pass'],
].map(([rx, name]) => [new RegExp(`(?:^|[^a-z0-9])(?:${rx})(?:\\s*([1-9]))?(?![a-z0-9]|[:h][0-5][0-9])`, 'i'), name]);

/** Emissora citada no texto: "PPV | PREMIERE 2 HD" -> "Premiere 2". */
export function channelLabel(text) {
  if (!text) return '';
  for (const [rx, name] of channelLabels) { const m = rx.exec(text); if (m) return m[1] ? `${name} ${m[1]}` : name; }
  return '';
}
const channelPrefix = /^\s*(?:sportv|espn|premiere|combate|tnt sports|tnt|caz[eé] ?tv|globo|band ?sports|band|record|sbt|prime video|paramount\+?|disney\+?|dazn)(?:\s*[1-9](?![0-9:hH]))?(?:\s+(?:fhd|hd|sd|4k))?\s*[:\-–]\s*/i;
export function dropChannelPrefix(title) { const t = title.replace(channelPrefix, ''); return t.length < 3 ? title : t; }

export const itemId = (type, o) => String((type === 'series' ? o.series_id : o.stream_id) ?? '');
export const itemArt = (type, o) => {
  const a = type === 'series' ? o.cover : o.stream_icon;
  if (/^http/.test(a || '')) return a;
  return /^http/.test(o.cover || '') ? o.cover : '';
};
