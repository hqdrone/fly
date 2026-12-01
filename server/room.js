// Одна общая комната для всей семьи.
// Сервер не считает физику: раздаёт seed и время старта, пересылает позиции,
// собирает выбывания и объявляет итоги.
import { cleanName } from './records.js';

const COUNTDOWN_MS = 3300; // 3-2-1 + небольшой запас на сеть
const MAX_RACE_MS = 20 * 60 * 1000;
const COLORS = 8;
const PRANKS = ['cloud', 'wind']; // «пакости» соперникам
const PRANK_COOLDOWN_MS = 1000;

export class Room {
  constructor(records) {
    this.records = records;
    this.players = new Map(); // id -> player
    this.nextId = 1;
    this.race = null; // { seed, startAt, part: Map(id -> {id,name,color,alive,meters}) }
  }

  join(ws) {
    const p = { id: this.nextId++, ws, name: '???', color: 0, skin: 'none', joined: false, meters: 0 };
    ws.on('message', (data) => {
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        return;
      }
      if (m && typeof m.type === 'string') this.onMessage(p, m);
    });
    ws.on('close', () => this.leave(p));
    ws.on('error', () => {});
  }

  onMessage(p, m) {
    switch (m.type) {
      case 'hello': {
        p.name = cleanName(m.name) || '???';
        p.color = Math.abs(Math.floor(Number(m.color) || 0)) % COLORS;
        p.skin = typeof m.skin === 'string' && /^[a-z]{1,12}$/.test(m.skin) ? m.skin : 'none'; // наряд
        p.joined = true;
        this.players.set(p.id, p);
        this.send(p, { type: 'welcome', id: p.id });
        if (this.race) this.send(p, this.raceMessage());
        this.broadcastRoom();
        break;
      }
      case 'ping':
        this.send(p, { type: 'pong', c: m.c });
        break;
      case 'start':
        if (p.joined && !this.race) this.startRace(m.kids === true);
        break;
      case 'pos': {
        const r = this.race && this.race.part.get(p.id);
        if (!r || !r.alive) return;
        const t = Number(m.t), y = Number(m.y), vy = Number(m.vy) || 0;
        const l = Math.max(0, Math.min(9, Math.floor(Number(m.l) || 0))); // сердечки
        if (!Number.isFinite(t) || !Number.isFinite(y)) return;
        this.broadcast({ type: 'pos', id: p.id, t, y, vy, l }, p.id);
        break;
      }
      case 'prank': {
        // подобрал пакость — пересылаем всем остальным, кто в забеге
        const r = this.race && this.race.part.get(p.id);
        if (!r || !r.alive || !PRANKS.includes(m.kind)) return;
        const now = Date.now();
        if (now - (p.lastPrank || 0) < PRANK_COOLDOWN_MS) return;
        p.lastPrank = now;
        this.broadcast({ type: 'prank', from: p.id, name: p.name, kind: m.kind }, p.id);
        break;
      }
      case 'dead':
        this.playerDead(p.id, m.meters);
        break;
    }
  }

  raceMessage() {
    const r = this.race;
    return {
      type: 'race',
      seed: r.seed,
      kids: r.kids,
      startIn: r.startAt - Date.now(),
      participants: [...r.part.values()],
    };
  }

  // kids — детский профиль сложности, его выбирает тот, кто нажал «Старт!»
  startRace(kids = false) {
    const part = new Map();
    for (const p of this.players.values()) {
      if (p.joined) part.set(p.id, { id: p.id, name: p.name, color: p.color, skin: p.skin, alive: true, meters: 0 });
    }
    if (part.size === 0) return;
    this.race = {
      seed: (Math.random() * 0xffffffff) >>> 0,
      kids,
      startAt: Date.now() + COUNTDOWN_MS,
      part,
      timer: setTimeout(() => this.finish(), MAX_RACE_MS + COUNTDOWN_MS),
    };
    this.broadcast(this.raceMessage());
    this.broadcastRoom();
    console.log(`Забег${kids ? ' 🐣' : ''}! Участников: ${part.size}`);
  }

  playerDead(id, meters) {
    const r = this.race && this.race.part.get(id);
    if (!r || !r.alive) return;
    r.alive = false;
    r.meters = Math.max(0, Math.min(1e6, Math.floor(Number(meters) || 0)));
    this.broadcast({ type: 'dead', id, meters: r.meters });
    if ([...this.race.part.values()].every((x) => !x.alive)) this.finish();
  }

  finish() {
    const race = this.race;
    if (!race) return;
    clearTimeout(race.timer);
    this.race = null;
    const list = [...race.part.values()].sort((a, b) => b.meters - a.meters);
    const results = list.map((r, i) => ({ id: r.id, name: r.name, color: r.color, meters: r.meters, place: i + 1 }));
    for (const r of results) this.records.submit(race.kids ? 'raceKids' : 'race', r.name, r.meters);
    if (results.length > 1 && results[0].meters > 0) this.records.addWin(results[0].name);
    this.broadcast({ type: 'results', results });
    this.broadcastRoom();
    console.log('Итоги:', results.map((r) => `${r.place}. ${r.name} ${r.meters} м`).join(', '));
  }

  leave(p) {
    if (!this.players.has(p.id)) return;
    this.players.delete(p.id);
    if (this.race) {
      const r = this.race.part.get(p.id);
      if (r && r.alive) this.playerDead(p.id, r.meters);
    }
    this.broadcastRoom();
  }

  broadcastRoom() {
    const players = [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color }));
    this.broadcast({ type: 'room', players, racing: !!this.race });
  }

  send(p, msg) {
    if (p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
  }

  broadcast(msg, exceptId = null) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) {
      if (p.id !== exceptId && p.ws.readyState === 1) p.ws.send(s);
    }
  }
}
