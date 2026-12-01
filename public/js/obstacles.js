// Препятствия. Каждое — класс с общим интерфейсом:
//   x0, x1                      — границы по миру (для отсечения)
//   collide(bx, by, r, t, camX) — столкновение с птичкой
//   force?(bx, by, t)           — доп. ускорение по вертикали (ветер)
//   draw(c, cx, t, W, camX)     — отрисовка (cx — целая камера)
// Всё движение зависит только от t (время забега) или camX (функция от t),
// поэтому у всех игроков одинаково. Генераторы — в track.js.
import { GROUND_Y, CEIL_Y, ACTIVATE_AHEAD } from './config.js';
import { PAL, pixelLine } from './gfx.js';
import { hash } from './rng.js';

export function circleRect(cx, cy, r, x, y, w, h) {
  const nx = Math.max(x, Math.min(cx, x + w));
  const ny = Math.max(y, Math.min(cy, y + h));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

const smooth = (e) => e * e * (3 - 2 * e);

// ---------- Рисовалки ----------
function drawPost(c, x, w, y0, y1, capAtBottom) {
  const h = y1 - y0;
  if (h <= 0) return;
  c.fillStyle = PAL.outline;
  c.fillRect(x, y0, w, h);
  c.fillStyle = PAL.wood;
  c.fillRect(x + 1, y0, w - 2, h);
  c.fillStyle = PAL.woodLight;
  c.fillRect(x + 2, y0, 2, h);
  c.fillStyle = PAL.woodDark;
  c.fillRect(x + w - 4, y0, 2, h);
  const third = Math.floor(w / 3);
  c.fillRect(x + third + 1, y0, 1, h);
  c.fillRect(x + 2 * third + 1, y0, 1, h);
  // поперечные доски
  for (let y = capAtBottom ? y1 - 18 : y0 + 12; capAtBottom ? y > y0 : y < y1; y += capAtBottom ? -22 : 22) {
    c.fillStyle = PAL.outline;
    c.fillRect(x + 1, y, w - 2, 1);
    c.fillStyle = PAL.woodLight;
    c.fillRect(x + 1, y + 1, w - 2, 2);
    c.fillStyle = PAL.outline;
    c.fillRect(x + 1, y + 3, w - 2, 1);
  }
  // шляпка у края зазора
  const capH = 6;
  const cy = capAtBottom ? y1 - capH : y0;
  c.fillStyle = PAL.outline;
  c.fillRect(x - 2, cy, w + 4, capH);
  c.fillStyle = PAL.woodLight;
  c.fillRect(x - 1, cy + 1, w + 2, capH - 2);
  c.fillStyle = PAL.wood;
  c.fillRect(x - 1, cy + capH - 3, w + 2, 2);
  c.fillStyle = PAL.outline;
  c.fillRect(x + 2, cy + 2, 1, 1);
  c.fillRect(x + w - 3, cy + 2, 1, 1);
}

// Лес: ствол дерева. Нижний — пень со срезом, верхний — обломанный ствол с веточками.
const BARK = { o: PAL.outline, b: '#7a5230', l: '#9a6b3e', d: '#553619', cut: '#e0c48a', ring: '#b8925a', n: '#2f7a45', nl: '#4a9a55' };
function drawTrunk(c, x, w, y0, y1, capAtBottom) {
  const h = y1 - y0;
  if (h <= 0) return;
  c.fillStyle = BARK.o;
  c.fillRect(x, y0, w, h);
  c.fillStyle = BARK.b;
  c.fillRect(x + 1, y0, w - 2, h);
  c.fillStyle = BARK.l;
  c.fillRect(x + 2, y0, 2, h);
  c.fillStyle = BARK.d;
  c.fillRect(x + w - 4, y0, 2, h);
  // трещинки коры
  for (let y = y0 + 3; y < y1 - 3; y += 7) {
    const k = Math.floor(hash(x * 0.37 + y) * (w - 8));
    c.fillRect(x + 4 + k, y, 1, 4);
  }
  // веточки с хвоей (подальше от зазора, только у верхнего ствола)
  if (capAtBottom) {
    for (let y = y1 - 30, side = 0; y > y0 + 6; y -= 26, side ^= 1) {
      // сучок торчит на 5 px, на конце — пучок хвои
      const bx = side ? x + w : x - 5;
      c.fillStyle = BARK.o;
      c.fillRect(bx, y, 5, 3);
      c.fillStyle = BARK.l;
      c.fillRect(bx, y + 1, 5, 1);
      const nx = side ? bx + 2 : bx - 3;
      c.fillStyle = BARK.o;
      c.fillRect(nx - 1, y - 4, 8, 5);
      c.fillStyle = BARK.n;
      c.fillRect(nx, y - 3, 6, 3);
      c.fillStyle = BARK.nl;
      c.fillRect(nx + 1, y - 3, 3, 1);
    }
  }
  if (capAtBottom) {
    // обломанный конец: зубцы
    c.fillStyle = BARK.o;
    c.fillRect(x, y1 - 3, w, 3);
    c.fillStyle = BARK.cut;
    for (let i = 1; i < w - 1; i++) {
      const tooth = (i * 5) % 7 < 3 ? 2 : 0;
      c.fillRect(x + i, y1 - 3, 1, 1 + tooth % 3);
    }
    c.fillStyle = BARK.o;
    for (let i = 1; i < w - 1; i++) if ((i * 5) % 7 < 3) c.fillRect(x + i, y1, 1, 1);
  } else {
    // срез пня с кольцами
    c.fillStyle = BARK.o;
    c.fillRect(x - 2, y0, w + 4, 6);
    c.fillStyle = BARK.cut;
    c.fillRect(x - 1, y0 + 1, w + 2, 3);
    c.fillStyle = BARK.ring;
    c.fillRect(x + 3, y0 + 2, w - 6, 1);
    c.fillStyle = BARK.d;
    c.fillRect(x + (w >> 1) - 1, y0 + 2, 2, 1);
    c.fillStyle = BARK.b;
    c.fillRect(x - 1, y0 + 4, w + 2, 1);
  }
}

// Зима: ледяная колонна. Верхняя — с сосульками, нижняя — со снежной шапкой.
const ICE = { o: PAL.outline, b: '#a8d8f0', l: '#d6f1ff', d: '#6fb0d6', snow: '#ffffff', snowD: '#d8e6f2' };
function drawIce(c, x, w, y0, y1, capAtBottom) {
  const h = y1 - y0;
  if (h <= 0) return;
  c.fillStyle = ICE.o;
  c.fillRect(x, y0, w, h);
  c.fillStyle = ICE.b;
  c.fillRect(x + 1, y0, w - 2, h);
  c.fillStyle = ICE.l;
  c.fillRect(x + 2, y0, 2, h);
  c.fillStyle = ICE.d;
  c.fillRect(x + w - 4, y0, 2, h);
  // блики-трещинки
  c.fillStyle = '#ffffff';
  for (let y = y0 + 5; y < y1 - 6; y += 11) {
    const k = 5 + Math.floor(hash(x * 0.29 + y) * (w - 11));
    c.fillRect(x + k, y, 1, 1);
    c.fillRect(x + k + 1, y + 1, 1, 1);
    c.fillRect(x + k + 2, y + 2, 1, 1);
  }
  if (capAtBottom) {
    // ледяной край и сосульки (чуть короче, чем кажется — прощают касание)
    c.fillStyle = ICE.o;
    c.fillRect(x - 1, y1 - 4, w + 2, 4);
    c.fillStyle = ICE.l;
    c.fillRect(x, y1 - 3, w, 2);
    for (let ix = x + 1; ix < x + w - 1; ix += 4) {
      const len = 2 + Math.floor(hash(ix * 1.7) * 4);
      for (let k = 0; k < len; k++) {
        const wd = k < len - 1 ? 3 : 1;
        c.fillStyle = ICE.o;
        c.fillRect(ix - (wd >> 1), y1 + k, wd, 1);
        c.fillStyle = ICE.l;
        if (wd > 1) c.fillRect(ix, y1 + k, 1, 1);
      }
    }
  } else {
    // снежная шапка
    c.fillStyle = ICE.o;
    c.fillRect(x - 2, y0, w + 4, 6);
    c.fillRect(x + 2, y0 - 2, 7, 2);
    c.fillRect(x + w - 9, y0 - 1, 6, 1);
    c.fillStyle = ICE.snow;
    c.fillRect(x - 1, y0 + 1, w + 2, 3);
    c.fillRect(x + 3, y0 - 1, 5, 2);
    c.fillRect(x + w - 8, y0, 4, 1);
    c.fillStyle = ICE.snowD;
    c.fillRect(x - 1, y0 + 4, w + 2, 1);
  }
}

// зимой на брёвнах и блоках лежит снег
function drawSnowTop(c, x, y, w) {
  c.fillStyle = PAL.outline;
  c.fillRect(x + 1, y - 2, w - 2, 2);
  c.fillStyle = ICE.snow;
  c.fillRect(x + 2, y - 1, w - 4, 2);
  c.fillRect(x + 1, y + 1, 1, 1);
  c.fillRect(x + w - 2, y + 1, 1, 1);
}

// Ночной город: кирпичная башня со светящимися окнами и бетонным карнизом
const CITY = { o: '#141626', brick: '#7a3b2e', brickL: '#9a4e3c', mortar: '#5a2a20', win: '#ffd86b', winOff: '#2a2f4a', ledge: '#8a8fa3', ledgeL: '#b4b9c9' };
function drawTower(c, x, w, y0, y1, capAtBottom) {
  const h = y1 - y0;
  if (h <= 0) return;
  c.fillStyle = CITY.o;
  c.fillRect(x, y0, w, h);
  c.fillStyle = CITY.brick;
  c.fillRect(x + 1, y0, w - 2, h);
  c.fillStyle = CITY.brickL;
  c.fillRect(x + 1, y0, 2, h);
  // кладка
  c.fillStyle = CITY.mortar;
  for (let y = y0 + 2; y < y1; y += 4) {
    c.fillRect(x + 1, y, w - 2, 1);
    for (let bx = x + ((y >> 2) & 1 ? 3 : 6); bx < x + w - 1; bx += 6) c.fillRect(bx, y - 3, 1, 3);
  }
  // окна: светятся или нет — по хэшу (у всех одинаково)
  for (let y = y0 + 6; y < y1 - 10; y += 12) {
    for (let wx = x + 4; wx + 4 < x + w - 2; wx += 8) {
      c.fillStyle = CITY.o;
      c.fillRect(wx - 1, y - 1, 6, 7);
      c.fillStyle = hash(wx * 0.7 + y * 1.3) < 0.6 ? CITY.win : CITY.winOff;
      c.fillRect(wx, y, 4, 5);
    }
  }
  // бетонный карниз у края зазора
  const cy = capAtBottom ? y1 - 5 : y0;
  c.fillStyle = CITY.o;
  c.fillRect(x - 2, cy, w + 4, 5);
  c.fillStyle = CITY.ledge;
  c.fillRect(x - 1, cy + 1, w + 2, 3);
  c.fillStyle = CITY.ledgeL;
  c.fillRect(x - 1, cy + 1, w + 2, 1);
}

// Город: неоновый ящик (вместо сена)
function drawNeonBox(c, x, y, w, h) {
  c.fillStyle = CITY.o;
  c.fillRect(x, y, w, h);
  c.fillStyle = '#2b2f5a';
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = '#ff5fd2';
  c.fillRect(x + 2, y + 2, w - 4, 1);
  c.fillRect(x + 2, y + h - 3, w - 4, 1);
  c.fillRect(x + 2, y + 2, 1, h - 4);
  c.fillRect(x + w - 3, y + 2, 1, h - 4);
  c.fillStyle = '#5ff0ff';
  c.fillRect(x + (w >> 1) - 3, y + (h >> 1) - 1, 6, 2);
}

// Город: стальная балка (вместо бревна на качелях)
function drawGirder(c, x, y, w, h) {
  x = Math.round(x);
  y = Math.round(y);
  c.fillStyle = CITY.o;
  c.fillRect(x, y, w, h);
  c.fillStyle = '#c94a3a';
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = '#e8705c';
  c.fillRect(x + 1, y + 1, w - 2, 1);
  c.fillStyle = CITY.o;
  for (let i = x + 4; i < x + w - 3; i += 6) c.fillRect(i, y + 3, 2, h - 5);
}

// Космос: колонна из астероидного камня с кратерами
const ROCK = { o: '#120f22', b: '#6b6478', l: '#8d86a0', d: '#4a4458', crater: '#4a4458', craterL: '#a19bb3' };
function crater(c, x, y, r) {
  c.fillStyle = ROCK.craterL;
  c.fillRect(x - r, y + r - 1, r * 2, 1);
  c.fillStyle = ROCK.crater;
  c.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2);
  c.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
}
function drawRock(c, x, w, y0, y1, capAtBottom) {
  const h = y1 - y0;
  if (h <= 0) return;
  c.fillStyle = ROCK.o;
  c.fillRect(x, y0, w, h);
  c.fillStyle = ROCK.b;
  c.fillRect(x + 1, y0, w - 2, h);
  c.fillStyle = ROCK.l;
  c.fillRect(x + 1, y0, 3, h);
  c.fillStyle = ROCK.d;
  c.fillRect(x + w - 4, y0, 3, h);
  for (let y = y0 + 6; y < y1 - 6; y += 13) {
    const hh = hash(x * 0.53 + y);
    crater(c, x + 5 + Math.floor(hh * (w - 12)), y, hh < 0.5 ? 2 : 3);
  }
  // неровный каменный край у зазора
  const edge = capAtBottom ? y1 - 1 : y0;
  for (let i = 0; i < w; i += 3) {
    const bump = 1 + Math.floor(hash(x + i * 3.1) * 3);
    c.fillStyle = ROCK.o;
    c.fillRect(x + i, capAtBottom ? edge - bump - 1 : edge, 3, bump + 1);
    c.fillStyle = capAtBottom ? ROCK.d : ROCK.l;
    c.fillRect(x + i, capAtBottom ? edge - bump - 1 : edge + 1, 3, bump);
  }
}

// Космос: астероид (вместо сена)
function drawAsteroid(c, x, y, w, h) {
  c.fillStyle = ROCK.o;
  c.fillRect(x + 2, y, w - 4, h);
  c.fillRect(x, y + 2, w, h - 4);
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = ROCK.b;
  c.fillRect(x + 2, y + 1, w - 4, h - 2);
  c.fillRect(x + 1, y + 2, w - 2, h - 4);
  c.fillStyle = ROCK.l;
  c.fillRect(x + 2, y + 1, w - 6, 2);
  crater(c, x + (w >> 1) - 3, y + (h >> 1), 2);
  crater(c, x + w - 6, y + h - 4, 1);
}

// Космос: солнечная панель (вместо бревна)
function drawPanel(c, x, y, w, h) {
  x = Math.round(x);
  y = Math.round(y);
  c.fillStyle = ROCK.o;
  c.fillRect(x, y, w, h);
  c.fillStyle = '#2f5fd0';
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = '#7fb0ff';
  for (let i = x + 1; i < x + w - 1; i += 5) c.fillRect(i, y + 1, 1, h - 2);
  c.fillRect(x + 1, y + (h >> 1), w - 2, 1);
  c.fillStyle = '#d5dbe2';
  c.fillRect(x + (w >> 1) - 2, y - 1, 4, h + 2);
}

// Космос: метеор с огненным хвостом (вместо пчелы)
function drawMeteor(c, x, y, t) {
  const f = Math.floor(t * 12) & 1;
  c.fillStyle = '#ff8c1a';
  c.fillRect(x + 3, y - 1, 5 + f, 3);
  c.fillStyle = '#ffd23f';
  c.fillRect(x + 3, y, 7 + f * 2, 1);
  c.fillStyle = ROCK.o;
  c.fillRect(x - 4, y - 2, 8, 5);
  c.fillRect(x - 3, y - 3, 6, 7);
  c.fillStyle = ROCK.b;
  c.fillRect(x - 3, y - 2, 6, 5);
  c.fillStyle = ROCK.l;
  c.fillRect(x - 3, y - 2, 3, 1);
}

function drawPostThemed(theme, c, x, w, y0, y1, capAtBottom) {
  if (theme === 'space') drawRock(c, x, w, y0, y1, capAtBottom);
  else if (theme === 'city') drawTower(c, x, w, y0, y1, capAtBottom);
  else if (theme === 'winter') drawIce(c, x, w, y0, y1, capAtBottom);
  else if (theme === 'forest') drawTrunk(c, x, w, y0, y1, capAtBottom);
  else drawPost(c, x, w, y0, y1, capAtBottom);
}

// Лес: бревнышко со мхом (вместо тюка сена)
function drawMossLog(c, x, y, w, h) {
  c.fillStyle = PAL.outline;
  c.fillRect(x, y, w, h);
  c.fillStyle = PAL.log;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = PAL.logDark;
  for (let yy = y + 5; yy < y + h - 1; yy += 5) c.fillRect(x + 3, yy, w - 6, 1);
  c.fillStyle = BARK.cut;
  c.fillRect(x + 1, y + 1, 2, h - 2);
  c.fillStyle = BARK.ring;
  c.fillRect(x + 1, y + (h >> 1), 1, 1);
  // мох сверху
  c.fillStyle = '#4f9a3a';
  c.fillRect(x + 1, y + 1, w - 2, 2);
  c.fillStyle = '#7cc04f';
  for (let i = 2; i < w - 2; i += 3) c.fillRect(x + i, y + 1, 1, 1);
}

// Зима: ледяной блок со снегом сверху (вместо тюка сена)
function drawIceBlock(c, x, y, w, h) {
  c.fillStyle = PAL.outline;
  c.fillRect(x, y, w, h);
  c.fillStyle = ICE.b;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = ICE.l;
  c.fillRect(x + 1, y + 1, 2, h - 2);
  c.fillRect(x + 4, y + 3, 3, 1);
  c.fillStyle = ICE.d;
  c.fillRect(x + w - 3, y + 1, 2, h - 2);
  c.fillRect(x + 1, y + h - 2, w - 2, 1);
  c.fillStyle = ICE.snow;
  c.fillRect(x + 1, y + 1, w - 2, 2);
}

function drawBale(c, x, y, w, h, theme) {
  if (theme === 'space') return drawAsteroid(c, x, y, w, h);
  if (theme === 'city') return drawNeonBox(c, x, y, w, h);
  if (theme === 'winter') return drawIceBlock(c, x, y, w, h);
  if (theme === 'forest') return drawMossLog(c, x, y, w, h);
  c.fillStyle = PAL.outline;
  c.fillRect(x, y, w, h);
  c.fillStyle = PAL.hay;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = PAL.hayLight;
  c.fillRect(x + 1, y + 1, w - 2, 1);
  c.fillStyle = PAL.hayDark;
  for (let yy = y + 4; yy < y + h - 1; yy += 4) c.fillRect(x + 1, yy, w - 2, 1);
  c.fillStyle = PAL.twine;
  c.fillRect(x + Math.floor(w / 3), y + 1, 1, h - 2);
  c.fillRect(x + Math.floor((2 * w) / 3), y + 1, 1, h - 2);
}

function drawLog(c, x, y, w, h) {
  x = Math.round(x);
  y = Math.round(y);
  c.fillStyle = PAL.outline;
  c.fillRect(x, y, w, h);
  c.fillStyle = PAL.log;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = PAL.logDark;
  c.fillRect(x + 6, y + h - 3, w - 14, 1);
  c.fillRect(x + 12, y + 3, 8, 1);
  c.fillStyle = PAL.logLight;
  c.fillRect(x + 4, y + 1, w - 8, 1);
  c.fillRect(x + 1, y + 1, 3, h - 2);
  c.fillRect(x + w - 4, y + 1, 3, h - 2);
  c.fillStyle = PAL.logDark;
  c.fillRect(x + 2, y + 3, 1, h - 6);
  c.fillRect(x + w - 3, y + 3, 1, h - 6);
}

function drawBee(c, x, y, t) {
  const flap = Math.floor(t * 30) & 1;
  c.fillStyle = PAL.wing;
  if (flap) c.fillRect(x - 1, y - 5, 4, 2);
  else c.fillRect(x, y - 4, 2, 2);
  c.fillStyle = PAL.outline;
  c.fillRect(x - 4, y - 2, 8, 5);
  c.fillStyle = PAL.bee;
  c.fillRect(x - 3, y - 1, 6, 3);
  c.fillStyle = PAL.beeDark;
  c.fillRect(x - 1, y - 1, 1, 3);
  c.fillRect(x + 1, y - 1, 1, 3);
  c.fillRect(x + 4, y, 1, 1);
  c.fillStyle = '#ffffff';
  c.fillRect(x - 3, y - 1, 1, 1);
}

// маленький мухомор, стоит на (x, y) — y это верх поверхности
function drawMushroom(c, x, y) {
  c.fillStyle = PAL.outline;
  c.fillRect(x - 3, y - 6, 7, 4);
  c.fillRect(x - 1, y - 3, 3, 3);
  c.fillStyle = '#e63946';
  c.fillRect(x - 2, y - 5, 5, 2);
  c.fillStyle = '#ffffff';
  c.fillRect(x - 1, y - 5, 1, 1);
  c.fillRect(x + 1, y - 4, 1, 1);
  c.fillRect(x, y - 2, 1, 2);
}

// ---------- 1. Забор-столбы (верхний + нижний, зазор между ними) ----------
export class Pipe {
  constructor(x, w, top, bot) {
    Object.assign(this, { x, w, top, bot });
    this.x0 = x - 2;
    this.x1 = x + w + 2;
  }
  collide(bx, by, r) {
    return circleRect(bx, by, r, this.x, -200, this.w, this.top + 200) ||
      circleRect(bx, by, r, this.x, this.bot, this.w, 400);
  }
  draw(c, cx) {
    const sx = this.x - cx;
    drawPostThemed(this.theme, c, sx, this.w, -2, Math.round(this.top), true);
    drawPostThemed(this.theme, c, sx, this.w, Math.round(this.bot), GROUND_Y, false);
  }
}

// ---------- 2. Сено: качается вверх-вниз (одиночный тюк или «ворота») ----------
export class Bale {
  constructor(o) {
    Object.assign(this, o); // x, w, h, cy, amp, freq, phase, gate, gap
    this.x0 = this.x;
    this.x1 = this.x + this.w;
  }
  center(t) {
    return this.cy + this.amp * Math.sin(this.freq * t + this.phase);
  }
  collide(bx, by, r, t) {
    const c = this.center(t);
    if (this.gate) {
      return circleRect(bx, by, r, this.x, -200, this.w, c - this.gap / 2 + 200) ||
        circleRect(bx, by, r, this.x, c + this.gap / 2, this.w, 400);
    }
    return circleRect(bx, by, r, this.x, c - this.h / 2, this.w, this.h);
  }
  draw(c, cx, t) {
    const sx = this.x - cx;
    const cc = Math.round(this.center(t));
    if (!this.gate) {
      const top = cc - (this.h >> 1);
      // в лесу висит на лиане, в космосе — просто парит
      c.fillStyle = this.theme === 'forest' ? '#4f9a3a' : PAL.rope;
      if (this.theme !== 'space') c.fillRect(sx + (this.w >> 1), 0, 1, top);
      drawBale(c, sx, top, this.w, this.h, this.theme);
      if (this.theme === 'forest') drawMushroom(c, sx + this.w - 6, top);
      return;
    }
    const top = cc - (this.gap >> 1), bot = cc + (this.gap >> 1);
    for (let y = top - 16; y > -16; y -= 16) drawBale(c, sx, y, this.w, 16, this.theme);
    for (let y = bot; y < GROUND_Y; y += 16) drawBale(c, sx, y, this.w, 16, this.theme);
    if (this.theme === 'forest') drawMushroom(c, sx + 5, bot);
  }
}

// ---------- 3. Качели-бревно на верёвках (+ иногда столбик снизу) ----------
export class Swing {
  constructor(o) {
    Object.assign(this, o); // px, py, L, A, freq, phase, lw, lh, post
    const ext = this.L * Math.sin(this.A) + this.lw / 2 + 2;
    this.x0 = this.px - ext;
    this.x1 = this.px + ext;
    if (this.post) {
      this.x0 = Math.min(this.x0, this.post.x);
      this.x1 = Math.max(this.x1, this.post.x + this.post.w);
    }
  }
  logPos(t) {
    const th = this.A * Math.sin(this.freq * t + this.phase);
    return [this.px + this.L * Math.sin(th), this.py + this.L * Math.cos(th)];
  }
  collide(bx, by, r, t) {
    const [lx, ly] = this.logPos(t);
    if (circleRect(bx, by, r, lx - this.lw / 2, ly - this.lh / 2, this.lw, this.lh)) return true;
    const p = this.post;
    return !!p && circleRect(bx, by, r, p.x, p.top, p.w, 400);
  }
  draw(c, cx, t) {
    const [lx, ly] = this.logPos(t);
    const x = Math.round(lx - cx), y = Math.round(ly), px = Math.round(this.px - cx);
    c.fillStyle = PAL.rope;
    pixelLine(c, px - 12, this.py, x - 12, y - 3);
    pixelLine(c, px + 12, this.py, x + 12, y - 3);
    if (this.theme === 'space') drawPanel(c, x - this.lw / 2, y - this.lh / 2, this.lw, this.lh);
    else if (this.theme === 'city') drawGirder(c, x - this.lw / 2, y - this.lh / 2, this.lw, this.lh);
    else drawLog(c, x - this.lw / 2, y - this.lh / 2, this.lw, this.lh);
    if (this.theme === 'winter') drawSnowTop(c, Math.round(x - this.lw / 2), Math.round(y - this.lh / 2), this.lw);
    if (this.post) drawPostThemed(this.theme, c, this.post.x - cx, this.post.w, Math.round(this.post.top), GROUND_Y, false);
  }
}

// ---------- 4. Пчёлы: летят навстречу или пересекают путь сверху/снизу ----------
export class Bees {
  constructor(o) {
    Object.assign(this, o); // bx, fx, fy, dx, ys[], wob, phase
    this.x0 = this.bx - 600;
    this.x1 = this.bx + 30;
  }
  pos(i, camX) {
    const s = Math.max(0, camX + ACTIVATE_AHEAD - this.bx);
    return [
      this.bx + this.fx * s + i * this.dx,
      this.ys[i] + this.fy * s + this.wob * Math.sin(s * 0.05 + this.phase + i * 1.3),
    ];
  }
  collide(bx, by, r, t, camX) {
    for (let i = 0; i < this.ys.length; i++) {
      const [x, y] = this.pos(i, camX);
      if (circleRect(bx, by, r, x - 3, y - 2, 6, 4)) return true;
    }
    return false;
  }
  draw(c, cx, t, W, camX) {
    for (let i = 0; i < this.ys.length; i++) {
      const [x, y] = this.pos(i, camX);
      const sx = Math.round(x - cx), sy = Math.round(y);
      if (sx < -10 || sx > W + 10 || sy < -10 || sy > 190) continue;
      if (this.theme === 'space') drawMeteor(c, sx, sy, t + i * 0.1);
      else drawBee(c, sx, sy, t + i * 0.03);
    }
  }
}

// ---------- 5. Пещера: волнистые пол и потолок ----------
const ICE_CAVE = {
  dirt: '#7d9fbd', dirtDark: '#5f7f9c', dirtLight: '#b4d0e6',
  grass: '#ffffff', grassDark: '#d8e6f2', grassLight: '#ffffff',
};

const CITY_CAVE = {
  dirt: '#3a3f58', dirtDark: '#262a3d', dirtLight: '#ffd86b',
  grass: '#8a8fa3', grassDark: '#5c6178', grassLight: '#b4b9c9',
};

const SPACE_CAVE = {
  dirt: '#4a3f63', dirtDark: '#33294a', dirtLight: '#5ff0ff', // светящиеся кристаллы
  grass: '#9d8fc4', grassDark: '#6f6295', grassLight: '#d6ccff',
};

export class Cave {
  constructor(o) {
    Object.assign(this, o); // x, len, gap, c0, a1, k1, p1, a2, k2, p2, ramp
    this.x0 = this.x;
    this.x1 = this.x + this.len;
    this.lo = CEIL_Y + this.gap / 2 + 6;
    this.hi = GROUND_Y - this.gap / 2 - 6;
  }
  center(wx) {
    const u = wx - this.x;
    const c = this.c0 +
      this.a1 * (Math.sin(this.k1 * u + this.p1) - Math.sin(this.p1)) +
      this.a2 * (Math.sin(this.k2 * u + this.p2) - Math.sin(this.p2));
    return Math.min(this.hi, Math.max(this.lo, c));
  }
  bounds(wx) {
    const u = wx - this.x;
    if (u < 0 || u > this.len) return null;
    const e = smooth(Math.min(1, Math.min(u, this.len - u) / this.ramp));
    const c = this.center(wx);
    const top0 = CEIL_Y - 6;
    return [top0 + (c - this.gap / 2 - top0) * e, GROUND_Y + (c + this.gap / 2 - GROUND_Y) * e];
  }
  collide(bx, by, r) {
    const rr = r * 0.8;
    for (const dx of [-rr, 0, rr]) {
      const b = this.bounds(bx + dx);
      if (b && (by - rr < b[0] || by + rr > b[1])) return true;
    }
    return false;
  }
  draw(c, cx, t, W) {
    // зимой — ледяная пещера в снегу, в городе — бетонная
    const P = { winter: ICE_CAVE, city: CITY_CAVE, space: SPACE_CAVE }[this.theme] || PAL;
    let wx = Math.max(this.x, cx);
    if (wx & 1) wx--;
    const end = Math.min(this.x + this.len, cx + W + 2);
    for (; wx < end; wx += 2) {
      const b = this.bounds(wx + 1);
      if (!b) continue;
      const sx = wx - cx;
      const top = Math.round(b[0]), bot = Math.round(b[1]);
      const h = hash(wx);
      if (top > 0) {
        c.fillStyle = P.dirt;
        c.fillRect(sx, 0, 2, top);
        c.fillStyle = P.dirtDark;
        c.fillRect(sx, top - 2, 2, 2);
        if (h < 0.15 && top > 12) {
          c.fillStyle = P.dirtLight;
          c.fillRect(sx, 2 + Math.floor(h * 997) % (top - 8), 2, 2);
        }
        if (h > 0.8) {
          c.fillStyle = P.grassDark;
          c.fillRect(sx, top, 1, 1 + Math.floor(h * 31) % 4);
        }
      }
      if (bot < GROUND_Y) {
        c.fillStyle = P.dirt;
        c.fillRect(sx, bot, 2, GROUND_Y - bot);
        c.fillStyle = P.grass;
        c.fillRect(sx, bot, 2, 2);
        c.fillStyle = P.grassDark;
        c.fillRect(sx, bot + 2, 2, 1);
        if (h < 0.15 && GROUND_Y - bot > 12) {
          c.fillStyle = P.dirtLight;
          c.fillRect(sx, bot + 5 + Math.floor(h * 997) % (GROUND_Y - bot - 8), 2, 2);
        }
        if (h > 0.85) {
          c.fillStyle = P.grassLight;
          c.fillRect(sx, bot - 1, 1, 1);
        }
      }
    }
  }
}

// ---------- 6. Вентилятор: поддувает вверх (dir -1) или вниз (dir +1) ----------
export class Fan {
  constructor(o) {
    Object.assign(this, o); // x, w, dir, strength, pipe {x,w,top,bot}
    this.x0 = this.x;
    this.x1 = this.x + this.w;
  }
  force(bx) {
    return bx >= this.x && bx <= this.x + this.w ? this.dir * this.strength : 0;
  }
  box() {
    return this.dir < 0 ? [this.x + 2, GROUND_Y - 12, 24, 12] : [this.x + 2, 0, 24, 12];
  }
  collide(bx, by, r) {
    const b = this.box(), p = this.pipe;
    return circleRect(bx, by, r, b[0], b[1], b[2], b[3]) ||
      circleRect(bx, by, r, p.x, -200, p.w, p.top + 200) ||
      circleRect(bx, by, r, p.x, p.bot, p.w, 400);
  }
  draw(c, cx, t) {
    // потоки воздуха
    const lane = GROUND_Y - CEIL_Y;
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 16; i++) {
      const lx = this.x + 3 + ((i * 37) % (this.w - 6));
      const off = (i * 53 + t * 150) % lane;
      const ly = this.dir < 0 ? GROUND_Y - off : CEIL_Y + off;
      c.fillRect(Math.round(lx - cx), Math.round(ly), 1, 7);
    }
    const p = this.pipe;
    drawPost(c, p.x - cx, p.w, -2, Math.round(p.top), true);
    drawPost(c, p.x - cx, p.w, Math.round(p.bot), GROUND_Y, false);
    // корпус
    const [bx, by, bw, bh] = this.box();
    const sx = bx - cx;
    c.fillStyle = PAL.outline;
    c.fillRect(sx, by, bw, bh);
    c.fillStyle = PAL.metal;
    c.fillRect(sx + 1, by + 1, bw - 2, bh - 2);
    c.fillStyle = PAL.metalDark;
    for (let k = sx + 3; k < sx + bw - 2; k += 3) c.fillRect(k, by + 3, 1, bh - 6);
    c.fillStyle = PAL.metalLight;
    c.fillRect(sx + 1, by + 1, bw - 2, 1);
    // лопасти
    const bl = [20, 12, 4, 12][Math.floor(t * 24) & 3];
    const face = this.dir < 0 ? by - 2 : by + bh;
    c.fillStyle = PAL.metalLight;
    c.fillRect(sx + bw / 2 - bl / 2, face, bl, 2);
    c.fillStyle = PAL.outline;
    c.fillRect(sx + bw / 2 - 1, face, 2, 2);
  }
}
