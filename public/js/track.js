// Генератор трассы из seed. Строит препятствия и монетки по мере полёта.
// Одинаковый seed + профиль = одинаковая трасса на всех устройствах.
import { RNG } from './rng.js';
import { GROUND_Y, CEIL_Y, PHYSICS, ACTIVATE_AHEAD, BIRD_X, LIVES, BONUS, WORLD } from './config.js';
import { speedAtDist, worldAt } from './world.js';
import { Pipe, Bale, Swing, Bees, Cave, Fan } from './obstacles.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MID_Y = (CEIL_Y + GROUND_Y) / 2;

export class Track {
  // race: true — соревнование (там нет замедления: скорость у всех общая)
  // worldOffset — с какого мира начинается трасса (уровни), endX — финиш: дальше препятствий нет
  constructor(seed, profile, { race = false, worldOffset = 0, endX = Infinity } = {}) {
    this.rng = new RNG(seed);
    this.race = race;
    this.worldOffset = worldOffset;
    this.endX = endX;
    this.p = profile;
    this.obstacles = [];
    this.coins = [];
    this.genX = profile.firstX;
    this.y = 90; // безопасная высота на выходе из последнего препятствия
    this.yX = 0; // где эта высота установлена
    this.seen = new Set();
    this.last = null;
  }

  ensure(untilX) {
    while (this.genX < untilX) this.generate();
  }

  prune(beforeX) {
    if (this.obstacles.length && this.obstacles[0].x1 < beforeX) {
      this.obstacles = this.obstacles.filter((o) => o.x1 >= beforeX);
    }
    if (this.coins.length && this.coins[0].x < beforeX) {
      this.coins = this.coins.filter((c) => c.x >= beforeX);
    }
  }

  // ---------- общие помощники ----------
  difficulty(x) {
    return clamp(x / this.p.rampDist, 0, 1);
  }
  gap(d) {
    return Math.round(lerp(this.p.gapStart, this.p.gapEnd, d) * this.rng.float(0.94, 1.08));
  }
  spacing(d) {
    return Math.round(lerp(this.p.spaceStart, this.p.spaceEnd, d) * this.rng.float(0.85, 1.2));
  }
  // насколько можно сместить зазор по высоте, чтобы успеть долететь
  maxShift(dx) {
    const v = speedAtDist(this.genX, this.p.world);
    return (Math.max(0, dx) / v) * PHYSICS.maxUp * 0.5;
  }
  nextY(x, half) {
    const lo = CEIL_Y + half + 8, hi = GROUND_Y - half - 8;
    const m = this.maxShift(x - this.yX);
    let a = Math.max(lo, this.y - m), b = Math.min(hi, this.y + m);
    if (a > b) a = b = clamp(this.y, lo, hi);
    return Math.round(this.rng.float(a, b));
  }
  setY(y, x) {
    this.y = y;
    this.yX = x;
  }
  // Подбираемое на трассе: kind 'coin' (монетка), 'heart' (сердечко) или бонус из BONUS.weights
  coin(x, y) {
    this.coins.push({ x: Math.round(x), y: Math.round(y), taken: false, kind: 'coin' });
  }

  pickType(x) {
    const avail = Object.keys(this.p.unlock).filter((k) => x >= this.p.unlock[k]);
    const fresh = avail.find((k) => !this.seen.has(k));
    if (fresh) return fresh; // новый тип показываем сразу, как открылся
    const entries = avail.filter((k) => k !== this.last || k === 'pipe').map((k) => [k, this.p.weights[k]]);
    return this.rng.weighted(entries);
  }

  generate() {
    const x = Math.round(this.genX);
    if (x > this.endX - 220) {
      this.genX = Infinity; // у финиша — чистое небо
      return;
    }
    const d = this.difficulty(x);
    let type = this.pickType(x);
    if (type === 'cave' && x + 800 > this.endX) type = 'pipe'; // длинная пещера не должна заходить за финиш
    this.seen.add(type);
    this.last = type;
    const n0 = this.obstacles.length;
    const end = GENERATORS[type].call(this, x, d);
    // препятствие рисуется в стиле мира, в котором стоит (деревня, лес…)
    const theme = worldAt(Math.floor(x / WORLD.every) + this.worldOffset);
    for (let i = n0; i < this.obstacles.length; i++) this.obstacles[i].theme = theme;
    const space = this.spacing(d);
    if (x >= LIVES.heartsFrom && this.rng.chance(this.p.heartChance)) {
      // сердечко посередине между препятствиями
      this.coins.push({ x: Math.round(end + space / 2), y: Math.round(this.y), taken: false, kind: 'heart' });
    } else if (x >= BONUS.from && this.rng.chance(this.p.bonusChance)) {
      // бонус в пузыре посередине между препятствиями
      const entries = Object.entries(BONUS.weights);
      if (this.race) entries.push(['prank', BONUS.prankWeight]); // пакость соперникам
      let kind = this.rng.weighted(entries);
      if (kind === 'slow' && this.race) kind = 'shield';
      this.coins.push({ x: Math.round(end + space / 2), y: Math.round(this.y), taken: false, kind });
    } else if (this.rng.chance(0.45)) {
      // ряд монеток между препятствиями
      const n = this.rng.int(3, 5);
      const start = end + Math.round(space * 0.3);
      for (let i = 0; i < n && start + i * 12 < end + space - 20; i++) this.coin(start + i * 12, this.y);
    }
    this.genX = end + space;
  }
}

// Генераторы: вызываются с this = Track, возвращают правый край по X.
const GENERATORS = {
  pipe(x, d) {
    const g = this.gap(d);
    const w = this.rng.int(18, 26);
    const cy = this.nextY(x, g / 2);
    this.obstacles.push(new Pipe(x, w, cy - g / 2, cy + g / 2));
    this.coin(x + w / 2, cy);
    this.setY(cy, x + w);
    if (d > 0.3 && this.rng.chance(0.3)) {
      // двойной забор
      const x2 = x + w + this.rng.int(40, 64);
      const cy2 = this.nextY(x2, g / 2);
      this.obstacles.push(new Pipe(x2, w, cy2 - g / 2, cy2 + g / 2));
      this.setY(cy2, x2 + w);
      return x2 + w;
    }
    return x + w;
  },

  bale(x, d) {
    const w = 22;
    const freq = this.rng.float(1.2, 2.0) * (1 + d * 0.4);
    const phase = this.rng.float(0, Math.PI * 2);
    if (d < 0.45 || this.rng.chance(0.4)) {
      const h = this.rng.int(22, 30);
      const amp = this.rng.int(36, 56);
      const cy = Math.round(MID_Y + this.rng.float(-10, 10));
      this.obstacles.push(new Bale({ x, w, h, cy, amp, freq, phase, gate: false }));
      return x + w;
    }
    const gap = Math.round(this.gap(d) * 1.1);
    const amp = this.rng.int(16, 30);
    let cy = this.nextY(x, gap / 2 + amp);
    cy = clamp(cy, CEIL_Y + gap / 2 + amp + 6, GROUND_Y - gap / 2 - amp - 6);
    this.obstacles.push(new Bale({ x, w, h: 16, cy, amp, freq, phase, gate: true, gap }));
    this.coin(x + w / 2, cy);
    this.setY(cy, x + w);
    return x + w;
  },

  swing(x, d) {
    const rest = this.rng.int(78, 110); // самая нижняя точка бревна
    const py = -24;
    const L = rest - py;
    const A = this.rng.float(0.4, 0.7);
    const lw = 36, lh = 8;
    const px = Math.round(x + L * Math.sin(A) + lw / 2 + 2);
    let post = null;
    if (d > 0.35 && this.rng.chance(0.6)) {
      const top = Math.round(rest + lh / 2 + this.gap(d) * 1.05);
      if (top < GROUND_Y - 14) post = { x: px - 11, w: 22, top };
    }
    const s = new Swing({ px, py, L, A, freq: this.rng.float(1.5, 2.2), phase: this.rng.float(0, Math.PI * 2), lw, lh, post });
    this.obstacles.push(s);
    const passY = post ? Math.round((rest + lh / 2 + post.top) / 2) : Math.min(GROUND_Y - 24, rest + 34);
    this.coin(px, passY);
    this.setY(passY, s.x1);
    return Math.round(s.x1);
  },

  bees(x, d) {
    const n = this.rng.int(2, 3 + Math.round(d * 2));
    const bx = x + 20;
    const phase = this.rng.float(0, Math.PI * 2);
    if (this.rng.chance(0.6)) {
      // рой летит навстречу
      const top = this.rng.float(CEIL_Y + 16, GROUND_Y - 16 - n * 11);
      const ys = Array.from({ length: n }, (_, i) => top + i * 11);
      const fx = -this.rng.float(0.4, 0.7 + d * 0.3);
      this.obstacles.push(new Bees({ bx, fx, fy: 0, dx: 3, ys, wob: this.rng.float(4, 9), phase }));
    } else {
      // пчёлы пересекают путь сверху вниз или снизу вверх — как раз когда подлетаешь
      const dir = this.rng.chance(0.5) ? 1 : -1;
      const fy = dir * this.rng.float(0.35, 0.55);
      const meet = ACTIVATE_AHEAD - BIRD_X;
      const midY = clamp(this.y + this.rng.float(-15, 15), CEIL_Y + 20, GROUND_Y - 20);
      const ys = Array.from({ length: n }, (_, i) => midY - fy * meet - dir * i * 13);
      this.obstacles.push(new Bees({ bx, fx: -0.1, fy, dx: 0, ys, wob: 2, phase }));
    }
    return x + 40;
  },

  cave(x, d) {
    const gap = Math.round(lerp(this.p.caveGapStart, this.p.caveGapEnd, d) * this.rng.float(0.95, 1.05));
    const len = this.rng.int(300, Math.round(460 + d * 300));
    const v = speedAtDist(x, this.p.world);
    const slopeMax = (0.5 * PHYSICS.maxUp) / v; // насколько круто может идти тоннель
    const k1 = (Math.PI * 2) / this.rng.float(200, 320);
    const k2 = (Math.PI * 2) / this.rng.float(90, 150);
    const a1 = Math.min(40, (this.rng.float(0.5, 1) * slopeMax * 0.65) / k1);
    const a2 = Math.min(14, (this.rng.float(0.3, 1) * slopeMax * 0.35) / k2);
    const c0 = clamp(this.y, CEIL_Y + gap / 2 + 6, GROUND_Y - gap / 2 - 6);
    const cave = new Cave({
      x, len, gap, c0, a1, k1, a2, k2, ramp: 48,
      p1: this.rng.float(0, Math.PI * 2), p2: this.rng.float(0, Math.PI * 2),
    });
    this.obstacles.push(cave);
    for (let cx = x + 70; cx < x + len - 70; cx += 36) {
      if (this.rng.chance(0.6)) this.coin(cx, cave.center(cx));
    }
    this.setY(Math.round(cave.center(x + len)), x + len);
    return x + len;
  },

  fan(x, d) {
    const dir = this.rng.chance(0.5) ? -1 : 1;
    const w = this.rng.int(84, 110);
    const strength = this.rng.float(260, 340) * (1 + d * 0.3);
    const g = this.gap(d) + 10;
    const pw = 22;
    const pxp = Math.round(x + w / 2 - pw / 2 + 10);
    const cy = this.nextY(pxp, g / 2);
    this.obstacles.push(new Fan({ x, w, dir, strength, pipe: { x: pxp, w: pw, top: cy - g / 2, bot: cy + g / 2 } }));
    this.coin(pxp + pw / 2, cy);
    this.setY(cy, pxp + pw);
    return x + w;
  },
};
