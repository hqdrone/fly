// Пиксельная графика, нарисованная кодом: палитра, спрайты, пиксельный текст.

export const PAL = {
  outline: '#2b1d14',
  wood: '#a86b32', woodLight: '#d39a55', woodDark: '#6e4320',
  hay: '#e8c547', hayDark: '#c49a2a', hayLight: '#f7e08a', twine: '#a0522d',
  dirt: '#7a4a24', dirtDark: '#5a3418', dirtLight: '#9c6634',
  grass: '#6cc04a', grassDark: '#3f8f3a', grassLight: '#8ad65e',
  coin: '#ffd23f', coinDark: '#b8860b', coinLight: '#fff6a0',
  metal: '#9aa3ad', metalDark: '#5c6470', metalLight: '#d5dbe2',
  log: '#8b5a2b', logLight: '#c8955a', logDark: '#5b3716', rope: '#e3d3a3',
  bee: '#ffd23f', beeDark: '#1d1d1d', wing: '#e8f6ff',
};

export const BIRD_COLORS = ['#e63946', '#ff8c1a', '#ffd23f', '#5cc93b', '#3a86ff', '#9b5de5', '#ff70a6', '#f1f1f1'];

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// amt > 0 — светлее, amt < 0 — темнее
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function fillCircle(c, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    c.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
  }
}

export function pixelLine(c, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n), 1, 1);
}

// ---------- Пиксельный текст ----------
// Рисуем системным шрифтом и «бинаризуем» альфу: получаются чёткие пиксели
// для любых букв (включая кириллицу), плюс обводка. Результат кешируется.
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const textCache = new Map();

export function pixelText(text, size, color = '#ffffff', outline = PAL.outline) {
  const key = `${text}|${size}|${color}|${outline}`;
  let img = textCache.get(key);
  if (img) return img;
  if (textCache.size > 400) textCache.clear();

  const font = `900 ${size}px ${FONT}`;
  const meas = makeCanvas(1, 1).getContext('2d');
  meas.font = font;
  const w = Math.ceil(meas.measureText(text).width) + 4;
  const h = Math.ceil(size * 1.3) + 4;
  const src = makeCanvas(w, h);
  const sc = src.getContext('2d', { willReadFrequently: true });
  sc.font = font;
  sc.textBaseline = 'alphabetic';
  sc.fillStyle = '#000';
  sc.fillText(text, 2, Math.round(size * 0.95) + 2);
  const sd = sc.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = sd[i * 4 + 3] > 110 ? 1 : 0;

  const ow = w + 2, oh = h + 2;
  img = makeCanvas(ow, oh);
  const oc = img.getContext('2d');
  const od = oc.createImageData(ow, oh);
  const fc = hexToRgb(color), lc = outline ? hexToRgb(outline) : null;
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const sx = x - 1, sy = y - 1;
      let col = null;
      if (at(sx, sy)) col = fc;
      else if (lc && (at(sx - 1, sy) || at(sx + 1, sy) || at(sx, sy - 1) || at(sx, sy + 1) ||
        at(sx - 1, sy - 1) || at(sx + 1, sy + 1) || at(sx + 1, sy - 1) || at(sx - 1, sy + 1))) col = lc;
      if (col) {
        const i = (y * ow + x) * 4;
        od.data[i] = col[0];
        od.data[i + 1] = col[1];
        od.data[i + 2] = col[2];
        od.data[i + 3] = 255;
      }
    }
  }
  oc.putImageData(od, 0, 0);
  textCache.set(key, img);
  return img;
}

// align: 'left' | 'center' | 'right'; y — верх текста
export function drawText(c, text, x, y, size, color, outline = PAL.outline, align = 'center') {
  const img = pixelText(text, size, color, outline);
  const dx = align === 'center' ? x - img.width / 2 : align === 'right' ? x - img.width : x;
  c.drawImage(img, Math.round(dx), Math.round(y));
  return img;
}

// ---------- Монетка ----------
export function drawCoin(c, x, y, t) {
  const f = Math.floor(t * 8 + x * 0.05) & 3;
  const w = [8, 6, 2, 6][f];
  const sx = Math.round(x - w / 2), sy = Math.round(y - 4);
  c.fillStyle = PAL.coinDark;
  if (w > 2) {
    c.fillRect(sx + 1, sy, w - 2, 8);
    c.fillRect(sx, sy + 1, w, 6);
    c.fillStyle = PAL.coin;
    c.fillRect(sx + 1, sy + 1, w - 2, 6);
    c.fillStyle = PAL.coinLight;
    c.fillRect(sx + 1, sy + 2, 1, 3);
    if (w === 8) {
      c.fillStyle = PAL.coinDark;
      c.fillRect(sx + 4, sy + 2, 1, 4);
    }
  } else {
    c.fillRect(sx, sy, 2, 8);
    c.fillStyle = PAL.coin;
    c.fillRect(sx, sy + 1, 2, 6);
  }
}

// ---------- Сердечко ----------
const HEART = [
  '.ooo.ooo.',
  'orwrorrro',
  'orwrrrrro',
  'orrrrrrro',
  '.orrrrro.',
  '..orrro..',
  '...oro...',
  '....o....',
];
const heartCache = {};

// full: true — красное, false — пустое (серое)
export function getHeart(full = true) {
  const key = full ? 'f' : 'e';
  if (heartCache[key]) return heartCache[key];
  const pal = full ? { o: PAL.outline, r: '#ff3b55', w: '#ffc2cb' } : { o: PAL.outline, r: '#6b5a5a', w: '#7d6b6b' };
  const cv = makeCanvas(9, 8);
  const c = cv.getContext('2d');
  HEART.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    c.fillStyle = pal[ch];
    c.fillRect(x, y, 1, 1);
  }));
  heartCache[key] = cv;
  return cv;
}

// ---------- Бонусы ----------
// 9×9 пикселей, обводка дорисовывается автоматически
const BONUS_ART = {
  shield: { pal: { b: '#7fd8ff', w: '#ffffff', d: '#3fa9e0' }, map: [
    '..bbbbb..', '.bwwbbbb.', 'bwbbbbbbb', 'bwbbbbbbb', 'bbbbbbbbb', 'bbbbbbbbd', 'bbbbbbbbd', '.bbbbbdd.', '..ddddd..'] },
  magnet: { pal: { g: '#d5dbe2', r: '#e63946', l: '#ff7a85' }, map: [
    'ggg...ggg', 'ggg...ggg', 'rlr...rlr', 'rlr...rlr', 'rlr...rlr', 'rlrr.rrlr', '.rlllllr.', '..rrrrr..', '.........'] },
  slow: { pal: { w: '#ffffff', k: '#2b1d14', r: '#e63946' }, map: [
    '..wwwww..', '.wwwkwww.', 'wwwwkwwww', 'wwwwkwwww', 'wwwwkkkww', 'wwwwwwwww', 'wwwwwwwww', '.wwwwwww.', '..wwrww..'] },
  ghost: { pal: { w: '#f4f4ff', k: '#2b1d14', s: '#c9c9e8' }, map: [
    '..wwwww..', '.wwwwwww.', 'wwkwwwkww', 'wwkwwwkww', 'wwwwwwwww', 'wwwwwwwws', 'wwwwwwwss', 'wwwwwwwss', 'w.ws.sw.s'] },
  small: { pal: { y: '#ffd23f', k: '#2b1d14', o: '#ff8c1a', l: '#fff6a0' }, map: [
    '.........', '.........', '..yyyy...', '.yyyykyo.', '.yyyyyyoo', '.ylllyy..', '..yyyy...', '.........', '.........'] },
  double: { pal: { c: '#b8860b', y: '#ffd23f', k: '#2b1d14' }, map: [
    '..ccccc..', '.cyyyyyc.', 'cyykkkyyc', 'cyyyyykyc', 'cyyykkyyc', 'cyykyyyyc', 'cyykkkkyc', '.cyyyyyc.', '..ccccc..'] },
  // пакость на трассе: грозовая тучка с молнией
  prank: { pal: { g: '#8a93a6', w: '#d5dbe2', y: '#ffd23f' }, map: [
    '..ggg....', '.gwwwgg..', 'gwwwwwwg.', 'gwwwwwwwg', '.ggggggg.', '...yy....', '..yy.....', '...yy....', '..y......'] },
  // значки пакостей, которые прислали тебе
  cloud: { pal: { w: '#c4cad6', b: '#3a86ff' }, map: [
    '.........', '..www....', '.wwwwww..', 'wwwwwwww.', 'wwwwwwwww', '.wwwwwww.', '.b..b..b.', '..b..b...', '.........'] },
  wind: { pal: { w: '#bff3ff' }, map: [
    '...www...', '...www...', '...www...', '.wwwwwww.', '..wwwww..', '...www...', '....w....', '.........', '.........'] },
};
const bonusCache = {};

export function getBonusIcon(kind) {
  if (bonusCache[kind]) return bonusCache[kind];
  const art = BONUS_ART[kind];
  const cv = makeCanvas(11, 11);
  const c = cv.getContext('2d');
  const filled = (x, y) => art.map[y]?.[x] && art.map[y][x] !== '.';
  c.fillStyle = PAL.outline;
  for (let y = -1; y <= 9; y++) {
    for (let x = -1; x <= 9; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) c.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  art.map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    c.fillStyle = art.pal[ch];
    c.fillRect(x + 1, y + 1, 1, 1);
  }));
  bonusCache[kind] = cv;
  return cv;
}

// бонус на трассе: значок в мыльном пузыре, покачивается
export function drawBonus(c, kind, x, y, t) {
  const by = Math.round(y + Math.sin(t * 4 + x * 0.1) * 2);
  x = Math.round(x);
  c.globalAlpha = 0.35;
  c.fillStyle = '#e8f8ff';
  fillCircle(c, x, by, 9);
  c.globalAlpha = 1;
  c.fillStyle = '#ffffff';
  c.fillRect(x - 6, by - 5, 2, 1);
  c.fillRect(x - 7, by - 4, 1, 2);
  c.drawImage(getBonusIcon(kind), x - 5, by - 5);
}

// большая тучка-пакость с недовольными глазками (рисуется один раз)
let bigCloud = null;
export function getBigCloud() {
  if (bigCloud) return bigCloud;
  const cv = makeCanvas(120, 66);
  const c = cv.getContext('2d');
  const puffs = [[30, 38, 22], [58, 28, 27], [88, 36, 23], [104, 46, 14], [16, 48, 14], [60, 46, 18]];
  c.fillStyle = PAL.outline;
  for (const [x, y, r] of puffs) fillCircle(c, x, y, r + 1);
  c.fillStyle = '#8a93a6';
  for (const [x, y, r] of puffs) fillCircle(c, x, y, r);
  c.fillStyle = '#b4bccb';
  for (const [x, y, r] of puffs) fillCircle(c, x - 2, y - 3, r - 4);
  c.fillStyle = '#d5dbe2';
  fillCircle(c, 52, 18, 8);
  fillCircle(c, 26, 30, 6);
  // глазки и бровки
  c.fillStyle = PAL.outline;
  c.fillRect(46, 36, 4, 5);
  c.fillRect(66, 36, 4, 5);
  c.fillRect(44, 32, 6, 1);
  c.fillRect(66, 32, 6, 1);
  c.fillRect(55, 46, 6, 1);
  c.fillStyle = '#ffffff';
  c.fillRect(46, 36, 1, 1);
  c.fillRect(66, 36, 1, 1);
  bigCloud = cv;
  return cv;
}

// ---------- Птичка ----------
// o — обводка, b — тело, d — тень/крыло, l — светлое брюшко,
// w — белок глаза, p — зрачок, k — клюв
export const BIRD_BODY = [
  '......ooooo.......',
  '....oobbbbboo.....',
  '...obbbbbbwwwo....',
  '..obbbbbbwwwpwo...',
  '..obbbbbbwwwppo...',
  '.obbbbbbbbwwwoooo.',
  '.obbbbbbbbbbokkkko',
  'obbbbbbbbbbbbokkko',
  'obllllbbbbbbbooo..',
  '.olllllbbbbbbo....',
  '..ollllllbbbo.....',
  '...ooooooooo......',
];

// Кадры крыла: вверх, середина, вниз. Цикл взмаха: 0,1,2,1
export const WINGS = [
  { y: 1, rows: ['.oo....', 'oddo...', 'odddoo.', 'odddddo', '.oooooo'] },
  { y: 5, rows: ['ooooooo', 'odddddo', '.ooooo.'] },
  { y: 6, rows: ['.ooooo.', 'odddddo', 'oddddo.', 'oddoo..', '.oo....'] },
];
export const WING_CYCLE = [0, 1, 2, 1];

// ---------- Наряды ----------
// Пиксели поверх птички. x, y — где левый верхний угол рисунка в координатах спрайта птички
// (голова сверху на x 8…12, y 2; глаз — x 11…15, y 4…7). outline — дорисовать обводку.
const SKIN_ART = {
  bow: { x: 4, y: 0, outline: true, pal: { p: '#ff70a6', k: '#d63c80' }, map: ['pp.pp', 'ppkpp', 'pp.pp'] },
  cap: { x: 7, y: -1, outline: true, pal: { r: '#e63946', l: '#ff7a85', v: '#b02a35' }, map: ['..rrr....', '.rlrrr...', 'rrrrrrvvv'] },
  glasses: { x: 6, y: 4, outline: false, pal: { s: '#111111', k: '#111111', w: '#9fd8ff' }, map: ['sssskkkkk', '....kwkkk', '....kkkkk', '.....kkk.'] },
  party: { x: 8, y: -4, outline: true, pal: { p: '#ff70a6', b: '#5aa9ff', w: '#ffffff' }, map: ['..w..', '..p..', '.pbp.', '.bpb.', 'pbpbp', 'bpbpb'] },
  crown: { x: 7, y: -2, outline: true, pal: { y: '#ffd23f', d: '#e0a800', r: '#e63946' }, map: ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yrdyrdy'] },
};
const skinCache = {};

// { img, x, y } или null — картинка наряда и где её рисовать относительно спрайта
export function getSkin(id) {
  if (id in skinCache) return skinCache[id];
  const art = SKIN_ART[id];
  if (!art) return (skinCache[id] = null);
  const w = art.map[0].length, h = art.map.length;
  const cv = makeCanvas(w + 2, h + 2);
  const c = cv.getContext('2d');
  const filled = (x, y) => art.map[y]?.[x] && art.map[y][x] !== '.';
  if (art.outline) {
    c.fillStyle = PAL.outline;
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        if (filled(x, y)) continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) c.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }
  art.map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    c.fillStyle = art.pal[ch];
    c.fillRect(x + 1, y + 1, 1, 1);
  }));
  return (skinCache[id] = { img: cv, x: art.x + 2 - 1, y: art.y + 2 - 1 }); // +2 — отступ спрайта, −1 — обводка
}

const birdCache = new Map();

export function birdPalette(color) {
  return {
    o: PAL.outline, b: color, d: shade(color, -0.3), l: shade(color, 0.45),
    w: '#ffffff', p: '#111111', k: '#ff9f1c',
  };
}

export function getBirdFrames(color) {
  let frames = birdCache.get(color);
  if (frames) return frames;
  const pal = birdPalette(color);
  frames = WINGS.map((wing) =>
    [false, true].map((blink) => {
      const grid = BIRD_BODY.map((r) => r.split(''));
      if (blink) {
        for (let y = 2; y <= 4; y++) {
          for (let x = 0; x < grid[y].length; x++) {
            if (grid[y][x] === 'w' || grid[y][x] === 'p') grid[y][x] = y === 3 ? 'o' : 'b';
          }
        }
      }
      wing.rows.forEach((row, j) => {
        [...row].forEach((ch, i) => {
          const yy = wing.y + j, xx = 2 + i;
          if (ch !== '.' && grid[yy]) grid[yy][xx] = ch;
        });
      });
      const cv = makeCanvas(22, 16);
      const c = cv.getContext('2d');
      grid.forEach((row, y) =>
        row.forEach((ch, x) => {
          if (ch === '.') return;
          c.fillStyle = pal[ch];
          c.fillRect(x + 2, y + 2, 1, 1);
        })
      );
      return cv;
    })
  );
  birdCache.set(color, frames);
  return frames;
}
