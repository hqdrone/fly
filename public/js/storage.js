// Локальные настройки (localStorage) и API рекордов на сервере.
const KEY = 'fly.v1';

export class Storage {
  constructor() {
    this.d = { name: 'ПАП', color: 0, muted: false, best: 0, coins: 0 };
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
  get best() { return this.d.best; }
  get coins() { return this.d.coins; }

  submitBest(meters) {
    if (meters > this.d.best) {
      this.d.best = meters;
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

export function submitScore(name, score) {
  return fetch('api/score', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'solo', name, score }),
  }).catch(() => {});
}
