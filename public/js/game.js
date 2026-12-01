// Ядро игры: режимы, игровой цикл с фиксированным шагом, отрисовка и HUD.
//
// Режимы (this.mode):
//   attract   — фон меню, птичка порхает сама
//   ready     — одиночная игра ждёт первого нажатия
//   countdown — соревнование: 3-2-1
//   play      — полёт
//   dead      — одиночная игра: упали, скоро покажем «Ещё раз»
//   spectate  — соревнование: выбыл (или подключился посреди забега), смотрим остальных
import { VIEW, BIRD_X, BIRD_R, SIM_STEP, DIFFICULTY, SEND_RATE, REMOTE_DELAY, GROUND_Y, PHYSICS, LIVES, BONUS, WORLD, LEVELS } from './config.js';
import { distAt, worldAt } from './world.js';
import { Track } from './track.js';
import { Bird } from './bird.js';
import { WorldTour } from './background.js';
import { Particles } from './particles.js';
import { drawText, drawCoin, getHeart, getBonusIcon, getBigCloud, drawBonus, fillCircle, BIRD_COLORS, PAL } from './gfx.js';
import { randomSeed } from './rng.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// надписи при подборе бонуса
const BONUS_TEXT = {
  shield: ['ЩИТ!', '#7fd8ff'],
  magnet: ['МАГНИТ!', '#ff7a85'],
  slow: ['МЕДЛЕННО!', '#ffffff'],
  ghost: ['ПРИЗРАК!', '#f4f4ff'],
  small: ['МАЛЮТКА!', '#ffd23f'],
  double: ['МОНЕТКИ ×2!', '#ffd23f'],
};
const TIMED = Object.keys(BONUS.dur);
const PRANKS = Object.keys(BONUS.prank); // 'cloud', 'wind'
const PRANK_NAME = { cloud: ['ТУЧКУ', 'ТУЧКА'], wind: ['ВЕТЕР', 'ВЕТЕР'] };

export class Game {
  constructor(canvas, audio, storage) {
    this.canvas = canvas;
    this.audio = audio;
    this.storage = storage;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.W = VIEW.W_DEFAULT;
    this.world = new WorldTour(); // деревня → лес → … каждые 500 м
    this.particles = new Particles();
    this.profile = DIFFICULTY.normal;
    this.bird = new Bird(BIRD_COLORS[storage.color], storage.skin);
    this.held = false;
    this.hooks = {}; // onSoloOver(result), onPos(t,y,vy), onDead(meters,coins)
    this.fx = []; // крупные надписи
    this.shake = 0;
    this.clock = 0;
    this.remote = new Map();
    this.startAttract();
    this.vw = this.vh = 0;
    this.resize();
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  // ---------- размеры: высота 180, ширина по пропорциям экрана ----------
  // Размер окна сверяем каждый кадр: Android при входе в полный экран и повороте
  // присылает resize с промежуточными размерами, и холст оказывался за краем экрана.
  resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (!vw || !vh || (vw === this.vw && vh === this.vh)) return;
    this.vw = vw;
    this.vh = vh;
    const W = clamp(Math.round((VIEW.H * vw) / vh), VIEW.W_MIN, VIEW.W_MAX);
    this.W = W;
    this.canvas.width = W;
    this.canvas.height = VIEW.H;
    const scale = Math.min(vw / W, vh / VIEW.H);
    const cw = Math.floor(W * scale), ch = Math.floor(VIEW.H * scale);
    Object.assign(this.canvas.style, {
      width: cw + 'px', height: ch + 'px',
      left: Math.floor((vw - cw) / 2) + 'px', top: Math.floor((vh - ch) / 2) + 'px',
    });
    this.ctx.imageSmoothingEnabled = false;
  }

  setSkin(id) {
    this.bird.skin = id;
  }

  setColor(idx) {
    this.bird.setColor(BIRD_COLORS[idx]);
  }

  setHeld(v) {
    if (v && !this.held && this.mode === 'play' && this.bird.alive) this.audio.flap();
    this.held = v;
  }

  meters() {
    return Math.floor(this.camX / this.profile.world.pxPerMeter);
  }

  bigText(text, color = '#ffffff', size = 28, dur = 1) {
    this.fx.push({ text, color, size, dur, age: 0 });
  }

  reset() {
    this.t = 0;
    this.camX = 0;
    this.acc = 0;
    this.coins = 0;
    this.sendT = 0;
    this.fx = [];
    this.shake = 0;
    this.particles.clear();
    this.remote.clear();
    this.bird.reset(90);
    this.recordShown = false;
    this.lives = this.profile.lives;
    this.invuln = 0;
    this.heartProgress = 0; // монетки, накопленные на следующее сердечко
    this.sentLives = this.lives;
    this.shield = false; // щит: следующий удар не отнимает сердечко
    this.bonus = Object.fromEntries(TIMED.map((k) => [k, 0])); // сколько секунд осталось
    this.worldIdx = this.worldOffset || 0; // на каком участке трассы птичка (для надписи «ЛЕС!» и гравитации)
    this.hurts = 0; // сколько сердечек потеряно (для звезды уровня)
    this.pranked = Object.fromEntries(PRANKS.map((k) => [k, 0])); // пакости, присланные соперниками
  }

  // ---------- запуск режимов ----------
  // мир, с которого начинается трасса (у уровней — свой)
  setWorldOffset(n) {
    this.worldOffset = n;
    this.world.offset = n;
  }

  startAttract() {
    this.level = null;
    this.setWorldOffset(0);
    this.reset();
    this.isRace = false;
    this.race = null;
    this.track = null;
    this.mode = 'attract';
  }

  startSolo() {
    this.profile = this.storage.kids ? DIFFICULTY.kids : DIFFICULTY.normal;
    this.level = null;
    this.setWorldOffset(0);
    this.reset();
    this.isRace = false;
    this.race = null;
    this.track = new Track(randomSeed(), this.profile);
    this.bestAtStart = this.storage.best;
    this.mode = 'ready';
  }

  // Уровень n (0…9): постоянная трасса, финиш, звёзды
  startLevel(n) {
    const L = LEVELS[n];
    this.profile = this.storage.kids ? DIFFICULTY.kids : DIFFICULTY.normal;
    this.setWorldOffset(L.world);
    this.reset();
    this.isRace = false;
    this.race = null;
    const finishX = L.meters * this.profile.world.pxPerMeter + BIRD_X;
    this.level = { n, meters: L.meters, finishX };
    this.track = new Track(L.seed, this.profile, { worldOffset: L.world, endX: finishX });
    this.track.ensure(finishX + 400);
    this.level.total = this.track.coins.filter((c) => c.kind === 'coin' && c.x < finishX).length;
    this.bestAtStart = 0;
    this.worldIdx = -1; // на старте покажем название мира («КОСМОС!»)
    this.mode = 'ready';
  }

  // participants: [{id,name,color,alive,meters}], startIn — мс до старта (может быть < 0)
  // kids — детский профиль выбрал тот, кто нажал «Старт!» (у всех одна трасса)
  startRace({ seed, kids = false, startIn, participants, myId, rtt = 0 }) {
    this.profile = kids ? DIFFICULTY.kids : DIFFICULTY.normal;
    this.level = null;
    this.setWorldOffset(0);
    this.reset();
    this.isRace = true;
    this.track = new Track(seed, this.profile, { race: true });
    this.race = {
      myId,
      startLocal: performance.now() + startIn - rtt / 2,
      list: new Map(participants.map((p) => [p.id, { lives: this.profile.lives, ...p }])),
    };
    this.lastCount = 0;
    const me = this.race.list.get(myId);
    if (!me || startIn <= 0) {
      // подключились посреди забега — просто смотрим
      this.bird.alive = false;
      this.bird.hidden = true;
      this.mode = 'spectate';
    } else {
      this.mode = 'countdown';
    }
    for (const p of participants) {
      if (p.id === myId) continue;
      const bird = new Bird(BIRD_COLORS[p.color] || BIRD_COLORS[0], p.skin || 'none');
      bird.alive = p.alive !== false;
      bird.hidden = !bird.alive;
      this.remote.set(p.id, { id: p.id, name: p.name, color: BIRD_COLORS[p.color], bird, samples: [], alive: bird.alive, vy: 0 });
    }
  }

  endRace() {
    if (this.race) this.race.over = true;
  }

  remotePos(m) {
    const r = this.remote.get(m.id);
    if (!r || !r.alive) return;
    r.samples.push({ t: m.t, y: m.y, vy: m.vy || 0 });
    if (r.samples.length > 30) r.samples.shift();
    const entry = this.race?.list.get(m.id);
    if (entry && Number.isFinite(m.l)) {
      // соперник потерял сердечко — пара перьев от его птички
      if (m.l < entry.lives) this.particles.feathers(this.camX + BIRD_X, m.y, r.color, 5);
      entry.lives = m.l;
    }
  }

  // соперник прислал пакость: { name, kind }
  remotePrank(m) {
    if (!this.isRace || this.mode !== 'play' || !this.bird.alive || !PRANKS.includes(m.kind)) return;
    this.pranked[m.kind] = BONUS.prank[m.kind];
    this.bigText(`${m.name} ПРИСЛАЛ ${PRANK_NAME[m.kind][0]}!`, '#ffd23f', 14, 1.8);
    this.audio.hurt();
  }

  remoteDead(m) {
    const entry = this.race?.list.get(m.id);
    if (entry) {
      entry.alive = false;
      entry.meters = m.meters;
    }
    const r = this.remote.get(m.id);
    if (!r || !r.alive) return;
    r.alive = false;
    const y = this.sampleY(r, this.t - REMOTE_DELAY) ?? 90;
    r.bird.alive = false;
    r.bird.y = y;
    r.bird.vy = -100;
    r.bird.spin = 0;
    r.deadX = this.camX + BIRD_X;
    this.particles.feathers(r.deadX, y, r.color, 10);
  }

  // ---------- цикл ----------
  loop = (now) => {
    // Следующий кадр заказываем сразу: даже если в кадре случится ошибка, игра не замрёт.
    requestAnimationFrame(this.loop);
    // Метка времени первого кадра бывает чуть раньше performance.now() в конструкторе,
    // поэтому dt не может быть отрицательным.
    const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000));
    this.last = Math.max(this.last, now);
    try {
      this.resize();
      this.update(dt, now);
      this.render();
    } catch (e) {
      console.error(e);
    }
  };

  update(dt, now) {
    this.clock += dt;
    this.shake = Math.max(0, this.shake - dt * 18);
    this.fx = this.fx.filter((f) => (f.age += dt) < f.dur);
    const b = this.bird;

    switch (this.mode) {
      case 'attract':
        this.camX += 35 * dt;
        b.y = 84 + Math.sin(this.clock * 2) * 14;
        b.vy = Math.cos(this.clock * 2) * 28;
        b.animate(dt, b.vy < 0);
        break;

      case 'ready':
        b.y = 90 + Math.sin(this.clock * 3) * 4;
        b.vy = 0;
        b.animate(dt, true);
        if (this.held) {
          this.mode = 'play';
          this.acc = 0;
          this.audio.flap();
        }
        break;

      case 'countdown': {
        const left = this.race.startLocal - now;
        const n = Math.ceil(left / 1000);
        if (n !== this.lastCount && n >= 1 && n <= 3) {
          this.lastCount = n;
          this.audio.beep();
          this.bigText(String(n), '#ffffff', 40, 0.9);
        }
        b.y = 90 + Math.sin(this.clock * 3) * 4;
        b.animate(dt, true);
        if (left <= 0) {
          this.mode = 'play';
          this.audio.go();
          this.bigText('GO!', '#ffd23f', 44, 0.9);
        }
        break;
      }

      case 'play':
      case 'spectate':
        this.simulate(dt, now);
        break;

      case 'finish':
        // птичка спокойно летит дальше, мир едет, потом — экран со звёздами
        this.t += dt;
        this.camX = distAt(this.t, this.profile.world);
        b.y += (80 - b.y) * Math.min(1, dt * 2);
        b.vy = 0;
        b.animate(dt, true);
        this.finishTimer += dt;
        if (this.finishTimer > 1.6 && !this.overShown) {
          this.overShown = true;
          this.hooks.onLevelOver?.(this.result);
        }
        break;

      case 'dead':
        b.fall(dt);
        b.animate(dt, false);
        this.deadTimer += dt;
        if (this.deadTimer > 0.9 && !this.overShown) {
          this.overShown = true;
          if (this.level) this.hooks.onLevelOver?.(this.result);
          else this.hooks.onSoloOver?.(this.result);
        }
        break;
    }
    this.particles.update(dt);
  }

  simulate(dt, now) {
    if (this.isRace) {
      // время забега общее для всех: догоняем его фиксированными шагами
      const target = (now - this.race.startLocal) / 1000;
      let steps = 0;
      while (this.t + SIM_STEP <= target && steps < 400) {
        this.step(SIM_STEP);
        steps++;
      }
    } else {
      this.acc += dt;
      while (this.acc >= SIM_STEP) {
        this.step(SIM_STEP);
        this.acc -= SIM_STEP;
        if (this.mode !== 'play') {
          this.acc = 0;
          break;
        }
      }
    }
    const b = this.bird;
    if (this.isRace && b.alive && this.mode === 'play') {
      this.sendT += dt;
      if (this.sendT >= 1 / SEND_RATE || this.lives !== this.sentLives) {
        this.sendT = 0;
        this.sentLives = this.lives;
        this.hooks.onPos?.(this.t, b.y, b.vy, this.lives);
      }
    }
    if (!b.alive) b.fall(dt);
    b.animate(dt, this.held && b.alive);
    for (const r of this.remote.values()) {
      if (r.alive) {
        const s = r.samples[r.samples.length - 1];
        r.bird.vy = s ? s.vy : 0;
        r.bird.animate(dt, r.bird.vy < 0);
      } else {
        r.bird.fall(dt);
        r.bird.animate(dt, false);
      }
    }
    this.track.prune(this.camX - 80);
  }

  step(dt) {
    // замедление: мир (скорость и препятствия) едет медленнее, птичка — как обычно
    const slow = !this.isRace && this.bonus.slow > 0 && this.mode === 'play';
    this.t += slow ? dt * BONUS.slowFactor : dt;
    this.camX = distAt(this.t, this.profile.world);
    const tr = this.track;
    tr.ensure(this.camX + VIEW.W_MAX + 160);
    const b = this.bird;
    if (!b.alive || this.mode !== 'play') return;
    const bx = this.camX + BIRD_X;

    if (this.invuln > 0) this.invuln -= dt;
    for (const k of TIMED) {
      if (this.bonus[k] <= 0) continue;
      this.bonus[k] -= dt;
      // кончился призрак или малютка — чуть-чуть неуязвимости, чтобы не застрять в столбе
      if (this.bonus[k] <= 0 && (k === 'ghost' || k === 'small')) this.invuln = Math.max(this.invuln, BONUS.afterGrace);
    }
    for (const k of PRANKS) if (this.pranked[k] > 0) this.pranked[k] -= dt;

    let ay = 0;
    for (const o of tr.obstacles) if (o.force) ay += o.force(bx, b.y, this.t);
    if (this.pranked.wind > 0) ay += BONUS.windForce;
    const wi = Math.floor(bx / WORLD.every) + this.worldOffset;
    const wname = worldAt(wi);
    if (wi !== this.worldIdx) {
      this.worldIdx = wi;
      this.bigText(WORLD.title[wname] || '', '#ffffff', 22, 1.4);
    }
    if (b.step(dt, this.held, ay, WORLD.physics[wname])) {
      // земля: подбрасывает вверх и отнимает сердечко (если птичка не мигает)
      b.y = GROUND_Y - BIRD_R - 1;
      b.vy = -PHYSICS.maxUp;
      b.thrust = 0;
      if (this.invuln <= 0 && this.hurt()) return;
    }

    if (this.invuln <= 0 && this.bonus.ghost <= 0) {
      const r = this.bonus.small > 0 ? BIRD_R / 2 : BIRD_R;
      for (const o of tr.obstacles) {
        if (o.x1 < bx - 20 || o.x0 > bx + 20) continue;
        if (o.collide(bx, b.y, r, this.t, this.camX)) {
          if (this.hurt()) return;
          break;
        }
      }
    }

    const max = this.profile.lives;
    const magnet = this.bonus.magnet > 0;
    for (const c of tr.coins) {
      if (c.taken) continue;
      let dx = c.x - bx, dy = c.y - b.y;
      if (magnet && c.kind === 'coin' && dx * dx + dy * dy < BONUS.magnetR * BONUS.magnetR) {
        // магнит: монетка летит к птичке
        const d = Math.hypot(dx, dy) || 1;
        const s = Math.min(d, BONUS.magnetSpeed * dt);
        c.x -= (dx / d) * s;
        c.y -= (dy / d) * s;
        dx = c.x - bx;
        dy = c.y - b.y;
      }
      if (dx * dx + dy * dy >= (c.kind === 'coin' ? 100 : 144)) continue;
      c.taken = true;
      this.particles.sparkle(c.x, c.y);
      if (c.kind !== 'coin' && c.kind !== 'heart') {
        this.takeBonus(c.kind);
      } else if (c.kind === 'heart') {
        if (this.lives < max) this.gainHeart();
        else this.heartProgress = LIVES.coinsPerHeart; // все целы — сердечко «в запасе»
        this.audio.heart();
      } else {
        const n = this.bonus.double > 0 ? 2 : 1;
        this.coins += n;
        this.heartProgress = Math.min(LIVES.coinsPerHeart, this.heartProgress + n);
        this.audio.coin();
      }
    }
    // обмен: накопили монеток на сердечко — и есть куда его положить
    if (this.heartProgress >= LIVES.coinsPerHeart && this.lives < max) {
      this.heartProgress = 0;
      this.gainHeart();
      this.audio.heart();
    }

    if (this.level && this.meters() >= this.level.meters) {
      this.finishLevel();
      return;
    }

    if (!this.isRace && !this.recordShown && this.bestAtStart > 0 && this.meters() > this.bestAtStart) {
      this.recordShown = true;
      this.bigText('NEW RECORD!', '#ffd23f', 24, 1.6);
      this.audio.record();
    }
  }

  takeBonus(kind) {
    if (kind === 'prank') {
      // пакость улетает соперникам: тучка или ветер (выбор случайный — на трассу не влияет)
      const p = PRANKS[Math.floor(Math.random() * PRANKS.length)];
      this.bigText(`${PRANK_NAME[p][1]} ДЛЯ ВСЕХ!`, '#d5dbe2', 16, 1.3);
      this.audio.bonus();
      this.hooks.onPrank?.(p);
      return;
    }
    if (kind === 'shield') this.shield = true;
    else this.bonus[kind] = BONUS.dur[kind];
    const [text, color] = BONUS_TEXT[kind];
    this.bigText(text, color, 20, 1.1);
    this.audio.bonus();
  }

  // Удар: минус сердечко. Возвращает true, если сердечки кончились.
  hurt() {
    if (this.shield) {
      // щит лопается вместо сердечка
      this.shield = false;
      this.invuln = LIVES.invuln;
      this.shake = 3;
      this.particles.sparkle(this.camX + BIRD_X, this.bird.y);
      this.audio.pop();
      return false;
    }
    this.hurts++;
    this.lives--;
    if (this.lives <= 0) {
      this.die();
      return true;
    }
    const b = this.bird;
    this.invuln = LIVES.invuln;
    this.shake = 4;
    this.particles.feathers(this.camX + BIRD_X, b.y, b.color, 6);
    this.audio.hurt();
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40);
    return false;
  }

  // Долетели до финишной ленты
  finishLevel() {
    const L = this.level;
    const half = this.coins * 2 >= L.total;
    const clean = this.hurts === 0;
    this.result = {
      level: L.n, finished: true, meters: L.meters, goal: L.meters,
      coins: this.coins, total: L.total, half, clean,
      stars: 1 + (half ? 1 : 0) + (clean ? 1 : 0),
    };
    this.mode = 'finish';
    this.finishTimer = 0;
    this.overShown = false;
    this.bigText('ФИНИШ!', '#ffd23f', 32, 1.6);
    this.audio.record();
    for (let i = 0; i < 6; i++) this.particles.sparkle(this.camX + BIRD_X + 10 + i * 6, 30 + i * 22);
  }

  gainHeart() {
    this.lives = Math.min(this.profile.lives, this.lives + 1);
    this.bigText('+1 ♥', '#ff5a6e', 20, 0.9);
  }

  die() {
    const b = this.bird;
    this.lives = 0;
    b.alive = false;
    b.vy = -120;
    b.spin = b.angle;
    b.deadX = this.camX + BIRD_X;
    this.particles.feathers(b.deadX, b.y, b.color, 18);
    this.shake = 7;
    this.audio.hit();
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(80);
    const meters = this.meters();
    if (this.isRace) {
      this.mode = 'spectate';
      const me = this.race.list.get(this.race.myId);
      if (me) {
        me.alive = false;
        me.meters = meters;
      }
      this.hooks.onDead?.(meters, this.coins);
    } else if (this.level) {
      this.mode = 'dead';
      this.deadTimer = 0;
      this.overShown = false;
      const L = this.level;
      this.result = { level: L.n, finished: false, meters, goal: L.meters, coins: this.coins, total: L.total, stars: 0 };
    } else {
      this.mode = 'dead';
      this.deadTimer = 0;
      this.overShown = false;
      this.result = {
        meters,
        coins: this.coins,
        best: Math.max(this.bestAtStart, meters),
        newRecord: this.bestAtStart > 0 && meters > this.bestAtStart,
      };
    }
  }

  // y чужой птички в момент rt: интерполяция между полученными точками
  sampleY(r, rt) {
    const s = r.samples;
    if (!s.length) return null;
    if (rt <= s[0].t) return s[0].y;
    for (let i = s.length - 1; i > 0; i--) {
      const a = s[i - 1], b = s[i];
      if (rt >= a.t && rt <= b.t) return a.y + ((b.y - a.y) * (rt - a.t)) / (b.t - a.t || 1);
    }
    const l = s[s.length - 1];
    return clamp(l.y + l.vy * Math.min(0.15, rt - l.t), 0, 170);
  }

  // ---------- отрисовка ----------
  render() {
    const c = this.ctx, W = this.W;
    const cx = Math.floor(this.camX);
    c.fillStyle = '#4fa8e6';
    c.fillRect(0, 0, W, VIEW.H);
    c.save();
    if (this.shake > 0.5) {
      c.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
    }
    this.world.drawBack(c, cx, W, this.clock);
    if (this.track) {
      for (const o of this.track.obstacles) {
        if (o.x1 >= cx - 10 && o.x0 <= cx + W + 10) o.draw(c, cx, this.t, W, this.camX);
      }
    }
    if (this.level) this.drawFinish(c, cx);
    this.world.drawGround(c, cx, W);
    if (this.track) {
      for (const coin of this.track.coins) {
        if (coin.taken || coin.x < cx - 8 || coin.x > cx + W + 8) continue;
        if (coin.kind === 'heart') {
          // сердечко на трассе: покачивается и мерцает
          const h = getHeart(true);
          const by = Math.round(coin.y - 4 + Math.sin(this.clock * 4 + coin.x) * 2);
          c.drawImage(h, coin.x - cx - 4, by);
          if (Math.floor(this.clock * 6 + coin.x) % 6 === 0) {
            c.fillStyle = '#ffffff';
            c.fillRect(coin.x - cx + 5, by - 2, 1, 1);
          }
        } else if (coin.kind === 'coin') {
          drawCoin(c, coin.x - cx, coin.y, this.clock);
        } else {
          drawBonus(c, coin.kind, coin.x - cx, coin.y, this.clock);
        }
      }
    }
    this.drawRemotes(c, cx);
    const b = this.bird;
    const blink = b.alive && this.invuln > 0 && Math.floor(this.clock * 14) % 2 === 0;
    const ghost = b.alive && this.bonus.ghost > 0;
    const small = b.alive && this.bonus.small > 0;
    b.draw(c, b.alive ? BIRD_X : b.deadX - cx, b.y, blink ? 0.3 : ghost ? 0.45 : 1, small ? 0.5 : 1);
    if (b.alive && this.shield && !b.hidden) {
      // пузырь щита вокруг птички
      const by = Math.round(b.y);
      const r = small ? 6 : 10;
      c.globalAlpha = 0.3;
      c.fillStyle = '#7fd8ff';
      fillCircle(c, BIRD_X, by, r);
      // белый контур пузыря
      c.globalAlpha = 0.85;
      c.fillStyle = '#ffffff';
      for (let i = -r; i <= r; i++) {
        const k = Math.round(Math.sqrt(r * r - i * i));
        c.fillRect(BIRD_X + i, by - k, 1, 1);
        c.fillRect(BIRD_X + i, by + k, 1, 1);
        c.fillRect(BIRD_X - k, by + i, 1, 1);
        c.fillRect(BIRD_X + k, by + i, 1, 1);
      }
      c.globalAlpha = 1;
      c.fillRect(BIRD_X - r + 3, by - r + 3, 2, 1);
      c.fillRect(BIRD_X - r + 2, by - r + 4, 1, 2);
    }
    this.particles.draw(c, cx);
    c.restore();
    this.drawPranks(c);
    this.drawHUD(c);
  }

  // финишная лента: клетчатая полоса от земли до неба и флажок
  drawFinish(c, cx) {
    const x = Math.round(this.level.finishX - cx) + 4;
    if (x < -12 || x > this.W + 12) return;
    c.fillStyle = PAL.outline;
    c.fillRect(x - 1, 0, 8, GROUND_Y);
    for (let y = 0; y < GROUND_Y; y += 3) {
      for (let k = 0; k < 2; k++) {
        c.fillStyle = ((y / 3 + k) & 1) ? '#ffffff' : '#2b1d14';
        c.fillRect(x + k * 3, y, 3, 3);
      }
    }
    // флажок наверху
    const wave = Math.floor(this.clock * 6) & 1;
    c.fillStyle = PAL.outline;
    c.fillRect(x + 6, 6, 14, 10 + wave);
    c.fillStyle = '#e63946';
    c.fillRect(x + 7, 7, 12, 8 + wave);
    c.fillStyle = '#ffffff';
    c.fillRect(x + 9, 9, 3, 1);
  }

  drawRemotes(c, cx) {
    const rt = this.t - REMOTE_DELAY;
    for (const r of this.remote.values()) {
      if (r.alive) {
        const y = this.sampleY(r, rt);
        if (y == null) continue;
        r.bird.y = y;
        r.bird.draw(c, BIRD_X, y, 0.5);
        c.globalAlpha = 0.8;
        drawText(c, r.name, BIRD_X, y - 20, 8, r.color);
        c.globalAlpha = 1;
      } else if (!r.bird.hidden) {
        r.bird.draw(c, r.deadX - cx, r.bird.y, 0.5);
      }
    }
  }

  drawHUD(c) {
    const W = this.W;
    if (this.mode === 'attract') return;

    if (this.mode === 'ready') {
      if (this.level) drawText(c, `УРОВЕНЬ ${this.level.n + 1} · ${this.level.meters} м`, W / 2, 6, 10, '#ffd23f');
      else if (this.bestAtStart > 0) drawText(c, `РЕКОРД ${this.bestAtStart} м`, W / 2, 6, 10, '#ffd23f');
      if (Math.floor(this.clock * 2.5) % 2 === 0) drawText(c, 'ДЕРЖИ ПАЛЕЦ — ЛЕТИ ВВЕРХ!', W / 2, 128, 12, '#ffffff');
      this.drawFinger(c, W / 2, 104);
    } else {
      if (this.level) {
        // уровень: «120 / 300 м» и полоска до финиша
        const m = Math.min(this.meters(), this.level.meters);
        drawText(c, `${m} / ${this.level.meters} м`, W / 2, 3, 14, '#ffffff');
        const bw = 60, bx = Math.round(W / 2 - bw / 2);
        c.fillStyle = PAL.outline;
        c.fillRect(bx - 1, 20, bw + 2, 4);
        c.fillStyle = '#5a4a3a';
        c.fillRect(bx, 21, bw, 2);
        c.fillStyle = '#6cd04a';
        c.fillRect(bx, 21, Math.round((bw * m) / this.level.meters), 2);
      } else {
        drawText(c, `${this.meters()} м`, W / 2, 3, 16, '#ffffff');
      }
      this.drawLives(c);
      this.drawBonuses(c);
    }

    if (this.isRace) this.drawRaceList(c);
    if (this.isRace && this.mode === 'spectate' && !this.race.over && Math.floor(this.clock * 2) % 2 === 0) {
      const watching = this.race.list.has(this.race.myId) ? 'ТЫ ВЫБЫЛ — СМОТРИ ДРУГИХ' : 'ИДЁТ ЗАБЕГ — СМОТРИ';
      drawText(c, watching, W / 2, 140, 10, '#ffffff');
    }

    for (const f of this.fx) {
      const p = f.age / f.dur;
      const size = p < 0.15 ? Math.round(f.size * (1 + 0.6 * (1 - p / 0.15))) : f.size;
      c.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1;
      const h = Math.ceil(size * 1.3) + 6;
      drawText(c, f.text, W / 2, 62 - h / 2, size, f.color);
      c.globalAlpha = 1;
    }
  }

  // Сердечки, монетки и полоска «монетки → сердечко» в левом верхнем углу
  drawLives(c) {
    if (this.bird.hidden) return;
    const max = this.profile.lives;
    const flash = this.invuln > 0 && Math.floor(this.clock * 8) % 2 === 0;
    for (let i = 0; i < max; i++) {
      const full = i < this.lives;
      if (!full && i === this.lives && flash) continue; // только что потерянное мигает
      c.drawImage(getHeart(full), 3 + i * 10, 3);
    }
    drawCoin(c, 8, 18, 0);
    drawText(c, String(this.coins), 14, 11, 12, '#ffd23f', PAL.outline, 'left');
    // полоска до следующего сердечка
    const bw = 28, p = this.heartProgress / LIVES.coinsPerHeart;
    const full = p >= 1;
    c.fillStyle = PAL.outline;
    c.fillRect(3, 27, bw + 2, 4);
    c.fillStyle = '#5a4a3a';
    c.fillRect(4, 28, bw, 2);
    c.fillStyle = full && Math.floor(this.clock * 4) % 2 === 0 ? '#ff5a6e' : '#ffd23f';
    c.fillRect(4, 28, Math.round(bw * Math.min(1, p)), 2);
    if (full) c.drawImage(getHeart(true), bw + 7, 25);
  }

  // Пакости поверх мира: тучка закрывает кусок экрана впереди, ветер — штрихи вниз
  drawPranks(c) {
    if (!this.bird.alive) return;
    const W = this.W, H = VIEW.H;
    const wind = this.pranked.wind;
    if (wind > 0) {
      c.globalAlpha = Math.min(1, wind / 0.5, (BONUS.prank.wind - wind) / 0.3) * 0.7;
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 18; i++) {
        const x = Math.round((((i * 53 - this.clock * 50) % (W + 20)) + W + 20) % (W + 20)) - 10;
        const y = Math.round((i * 29 + this.clock * 240) % (H + 20)) - 10;
        c.fillRect(x, y, 1, 4);
        c.fillRect(x - 1, y + 4, 1, 4);
      }
      c.globalAlpha = 1;
    }
    const cloud = this.pranked.cloud;
    if (cloud > 0) {
      const img = getBigCloud();
      const a = Math.min(1, cloud / 0.6, (BONUS.prank.cloud - cloud) / 0.3);
      const x = Math.round(W * 0.42 + Math.sin(this.clock * 0.8) * 16);
      const y = Math.round(42 + Math.sin(this.clock * 0.6) * 14);
      c.globalAlpha = a * 0.95;
      c.drawImage(img, x, y);
      // капельки дождя
      c.fillStyle = '#3a86ff';
      for (let i = 0; i < 10; i++) {
        const dx = x + 14 + ((i * 37) % 92);
        const dy = y + 60 + ((this.clock * 90 + i * 17) % 30);
        c.fillRect(dx, Math.round(dy), 1, 2);
      }
      c.globalAlpha = 1;
    }
  }

  // Действующие бонусы и пакости: значки с полоской оставшегося времени под метрами
  drawBonuses(c) {
    if (!this.bird.alive) return;
    const list = [];
    if (this.shield) list.push(['shield', 1, 99]);
    for (const k of TIMED) if (this.bonus[k] > 0) list.push([k, this.bonus[k] / BONUS.dur[k], BONUS.dur[k]]);
    for (const k of PRANKS) if (this.pranked[k] > 0) list.push([k, this.pranked[k] / BONUS.prank[k], BONUS.prank[k]]);
    let x = Math.round(this.W / 2 - (list.length * 14 - 3) / 2);
    for (const [k, p, dur] of list) {
      const left = p * dur;
      // последние 1.5 с значок мигает: «скоро кончится»
      if (!(left < 1.5 && Math.floor(this.clock * 8) % 2 === 0)) c.drawImage(getBonusIcon(k), x, 24);
      if (k !== 'shield') {
        c.fillStyle = PAL.outline;
        c.fillRect(x, 36, 11, 3);
        c.fillStyle = '#ffffff';
        c.fillRect(x + 1, 37, Math.max(0, Math.round(9 * p)), 1);
      }
      x += 14;
    }
  }

  drawRaceList(c) {
    const list = [...this.race.list.values()].sort((a, b) => (b.alive - a.alive) || (b.meters - a.meters));
    const m = this.meters();
    list.slice(0, 8).forEach((p, i) => {
      const y = 35 + i * 10;
      c.fillStyle = PAL.outline;
      c.fillRect(3, y + 2, 7, 7);
      c.fillStyle = BIRD_COLORS[p.color] || '#fff';
      c.fillRect(4, y + 3, 5, 5);
      const txt = `${p.name} ${p.alive ? m : p.meters}`;
      c.globalAlpha = p.alive ? 1 : 0.5;
      const img = drawText(c, txt, 12, y, 8, p.id === this.race.myId ? '#ffd23f' : '#ffffff', PAL.outline, 'left');
      c.globalAlpha = 1;
      if (p.alive) {
        // маленькие сердечки соперника
        const lives = p.id === this.race.myId ? this.lives : p.lives;
        for (let k = 0; k < lives; k++) {
          const hx = 12 + img.width + 1 + k * 5;
          c.fillStyle = PAL.outline;
          c.fillRect(hx, y + 3, 5, 5);
          c.fillStyle = '#ff3b55';
          c.fillRect(hx + 1, y + 4, 3, 3);
        }
      }
    });
  }

  // пиксельный «палец», который нажимает
  drawFinger(c, x, y) {
    const press = Math.floor(this.clock * 2.5) % 2 === 0 ? 2 : 0;
    x = Math.round(x);
    y = Math.round(y) + press;
    c.fillStyle = PAL.outline;
    c.fillRect(x - 3, y - 10, 7, 18);
    c.fillRect(x - 6, y - 1, 13, 10);
    c.fillStyle = '#ffd9b3';
    c.fillRect(x - 2, y - 9, 5, 17);
    c.fillRect(x - 5, y, 11, 8);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 1, y - 8, 3, 3);
    if (press) {
      c.fillStyle = '#ffffff';
      c.fillRect(x - 10, y - 12, 2, 1);
      c.fillRect(x + 9, y - 12, 2, 1);
      c.fillRect(x - 9, y - 16, 1, 2);
      c.fillRect(x + 9, y - 16, 1, 2);
    }
  }
}
