// Таблица рекордов семьи: JSON-файл на диске.
// Для каждого имени хранится только лучший результат.
import fs from 'node:fs';
import path from 'node:path';

const NAME_RE = /^[A-ZА-ЯЁ]{3}$/u;
const MAX_ENTRIES = 20;

export function cleanName(name) {
  const n = String(name || '').toUpperCase().trim().slice(0, 3);
  return NAME_RE.test(n) ? n : null;
}

export class Records {
  constructor(file) {
    this.file = file;
    this.data = { solo: [], race: [], soloKids: [], raceKids: [], wins: {} };
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      this.data = { ...this.data, ...raw };
    } catch {
      // файла ещё нет — начнём с пустой таблицы
    }
  }

  get() {
    return this.data;
  }

  // mode: 'solo' | 'race' | 'soloKids' | 'raceKids' (детский режим 🐣). Возвращает true, если это новый личный рекорд.
  submit(mode, name, score) {
    const list = this.data[mode];
    const n = cleanName(name);
    const s = Math.floor(Number(score));
    if (!list || !n || !Number.isFinite(s) || s <= 0 || s > 1e7) return false;
    const date = new Date().toISOString().slice(0, 10);
    const existing = list.find((e) => e.name === n);
    if (existing) {
      if (s <= existing.score) return false;
      existing.score = s;
      existing.date = date;
    } else {
      list.push({ name: n, score: s, date });
    }
    list.sort((a, b) => b.score - a.score);
    list.length = Math.min(list.length, MAX_ENTRIES);
    this.save();
    return true;
  }

  addWin(name) {
    const n = cleanName(name);
    if (!n) return;
    this.data.wins[n] = (this.data.wins[n] || 0) + 1;
    this.save();
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (e) {
      console.error('Не удалось сохранить рекорды:', e.message);
    }
  }
}
