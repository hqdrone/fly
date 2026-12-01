// Птичка: физика (только по вертикали) и анимация.
import { PHYSICS, BIRD_R, GROUND_Y, CEIL_Y } from './config.js';
import { getBirdFrames, getSkin, WING_CYCLE, BIRD_COLORS } from './gfx.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Bird {
  constructor(color, skin = 'none') {
    this.skin = skin; // наряд из магазина: 'cap', 'crown', 'rainbow'…
    this.setColor(color);
    this.reset();
  }

  setColor(color) {
    this.color = color;
    this.frames = getBirdFrames(color);
  }

  reset(y = 90) {
    this.y = y;
    this.vy = 0;
    this.thrust = 0;
    this.alive = true;
    this.hidden = false;
    this.angle = 0;
    this.wing = 0;
    this.wingFrame = 1;
    this.blink = 0;
    this.nextBlink = 2;
    this.deadX = 0;
    this.spin = 0;
    this.onGround = false;
  }

  // Шаг физики. Возвращает true, если коснулись земли.
  // mod — множители мира (космос: слабая гравитация), например { gravity: 0.6, lift: 0.8, maxDown: 0.6 }
  step(dt, held, extraAy = 0, mod = null) {
    const P = PHYSICS;
    const g = P.gravity * (mod?.gravity ?? 1), lift = P.lift * (mod?.lift ?? 1);
    // тяга плавно догоняет палец — никаких рывков
    this.thrust += ((held ? 1 : 0) - this.thrust) * Math.min(1, dt * P.response);
    const ay = g + (-lift - g) * this.thrust + extraAy;
    this.vy = clamp(this.vy + ay * dt, -P.maxUp, P.maxDown * (mod?.maxDown ?? 1));
    this.y += this.vy * dt;
    if (this.y < CEIL_Y + BIRD_R) {
      this.y = CEIL_Y + BIRD_R;
      if (this.vy < 0) this.vy = 0;
    }
    return this.y + BIRD_R >= GROUND_Y;
  }

  // Падение после столкновения
  fall(dt) {
    if (this.onGround) return;
    this.vy += 600 * dt;
    this.y += this.vy * dt;
    this.spin += dt * 10;
    if (this.y + 4 >= GROUND_Y) {
      this.y = GROUND_Y - 4;
      this.onGround = true;
      this.vy = 0;
    }
  }

  animate(dt, held) {
    if (!this.alive) {
      this.wingFrame = 1;
      this.angle = this.onGround ? Math.PI * 0.9 : this.spin;
    } else {
      const rate = held ? 16 : this.vy > 40 ? 0 : 7; // быстрее при удержании, планирует при падении
      if (rate === 0) {
        this.wingFrame = 1;
      } else {
        this.wing += dt * rate;
        this.wingFrame = ((Math.floor(this.wing) % 4) + 4) % 4;
      }
      const target = clamp((this.vy / PHYSICS.maxDown) * 0.5, -0.45, 0.55);
      this.angle += (target - this.angle) * Math.min(1, dt * 12);
    }
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = 0.13;
      this.nextBlink = 1.5 + Math.random() * 3;
    }
    if (this.blink > 0) this.blink -= dt;
  }

  draw(c, x, y, alpha = 1, scale = 1) {
    if (this.hidden) return;
    // радужная птичка переливается всеми цветами
    const frames = this.skin === 'rainbow' ? getBirdFrames(BIRD_COLORS[Math.floor(performance.now() / 110) % BIRD_COLORS.length]) : this.frames;
    const f = frames[WING_CYCLE[this.wingFrame]][this.blink > 0 || !this.alive ? 1 : 0];
    const a = Math.round(this.angle / 0.15) * 0.15; // ступенчатый поворот — по-пиксельному
    c.save();
    if (alpha < 1) c.globalAlpha = alpha;
    c.translate(Math.round(x), Math.round(y));
    if (a) c.rotate(a);
    if (scale !== 1) c.scale(scale, scale);
    c.drawImage(f, -(f.width >> 1), -(f.height >> 1));
    const sk = getSkin(this.skin);
    if (sk) c.drawImage(sk.img, -(f.width >> 1) + sk.x, -(f.height >> 1) + sk.y);
    c.restore();
  }
}
