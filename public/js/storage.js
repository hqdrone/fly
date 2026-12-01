// Локальные настройки (localStorage) и API рекордов на сервере.
const KEY = 'fly.v1';

export class Storage {
  constructor() {
    this.d = { name: 'ПАП', color: 0, muted: false, best: 0, bestKids: 0, kids: false, coins: 0, levels: {}, skins: ['none'], skin: 'none' };
    try {
      Object.assign(this.d, JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch {
      // приватный режим и т.п. — работаем без сохранения
    }
  }
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch {
      // ignore
    }
  }
  get name() { return this.d.name; }
  set name(v) { this.d.name = v; this.save(); }
  get color() { return this.d.color; }
  set color(v) { this.d.color = v; this.save(); }
  get muted() { return this.d.muted; }
  set muted(v) { this.d.muted = v; this.save(); }
  get kids() { return this.d.kids; }
  set kids(v) { this.d.kids = !!v; this.save(); }
  // рекорд детского режима хранится отдельно
  get best() { return this.d.kids ? this.d.bestKids : this.d.best; }
  get coins() { return this.d.coins; }

  // звёзды уровней: { номер: 0..3 }, хранится лучшее
  levelStars(i) { return this.d.levels?.[i] || 0; }
  setLevelStars(i, stars) {
    this.d.levels ||= {};
    if (stars > this.levelStars(i)) {
      this.d.levels[i] = stars;
      this.save();
    }
  }
  levelOpen(i) { return i === 0 || this.levelStars(i - 1) > 0; }

  // наряды
  get skin() { return this.d.skin; }
  set skin(v) { this.d.skin = v; this.save(); }
  owns(id) { return id === 'none' || (this.d.skins || []).includes(id); }
  // купить за монетки; true — получилось
  buy(id, price) {
    if (this.owns(id)) return true;
    if (this.d.coins < price) return false;
    this.d.coins -= price;
    this.d.skins = [...(this.d.skins || []), id];
    this.save();
    return true;
  }

  submitBest(meters) {
    const key = this.d.kids ? 'bestKids' : 'best';
    if (meters > this.d[key]) {
      this.d[key] = meters;
      this.save();
      return true;
    }
    return false;
  }
  addCoins(n) {
    this.d.coins += n;
    this.save();
  }
}

// Есть ли сервер? На GitHub Pages его нет — тогда только одиночная игра.
export async function probeServer() {
  try {
    const r = await fetch('api/info', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.server ? j : null;
  } catch {
    return null;
  }
}

export async function fetchRecords() {
  const r = await fetch('api/records', { cache: 'no-store' });
  return r.json();
}

export function submitScore(name, score, kids = false) {
  return fetch('api/score', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: kids ? 'soloKids' : 'solo', name, score }),
  }).catch(() => {});
}
