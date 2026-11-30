// Параллакс-фон. Слои рисуются один раз в offscreen-канвасы и потом повторяются.
// Новый мир = новый класс с теми же drawBack/drawGround (см. WORLDS внизу).
import { VIEW, GROUND_Y } from './config.js';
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

export const WORLDS = { village: VillageSummer };

export function createWorld(name = 'village') {
  return new (WORLDS[name] || VillageSummer)();
}
