// Частицы в мировых координатах: перья, искорки.
import { shade } from './gfx.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list.length = 0;
  }

  feathers(x, y, color, n = 16) {
    const light = shade(color, 0.45);
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + rnd(-4, 4), y: y + rnd(-3, 3),
        vx: rnd(-80, 80), vy: rnd(-120, -20),
        g: 110, drag: 2.4, life: rnd(1.0, 1.8), age: 0,
        color: i % 2 ? color : light, sway: rnd(0, 6), w: 2, h: 1,
      });
    }
  }

  sparkle(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, s = rnd(30, 60);
      this.list.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        g: 0, drag: 4, life: 0.45, age: 0,
        color: i % 2 ? '#fff6a0' : '#ffffff', sway: 0, w: 1, h: 1,
      });
    }
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) {
        L[i] = L[L.length - 1];
        L.pop();
        continue;
      }
      p.vx -= p.vx * p.drag * dt;
      p.vy += p.g * dt;
      p.vy -= p.vy * p.drag * 0.5 * dt;
      const sway = p.sway ? Math.sin(p.age * 7 + p.sway) * 14 : 0;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;
    }
  }

  draw(c, cx) {
    for (const p of this.list) {
      if (p.age > p.life * 0.7 && Math.floor(p.age * 20) & 1) continue;
      c.fillStyle = p.color;
      const flip = p.sway && Math.sin(p.age * 7 + p.sway) > 0;
      c.fillRect(Math.round(p.x - cx), Math.round(p.y), flip ? p.h : p.w, flip ? p.w : p.h);
    }
  }
}
