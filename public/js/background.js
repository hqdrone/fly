// Параллакс-фон. Слои рисуются один раз в offscreen-канвасы и потом повторяются.
// Новый мир = новый класс с теми же drawBack/drawGround (см. WORLDS внизу).
import { VIEW, GROUND_Y, WORLD } from './config.js';
import { worldAt } from './world.js';
import { makeCanvas, fillCircle, PAL } from './gfx.js';
import { mulberry32 } from './rng.js';

const TAU = Math.PI * 2;

class VillageSummer {
  constructor() {
    this.sky = this.makeSky();
    this.clouds = this.makeClouds();
    this.hills = this.makeHills();
    this.mid = this.makeMid();
    this.ground = this.makeGround();
  }

  makeSky() {
    const W = VIEW.W_MAX, H = VIEW.H;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    const cols = ['#4fa8e6', '#5db2ea', '#6dbdee', '#7fc7f1', '#92d1f4', '#a7dbf6', '#bde5f8', '#d3eefa'];
    const band = 20;
    for (let y = 0; y < H; y++) {
      const i = Math.min(cols.length - 1, Math.floor(y / band));
      c.fillStyle = cols[i];
      c.fillRect(0, y, W, 1);
      if (y % band >= band - 2 && i + 1 < cols.length) {
        c.fillStyle = cols[i + 1];
        for (let x = y & 1; x < W; x += 2) c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#ffe9a0';
    fillCircle(c, 262, 34, 14);
    c.fillStyle = '#fff7d1';
    fillCircle(c, 262, 34, 11);
    return cv;
  }

  makeClouds() {
    const TW = 480, H = 90;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(7);
    for (let k = 0; k < 6; k++) {
      const cx = Math.floor(r() * TW), cy = 16 + Math.floor(r() * 50), n = 3 + Math.floor(r() * 3);
      const puffs = [];
      for (let i = 0; i < n; i++) puffs.push([cx + Math.round((i - n / 2) * 9) + Math.floor(r() * 4), cy - Math.floor(r() * 6), 6 + Math.floor(r() * 6)]);
      for (const off of [-TW, 0, TW]) {
        c.fillStyle = '#d2e9f7';
        puffs.forEach(([x, y, rr]) => fillCircle(c, x + off, y + 2, rr));
        c.fillStyle = '#ffffff';
        puffs.forEach(([x, y, rr]) => fillCircle(c, x + off, y, rr));
      }
    }
    return cv;
  }

  makeHills() {
    const TW = 384, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(11);
    const P = TAU / TW;
    const hy = (x) => Math.round(112 + 9 * Math.sin(P * x + 1) + 6 * Math.sin(P * 3 * x + 2) + 3 * Math.sin(P * 7 * x + 0.5));
    // дальние деревья
    for (let k = 0; k < 16; k++) {
      const x = Math.floor(r() * TW), rad = 3 + Math.floor(r() * 3);
      c.fillStyle = '#86c29b';
      for (const off of [-TW, 0, TW]) fillCircle(c, x + off, hy(x) - rad + 2, rad);
    }
    for (let x = 0; x < TW; x++) {
      const y = hy(x);
      c.fillStyle = '#9ccfae';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#b8dfc4';
      c.fillRect(x, y, 1, 1);
    }
    // домики
    for (const hx of [70, 250]) {
      const y = hy(hx + 4) + 1;
      c.fillStyle = '#efe0bb';
      c.fillRect(hx, y - 7, 10, 7);
      c.fillStyle = '#c8553d';
      for (let i = 0; i < 4; i++) c.fillRect(hx - 1 + i, y - 8 - i, 12 - i * 2, 1);
      c.fillStyle = '#6d8fa8';
      c.fillRect(hx + 3, y - 5, 2, 2);
    }
    return cv;
  }

  makeMid() {
    const TW = 320, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(23);
    const P = TAU / TW;
    const my = (x) => Math.round(142 + 5 * Math.sin(P * 2 * x + 0.5) + 3 * Math.sin(P * 5 * x + 1));
    // берёзы
    for (const bx of [34, 120, 206, 268]) {
      const h = 46 + Math.floor(r() * 24);
      for (const off of [-TW, 0, TW]) this.birch(c, bx + off, my(bx) + 2, h);
    }
    // ближний холм
    for (let x = 0; x < TW; x++) {
      const y = my(x);
      c.fillStyle = '#6fbb5f';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#8bd07a';
      c.fillRect(x, y, 1, 1);
    }
    // забор
    c.fillStyle = '#b9844f';
    c.fillRect(0, 151, TW, 1);
    c.fillRect(0, 157, TW, 1);
    for (let x = 4; x < TW; x += 12) {
      c.fillStyle = '#7a4f2a';
      c.fillRect(x, 147, 3, 18);
      c.fillStyle = '#b9844f';
      c.fillRect(x, 147, 1, 18);
    }
    // подсолнухи
    for (let k = 0; k < 11; k++) {
      const x = Math.floor(r() * TW), top = 132 + Math.floor(r() * 14);
      for (const off of [-TW, 0, TW]) this.sunflower(c, x + off, top);
    }
    return cv;
  }

  birch(c, x, base, h) {
    c.fillStyle = '#f4f1e6';
    c.fillRect(x, base - h, 3, h);
    c.fillStyle = '#2b2b2b';
    for (let y = base - h + 8; y < base; y += 6) c.fillRect(x + ((y >> 2) & 1), y, 2, 1);
    const top = base - h;
    c.fillStyle = '#4c9a40';
    fillCircle(c, x + 1, top, 10);
    fillCircle(c, x - 6, top + 8, 7);
    fillCircle(c, x + 8, top + 7, 8);
    c.fillStyle = '#66b552';
    fillCircle(c, x - 1, top - 3, 6);
    fillCircle(c, x + 6, top + 4, 4);
  }

  sunflower(c, x, top) {
    c.fillStyle = PAL.grassDark;
    c.fillRect(x, top, 1, 166 - top);
    c.fillRect(x + 1, top + 8, 2, 1);
    c.fillStyle = '#ffc61a';
    fillCircle(c, x, top, 3);
    c.fillStyle = '#e09a00';
    c.fillRect(x - 3, top, 1, 1);
    c.fillRect(x + 3, top, 1, 1);
    c.fillStyle = '#6b3e1f';
    c.fillRect(x - 1, top - 1, 2, 2);
  }

  makeGround() {
    const TW = 32, h = VIEW.H - GROUND_Y;
    const cv = makeCanvas(TW, h);
    const c = cv.getContext('2d');
    const r = mulberry32(5);
    c.fillStyle = '#8b5a2b';
    c.fillRect(0, 0, TW, h);
    c.fillStyle = PAL.grass;
    c.fillRect(0, 0, TW, 3);
    c.fillStyle = PAL.grassDark;
    c.fillRect(0, 3, TW, 1);
    for (let x = 0; x < TW; x += 1) {
      if (r() < 0.3) {
        c.fillStyle = PAL.grassLight;
        c.fillRect(x, 0, 1, 1);
      }
      if (r() < 0.25) {
        c.fillStyle = PAL.grass;
        c.fillRect(x, 3, 1, 1 + Math.floor(r() * 2));
      }
    }
    for (let k = 0; k < 10; k++) {
      c.fillStyle = r() < 0.5 ? '#a8703a' : '#6e4320';
      c.fillRect(Math.floor(r() * TW), 6 + Math.floor(r() * (h - 7)), 2, 1);
    }
    return cv;
  }

  tile(c, img, off, y, W) {
    const tw = img.width;
    let x = -Math.floor(((off % tw) + tw) % tw);
    for (; x < W; x += tw) c.drawImage(img, x, y);
  }

  drawBack(c, cx, W, time) {
    c.drawImage(this.sky, 0, 0);
    this.tile(c, this.clouds, cx * 0.06 + time * 4, 2, W);
    this.tile(c, this.hills, cx * 0.2, 0, W);
    this.tile(c, this.mid, cx * 0.5, 0, W);
  }

  drawGround(c, cx, W) {
    this.tile(c, this.ground, cx, GROUND_Y, W);
  }
}

// ---------- Лес: ёлки, мухоморы, листья падают ----------
class Forest extends VillageSummer {
  makeSky() {
    const W = VIEW.W_MAX, H = VIEW.H;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    const cols = ['#4f9fb8', '#5aa9bd', '#67b3c2', '#76bdc6', '#87c7ca', '#9ad1cf', '#aedbd4', '#c3e5da'];
    const band = 20;
    for (let y = 0; y < H; y++) {
      const i = Math.min(cols.length - 1, Math.floor(y / band));
      c.fillStyle = cols[i];
      c.fillRect(0, y, W, 1);
      if (y % band >= band - 2 && i + 1 < cols.length) {
        c.fillStyle = cols[i + 1];
        for (let x = y & 1; x < W; x += 2) c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#fff1b8';
    fillCircle(c, 70, 30, 11);
    c.fillStyle = '#fffbe6';
    fillCircle(c, 70, 30, 8);
    return cv;
  }

  // ёлка: ствол + три яруса треугольников
  pine(c, x, base, h, dark, light) {
    c.fillStyle = '#5a3a1e';
    c.fillRect(x - 1, base - 4, 3, 4);
    const tiers = 3, th = Math.round(h * 0.42);
    for (let k = 0; k < tiers; k++) {
      const bottom = base - 3 - Math.round(k * h * 0.26);
      const tw = h * 0.3 * (1 - k * 0.22);
      for (let j = 0; j < th; j++) {
        const half = Math.round((tw * j) / th);
        const y = bottom - th + j;
        c.fillStyle = dark;
        c.fillRect(x - half, y, half * 2 + 1, 1);
        if (light && half > 0) {
          c.fillStyle = light;
          c.fillRect(x - half, y, Math.max(1, half >> 1), 1);
        }
      }
    }
  }

  makeHills() {
    const TW = 384, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(31);
    const P = TAU / TW;
    const hy = (x) => Math.round(110 + 8 * Math.sin(P * x + 2) + 5 * Math.sin(P * 3 * x + 1) + 2 * Math.sin(P * 9 * x));
    // дальний ельник — плотные силуэты
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(r() * TW), h = 18 + Math.floor(r() * 16);
      for (const off of [-TW, 0, TW]) this.pine(c, x + off, hy(x) + 4, h, '#5e9c8a', null);
    }
    for (let x = 0; x < TW; x++) {
      const y = hy(x);
      c.fillStyle = '#6aa892';
      c.fillRect(x, y, 1, H - y);
    }
    return cv;
  }

  makeMid() {
    const TW = 320, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(41);
    const P = TAU / TW;
    const my = (x) => Math.round(144 + 4 * Math.sin(P * 2 * x + 1) + 3 * Math.sin(P * 5 * x));
    // большие ёлки
    for (let k = 0; k < 9; k++) {
      const x = Math.floor(r() * TW), h = 50 + Math.floor(r() * 36);
      for (const off of [-TW, 0, TW]) this.pine(c, x + off, my(x) + 3, h, '#2f7a45', '#3f9455');
    }
    for (let x = 0; x < TW; x++) {
      const y = my(x);
      c.fillStyle = '#3f8a3e';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#5aa64a';
      c.fillRect(x, y, 1, 1);
    }
    // папоротники и мухоморы
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(r() * TW), y = my(x) + 4 + Math.floor(r() * 8);
      for (const off of [-TW, 0, TW]) {
        if (k % 3 === 0) this.mushroom(c, x + off, y);
        else this.fern(c, x + off, y);
      }
    }
    return cv;
  }

  mushroom(c, x, y) {
    c.fillStyle = '#f1ead8';
    c.fillRect(x - 1, y - 3, 2, 3);
    c.fillStyle = '#e63946';
    c.fillRect(x - 3, y - 5, 6, 2);
    c.fillRect(x - 2, y - 6, 4, 1);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 2, y - 5, 1, 1);
    c.fillRect(x + 1, y - 6, 1, 1);
  }

  fern(c, x, y) {
    c.fillStyle = '#2f7a45';
    for (let i = 0; i < 4; i++) {
      c.fillRect(x - 4 + i, y - 1 - i, 1, 1);
      c.fillRect(x + 4 - i, y - 1 - i, 1, 1);
    }
    c.fillRect(x, y - 6, 1, 6);
    c.fillStyle = '#4fa055';
    c.fillRect(x - 2, y - 3, 1, 1);
    c.fillRect(x + 2, y - 3, 1, 1);
  }

  makeGround() {
    const TW = 32, h = VIEW.H - GROUND_Y;
    const cv = makeCanvas(TW, h);
    const c = cv.getContext('2d');
    const r = mulberry32(9);
    c.fillStyle = '#5b3a1e';
    c.fillRect(0, 0, TW, h);
    c.fillStyle = '#3f8a3e';
    c.fillRect(0, 0, TW, 3);
    c.fillStyle = '#2f6a33';
    c.fillRect(0, 3, TW, 1);
    for (let x = 0; x < TW; x++) {
      if (r() < 0.3) {
        c.fillStyle = '#5aa64a';
        c.fillRect(x, 0, 1, 1);
      }
      if (r() < 0.25) {
        c.fillStyle = '#3f8a3e';
        c.fillRect(x, 3, 1, 1 + Math.floor(r() * 2));
      }
    }
    // хвоинки и шишки
    for (let k = 0; k < 10; k++) {
      c.fillStyle = r() < 0.5 ? '#a8703a' : '#3e2612';
      c.fillRect(Math.floor(r() * TW), 6 + Math.floor(r() * (h - 7)), r() < 0.3 ? 2 : 1, 1);
    }
    return cv;
  }

  drawBack(c, cx, W, time) {
    super.drawBack(c, cx, W, time);
    // падающие листики
    const cols = ['#e0902a', '#c8553d', '#8bbf4a'];
    for (let i = 0; i < 12; i++) {
      const x = Math.round((((i * 61 - time * 14 - cx * 0.6) % (W + 10)) + W + 10) % (W + 10)) - 5;
      const y = Math.round((i * 37 + time * (14 + (i % 3) * 4)) % 170);
      const sw = Math.round(Math.sin(time * 2 + i) * 2);
      c.fillStyle = cols[i % 3];
      c.fillRect(x + sw, y, 2, 1);
    }
  }
}

// ---------- Зима: снег идёт, ёлки в снегу, снеговики ----------
class Winter extends Forest {
  makeSky() {
    const W = VIEW.W_MAX, H = VIEW.H;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    const cols = ['#86afd2', '#93b9d8', '#a1c3de', '#afcde4', '#bdd7ea', '#cbe0ef', '#d9e9f4', '#e7f2f9'];
    const band = 20;
    for (let y = 0; y < H; y++) {
      const i = Math.min(cols.length - 1, Math.floor(y / band));
      c.fillStyle = cols[i];
      c.fillRect(0, y, W, 1);
      if (y % band >= band - 2 && i + 1 < cols.length) {
        c.fillStyle = cols[i + 1];
        for (let x = y & 1; x < W; x += 2) c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#f3f6e8';
    fillCircle(c, 300, 28, 10);
    c.fillStyle = '#ffffff';
    fillCircle(c, 300, 28, 7);
    return cv;
  }

  // ёлка с шапками снега на каждом ярусе
  snowPine(c, x, base, h, dark, light) {
    this.pine(c, x, base, h, dark, light);
    const th = Math.round(h * 0.42);
    c.fillStyle = '#ffffff';
    for (let k = 0; k < 3; k++) {
      const bottom = base - 3 - Math.round(k * h * 0.26);
      const tw = h * 0.3 * (1 - k * 0.22);
      c.fillRect(x - 1, bottom - th, 3, 2); // макушка яруса
      const half = Math.round(tw);
      c.fillRect(x - half, bottom - 1, half + 2, 1); // снег на лапах
      c.fillRect(x - half + 1, bottom - 2, Math.max(1, half >> 1), 1);
    }
  }

  makeHills() {
    const TW = 384, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(53);
    const P = TAU / TW;
    const hy = (x) => Math.round(112 + 9 * Math.sin(P * x + 0.5) + 5 * Math.sin(P * 3 * x + 2) + 2 * Math.sin(P * 8 * x));
    for (let k = 0; k < 22; k++) {
      const x = Math.floor(r() * TW), h = 16 + Math.floor(r() * 14);
      for (const off of [-TW, 0, TW]) this.snowPine(c, x + off, hy(x) + 4, h, '#6f93a3', '#84a7b6');
    }
    for (let x = 0; x < TW; x++) {
      const y = hy(x);
      c.fillStyle = '#dfe9f3';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, 1, 2);
    }
    return cv;
  }

  makeMid() {
    const TW = 320, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(61);
    const P = TAU / TW;
    const my = (x) => Math.round(144 + 4 * Math.sin(P * 2 * x + 2) + 3 * Math.sin(P * 5 * x + 1));
    for (let k = 0; k < 7; k++) {
      const x = Math.floor(r() * TW), h = 48 + Math.floor(r() * 34);
      for (const off of [-TW, 0, TW]) this.snowPine(c, x + off, my(x) + 3, h, '#2d6a5a', '#3d7f6d');
    }
    for (let x = 0; x < TW; x++) {
      const y = my(x);
      c.fillStyle = '#eef4fa';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, 1, 1);
      if ((x * 7) % 13 === 0) {
        c.fillStyle = '#d3e1ee';
        c.fillRect(x, y + 6 + (x % 5), 3, 1);
      }
    }
    for (const sx of [70, 230]) {
      for (const off of [-TW, 0, TW]) this.snowman(c, sx + off, my(sx) + 8);
    }
    return cv;
  }

  snowman(c, x, base) {
    c.fillStyle = PAL.outline;
    fillCircle(c, x, base - 6, 7);
    fillCircle(c, x, base - 16, 5);
    c.fillStyle = '#ffffff';
    fillCircle(c, x, base - 6, 6);
    fillCircle(c, x, base - 16, 4);
    c.fillStyle = '#d3e1ee';
    c.fillRect(x + 2, base - 4, 3, 2);
    c.fillStyle = PAL.outline;
    c.fillRect(x - 2, base - 17, 1, 1); // глазки
    c.fillRect(x + 1, base - 17, 1, 1);
    c.fillRect(x, base - 8, 1, 1); // пуговицы
    c.fillRect(x, base - 5, 1, 1);
    c.fillStyle = '#ff8c1a';
    c.fillRect(x, base - 15, 3, 1); // морковка
    c.fillStyle = '#e63946';
    c.fillRect(x - 4, base - 12, 9, 2); // шарф
    c.fillRect(x + 3, base - 11, 2, 4);
    c.fillStyle = '#6e4320';
    c.fillRect(x - 9, base - 11, 4, 1); // руки-веточки
    c.fillRect(x + 6, base - 11, 4, 1);
    c.fillRect(x - 10, base - 12, 1, 1);
    c.fillRect(x + 10, base - 12, 1, 1);
  }

  makeGround() {
    const TW = 32, h = VIEW.H - GROUND_Y;
    const cv = makeCanvas(TW, h);
    const c = cv.getContext('2d');
    const r = mulberry32(13);
    c.fillStyle = '#cddcea';
    c.fillRect(0, 0, TW, h);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, TW, 4);
    c.fillStyle = '#e3edf6';
    c.fillRect(0, 4, TW, 2);
    for (let x = 0; x < TW; x++) {
      if (r() < 0.2) {
        c.fillStyle = '#e3edf6';
        c.fillRect(x, 0, 1, 1);
      }
    }
    for (let k = 0; k < 9; k++) {
      c.fillStyle = r() < 0.5 ? '#b5c9dc' : '#ffffff';
      c.fillRect(Math.floor(r() * TW), 7 + Math.floor(r() * (h - 8)), 2, 1);
    }
    return cv;
  }

  drawBack(c, cx, W, time) {
    VillageSummer.prototype.drawBack.call(this, c, cx, W, time);
    // снег: хлопья разного размера, ближние падают быстрее
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) {
      const near = i % 4 === 0;
      const sp = near ? 30 : 16 + (i % 3) * 4;
      const x = Math.round((((i * 47 - time * 10 - cx * (near ? 0.7 : 0.3)) % (W + 10)) + W + 10) % (W + 10)) - 5;
      const y = Math.round((i * 29 + time * sp) % 175) - 4;
      const sw = Math.round(Math.sin(time * 1.5 + i) * 2);
      c.fillRect(x + sw, y, near ? 2 : 1, near ? 2 : 1);
    }
  }
}

// ---------- Ночной город: звёзды, окна светятся, фонари ----------
class NightCity extends VillageSummer {
  makeSky() {
    const W = VIEW.W_MAX, H = VIEW.H;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    const cols = ['#0d1030', '#121638', '#181d42', '#1f254d', '#272e58', '#303863', '#3a426e', '#454d78'];
    const band = 20;
    for (let y = 0; y < H; y++) {
      const i = Math.min(cols.length - 1, Math.floor(y / band));
      c.fillStyle = cols[i];
      c.fillRect(0, y, W, 1);
      if (y % band >= band - 2 && i + 1 < cols.length) {
        c.fillStyle = cols[i + 1];
        for (let x = y & 1; x < W; x += 2) c.fillRect(x, y, 1, 1);
      }
    }
    // неподвижные звёзды
    const r = mulberry32(71);
    for (let k = 0; k < 70; k++) {
      c.fillStyle = r() < 0.7 ? '#c9d0ff' : '#fff3c4';
      c.fillRect(Math.floor(r() * W), Math.floor(r() * 100), 1, 1);
    }
    // месяц
    c.fillStyle = '#f4efc8';
    fillCircle(c, 290, 30, 11);
    c.fillStyle = cols[1];
    fillCircle(c, 296, 26, 10);
    return cv;
  }

  // дом: прямоугольник с окнами; lit — доля светящихся окон
  building(c, x, top, w, base, body, winOn, winOff, lit, r, big) {
    c.fillStyle = body;
    c.fillRect(x, top, w, base - top);
    const step = big ? 5 : 3, size = big ? 2 : 1;
    for (let y = top + 3; y < base - 3; y += step + 1) {
      for (let wx = x + 2; wx < x + w - 2; wx += step) {
        c.fillStyle = r() < lit ? winOn : winOff;
        c.fillRect(wx, y, size, size + (big ? 1 : 0));
      }
    }
  }

  makeHills() {
    const TW = 384, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(73);
    for (let x = -10; x < TW; ) {
      const w = 14 + Math.floor(r() * 22), top = 70 + Math.floor(r() * 50);
      this.building(c, x, top, w, H, '#1c2140', '#e8c15a', '#242a4c', 0.25, r, false);
      if (r() < 0.3) {
        c.fillStyle = '#1c2140';
        c.fillRect(x + (w >> 1), top - 8, 1, 8); // антенна
        c.fillStyle = '#ff4a4a';
        c.fillRect(x + (w >> 1), top - 9, 1, 1);
      }
      x += w + Math.floor(r() * 3);
    }
    return cv;
  }

  makeMid() {
    const TW = 320, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(79);
    const base = 152;
    for (let x = 0; x < TW; ) {
      const w = 26 + Math.floor(r() * 26), top = 96 + Math.floor(r() * 34);
      if (r() < 0.75) {
        c.fillStyle = '#141626';
        c.fillRect(x - 1, top - 1, w + 2, base - top + 1);
        this.building(c, x, top, w, base, '#2a2f55', '#ffe08a', '#363c66', 0.4, r, true);
        c.fillStyle = '#3a4070';
        c.fillRect(x, top, w, 1);
      }
      x += w + 4 + Math.floor(r() * 10);
    }
    // тротуар
    c.fillStyle = '#4a4f66';
    c.fillRect(0, base, TW, H - base);
    c.fillStyle = '#5c6178';
    c.fillRect(0, base, TW, 1);
    // фонари со светом
    for (let lx = 20; lx < TW; lx += 80) {
      // тёплый конус света вниз до тротуара
      c.fillStyle = '#ffcf5a';
      for (let k = 0; k < 24; k++) {
        c.globalAlpha = 0.16 * (1 - k / 28);
        const half = 2 + Math.floor(k / 2);
        c.fillRect(lx + 3 - half, base - 24 + k, half * 2 + 1, 1);
      }
      c.globalAlpha = 0.35;
      fillCircle(c, lx + 3, base - 25, 3);
      c.globalAlpha = 1;
      c.fillStyle = '#141626';
      c.fillRect(lx, base - 26, 2, 26);
      c.fillRect(lx, base - 27, 6, 2);
      c.fillStyle = '#fff3c4';
      c.fillRect(lx + 2, base - 25, 3, 2);
    }
    return cv;
  }

  makeGround() {
    const TW = 32, h = VIEW.H - GROUND_Y;
    const cv = makeCanvas(TW, h);
    const c = cv.getContext('2d');
    c.fillStyle = '#2e3142';
    c.fillRect(0, 0, TW, h);
    c.fillStyle = '#8a8fa3';
    c.fillRect(0, 0, TW, 2);
    c.fillStyle = '#5c6178';
    c.fillRect(0, 2, TW, 1);
    c.fillStyle = '#e8c15a';
    c.fillRect(4, 9, 12, 1); // разметка
    c.fillStyle = '#3a3e52';
    c.fillRect(22, 5, 2, 1);
    c.fillRect(27, 13, 1, 1);
    return cv;
  }

  drawBack(c, cx, W, time) {
    c.drawImage(this.sky, 0, 0);
    // мерцающие звёзды
    for (let i = 0; i < 14; i++) {
      if (Math.floor(time * 3 + i * 1.7) % 4 === 0) continue;
      const x = (i * 97 + 13) % W, y = (i * 41 + 7) % 90;
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, 1, 1);
      if (i % 3 === 0) {
        c.fillRect(x - 1, y, 3, 1);
        c.fillRect(x, y - 1, 1, 3);
      }
    }
    this.tile(c, this.hills, cx * 0.2, 0, W);
    this.tile(c, this.mid, cx * 0.5, 0, W);
  }
}

// ---------- Космос: звёзды, туманность, планеты, астероиды, лунный грунт ----------
class Space extends NightCity {
  makeSky() {
    const W = VIEW.W_MAX, H = VIEW.H;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    const cols = ['#07061a', '#0b0a24', '#100e2e', '#151238', '#1a1642', '#201a4b', '#261e54', '#2c225c'];
    const band = 20;
    for (let y = 0; y < H; y++) {
      const i = Math.min(cols.length - 1, Math.floor(y / band));
      c.fillStyle = cols[i];
      c.fillRect(0, y, W, 1);
    }
    const r = mulberry32(83);
    // туманность
    for (let k = 0; k < 40; k++) {
      c.globalAlpha = 0.03;
      c.fillStyle = k % 2 ? '#ff5fd2' : '#7f5fff';
      fillCircle(c, 60 + Math.floor(r() * 220), 40 + Math.floor(r() * 50), 10 + Math.floor(r() * 18));
    }
    c.globalAlpha = 1;
    for (let k = 0; k < 140; k++) {
      c.fillStyle = r() < 0.6 ? '#c9d0ff' : r() < 0.5 ? '#fff3c4' : '#ffc2e6';
      c.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 1);
    }
    return cv;
  }

  makeHills() {
    // дальний слой: планеты
    const TW = 384, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    // планета с кольцом: задняя половина кольца, планета, передняя половина
    const px = 110, py = 58;
    const ring = (front) => {
      for (let k = 0; k < 160; k++) {
        const a = (k / 160) * TAU;
        if ((Math.sin(a) > 0) !== front) continue;
        c.fillStyle = Math.sin(a) > 0 ? '#f0d8a8' : '#b89a70';
        c.fillRect(Math.round(px + Math.cos(a) * 30), Math.round(py + Math.sin(a) * 7), 2, 1);
      }
    };
    ring(false);
    c.fillStyle = '#c87a3a';
    fillCircle(c, px, py, 18);
    c.fillStyle = '#e09a55';
    fillCircle(c, px - 3, py - 3, 14);
    c.fillStyle = '#b0652a';
    c.fillRect(px - 17, py + 4, 34, 2);
    c.fillRect(px - 15, py - 6, 30, 1);
    ring(true);
    // маленькая голубая планета
    c.fillStyle = '#2f7fd0';
    fillCircle(c, 300, 30, 8);
    c.fillStyle = '#5fd0a0';
    c.fillRect(296, 26, 5, 3);
    c.fillRect(301, 32, 4, 2);
    c.fillStyle = '#7fb0ff';
    c.fillRect(295, 24, 2, 1);
    return cv;
  }

  makeMid() {
    // ближний слой: парящие камешки и лунный горизонт
    const TW = 320, H = VIEW.H;
    const cv = makeCanvas(TW, H);
    const c = cv.getContext('2d');
    const r = mulberry32(89);
    for (let k = 0; k < 9; k++) {
      const x = Math.floor(r() * TW), y = 20 + Math.floor(r() * 90), s = 2 + Math.floor(r() * 4);
      for (const off of [-TW, 0, TW]) {
        c.fillStyle = '#120f22';
        fillCircle(c, x + off, y, s + 1);
        c.fillStyle = '#5a546a';
        fillCircle(c, x + off, y, s);
        c.fillStyle = '#7a7490';
        c.fillRect(x + off - s + 1, y - s + 1, s, 1);
      }
    }
    const P = TAU / TW;
    const my = (x) => Math.round(146 + 4 * Math.sin(P * 2 * x + 1) + 2 * Math.sin(P * 6 * x));
    for (let x = 0; x < TW; x++) {
      const y = my(x);
      c.fillStyle = '#6b6880';
      c.fillRect(x, y, 1, H - y);
      c.fillStyle = '#9a97b0';
      c.fillRect(x, y, 1, 1);
    }
    for (let k = 0; k < 8; k++) {
      const x = Math.floor(r() * TW), y = my(x) + 6 + Math.floor(r() * 8), s = 2 + Math.floor(r() * 3);
      c.fillStyle = '#55526a';
      c.fillRect(x - s, y - 1, s * 2, 2);
      c.fillStyle = '#9a97b0';
      c.fillRect(x - s, y + 1, s * 2, 1);
    }
    return cv;
  }

  makeGround() {
    const TW = 32, h = VIEW.H - GROUND_Y;
    const cv = makeCanvas(TW, h);
    const c = cv.getContext('2d');
    c.fillStyle = '#7a7790';
    c.fillRect(0, 0, TW, h);
    c.fillStyle = '#b8b5c8';
    c.fillRect(0, 0, TW, 2);
    c.fillStyle = '#5a576e';
    c.fillRect(0, 2, TW, 1);
    // кратеры
    c.fillStyle = '#5a576e';
    c.fillRect(5, 6, 6, 2);
    c.fillRect(20, 11, 4, 2);
    c.fillStyle = '#a19eb5';
    c.fillRect(5, 8, 6, 1);
    c.fillRect(20, 13, 4, 1);
    return cv;
  }

  drawBack(c, cx, W, time) {
    super.drawBack(c, cx, W, time);
    // падающая звезда раз в несколько секунд
    const p = (time % 6) / 0.6;
    if (p < 1) {
      const sx = Math.round(W * 0.8 - p * 90), sy = Math.round(12 + p * 30);
      c.fillStyle = '#ffffff';
      c.fillRect(sx, sy, 2, 1);
      c.globalAlpha = 0.5;
      c.fillRect(sx + 2, sy - 1, 4, 1);
      c.globalAlpha = 0.25;
      c.fillRect(sx + 6, sy - 2, 5, 1);
      c.globalAlpha = 1;
    }
  }
}

export const WORLDS = { village: VillageSummer, forest: Forest, winter: Winter, city: NightCity, space: Space };

export function createWorld(name = 'village') {
  return new (WORLDS[name] || VillageSummer)();
}

// Путешествие по мирам: каждые WORLD.every px мир меняется, фон плавно перетекает.
export class WorldTour {
  constructor() {
    this.cache = {};
    this.offset = 0; // уровни начинаются в своём мире
  }
  get(name) {
    return (this.cache[name] ||= createWorld(name));
  }
  // [прошлый мир, текущий, насколько проявился текущий 0..1]
  mix(cx, W) {
    const x = cx + W / 2;
    const i = Math.floor(x / WORLD.every);
    const a = i > 0 ? Math.min(1, (x - i * WORLD.every) / WORLD.fade) : 1;
    return [worldAt(i - 1 + this.offset), worldAt(i + this.offset), a];
  }
  name(cx, W) {
    return this.mix(cx, W)[1];
  }
  drawBack(c, cx, W, time) {
    const [prev, cur, a] = this.mix(cx, W);
    if (a < 1) this.get(prev).drawBack(c, cx, W, time);
    c.globalAlpha = a;
    this.get(cur).drawBack(c, cx, W, time);
    c.globalAlpha = 1;
  }
  drawGround(c, cx, W) {
    const [prev, cur, a] = this.mix(cx, W);
    if (a < 1) this.get(prev).drawGround(c, cx, W);
    c.globalAlpha = a;
    this.get(cur).drawGround(c, cx, W);
    c.globalAlpha = 1;
  }
}
