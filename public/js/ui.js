// HTML-экраны поверх канваса: меню, лобби, «Ещё раз», итоги, рекорды.
import { BIRD_COLORS } from './gfx.js';
import { LEVELS, SKINS } from './config.js';
import { Bird } from './bird.js';

const $ = (id) => document.getElementById(id);
const LETTERS = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const PRESETS = ['ПАП', 'МАМ', 'СЫН', 'ДОЧ'];
const MEDALS = ['🥇', '🥈', '🥉'];
const WORLD_ICONS = ['🏡', '🌲', '❄️', '🌃', '🚀']; // по номеру мира

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const dot = (color) => `<span class="dot" style="background:${BIRD_COLORS[color] || '#fff'}"></span>`;

export class UI {
  constructor(storage) {
    this.storage = storage;
    this.handlers = {};
    this.screens = [...document.querySelectorAll('.screen')];
    this.current = null;
    this.slot = -1;
    this.buildMenu();
    this.bind();
  }

  on(ev, fn) {
    this.handlers[ev] = fn;
  }
  emit(ev, ...args) {
    this.handlers[ev]?.(...args);
  }

  show(id) {
    this.current = id;
    if (id === 'scr-menu') $('btn-shop').textContent = `👒 Наряды · 🪙 ${this.storage.coins}`;
    for (const s of this.screens) s.classList.toggle('show', s.id === id);
    this.closeLetters();
  }
  hide() {
    this.show(null);
  }
  // пробел / Enter на экране = главная кнопка
  primary() {
    const s = this.current && $(this.current);
    s?.querySelector('[data-primary]:not([disabled])')?.click();
  }

  bind() {
    const click = (id, ev) => $(id).addEventListener('click', () => this.emit(ev));
    click('btn-solo', 'solo');
    click('btn-race', 'race');
    click('btn-records', 'records');
    click('btn-kids', 'kids');
    click('btn-levels', 'levels');
    click('btn-shop', 'shop');
    click('shop-back', 'menu');
    $('shop-grid').addEventListener('click', (e) => {
      const b = e.target.closest('.item');
      if (b) this.emit('skin', b.dataset.id);
    });
    click('levels-back', 'menu');
    click('lvl-menu', 'levels');
    click('lvl-again', 'level-again');
    click('lvl-next', 'level-next');
    $('levels-grid').addEventListener('click', (e) => {
      const b = e.target.closest('.lvl');
      if (b && !b.classList.contains('locked')) this.emit('level', Number(b.dataset.i));
    });
    click('over-again', 'solo');
    click('over-menu', 'menu');
    click('lobby-start', 'start');
    click('lobby-back', 'menu');
    click('results-again', 'start');
    click('results-menu', 'menu');
    click('records-back', 'back');
    $('btn-sound').addEventListener('click', () => this.emit('sound'));
  }

  // ---------- меню: имя и цвет ----------
  buildMenu() {
    const slots = $('name-slots');
    slots.innerHTML = [0, 1, 2].map((i) => `<button class="slot" data-i="${i}"></button>`).join('');
    slots.addEventListener('click', (e) => {
      const b = e.target.closest('.slot');
      if (b) this.openLetters(Number(b.dataset.i));
    });

    const letters = $('letters');
    letters.innerHTML = [...LETTERS].map((l) => `<button class="letter">${l}</button>`).join('');
    letters.addEventListener('click', (e) => {
      const b = e.target.closest('.letter');
      if (!b || this.slot < 0) return;
      const name = [...this.storage.name.padEnd(3, 'А')];
      name[this.slot] = b.textContent;
      this.storage.name = name.join('');
      this.renderName();
      if (this.slot < 2) this.openLetters(this.slot + 1);
      else this.closeLetters();
    });

    const presets = $('presets');
    presets.innerHTML = PRESETS.map((p) => `<button class="preset">${p}</button>`).join('');
    presets.addEventListener('click', (e) => {
      const b = e.target.closest('.preset');
      if (!b) return;
      this.storage.name = b.textContent;
      this.closeLetters();
      this.renderName();
    });

    const colors = $('colors');
    colors.innerHTML = BIRD_COLORS.map((c, i) => `<button class="swatch" data-i="${i}" style="background:${c}"></button>`).join('');
    colors.addEventListener('click', (e) => {
      const b = e.target.closest('.swatch');
      if (!b) return;
      this.storage.color = Number(b.dataset.i);
      this.renderColors();
      this.emit('color', this.storage.color);
    });

    this.renderName();
    this.renderColors();
  }

  openLetters(i) {
    this.slot = i;
    $('letters').hidden = false;
    this.renderName();
  }
  closeLetters() {
    this.slot = -1;
    $('letters').hidden = true;
    this.renderName();
  }

  renderName() {
    const name = this.storage.name;
    document.querySelectorAll('#name-slots .slot').forEach((b, i) => {
      b.textContent = name[i] || '?';
      b.classList.toggle('active', i === this.slot);
    });
    document.querySelectorAll('#presets .preset').forEach((b) => b.classList.toggle('active', b.textContent === name));
  }

  renderColors() {
    document.querySelectorAll('#colors .swatch').forEach((b) => b.classList.toggle('active', Number(b.dataset.i) === this.storage.color));
  }

  setKids(on) {
    const b = $('btn-kids');
    b.classList.toggle('on', on);
    b.textContent = on ? '🐣 Малыш: да' : '🐣 Малыш';
  }

  setSound(muted) {
    $('btn-sound').textContent = muted ? '🔇' : '🔊';
  }

  // info — ответ /api/info или null, если сервера нет (GitHub Pages)
  setServer(info) {
    $('btn-race').hidden = !info;
    const desktop = !matchMedia('(pointer: coarse)').matches;
    $('qr-box').hidden = !(info && desktop);
    if (info) {
      $('qr').innerHTML = info.qr;
      $('qr-url').textContent = info.url;
    }
  }

  // ---------- лобби ----------
  showLobby(players, myId, status) {
    $('lobby-list').innerHTML = players
      .map((p) => `<li>${dot(p.color)}<b>${esc(p.name)}</b>${p.id === myId ? ' <i>(ты)</i>' : ''}</li>`)
      .join('');
    $('lobby-hint').textContent = status || (players.length > 1 ? 'Все готовы? Жми «Старт!»' : 'Ждём остальных… Можно стартовать и одному');
    $('lobby-start').disabled = !!status;
    this.show('scr-lobby');
  }

  // ---------- одиночная: после падения ----------
  showOver(res) {
    $('over-dist').textContent = `${res.meters} м`;
    $('over-record').hidden = !res.newRecord;
    $('over-info').innerHTML = `Рекорд: <b>${res.best} м</b> · Монетки: <b>${res.coins}</b>`;
    this.show('scr-over');
  }

  // ---------- магазин нарядов ----------
  showShop() {
    const st = this.storage;
    $('shop-coins').textContent = `🪙 ${st.coins}`;
    const grid = $('shop-grid');
    grid.innerHTML = SKINS.map((s) => {
      const own = st.owns(s.id), on = st.skin === s.id;
      const cls = on ? ' on' : !own && st.coins < s.price ? ' poor' : '';
      const label = on ? 'Надето ✓' : own ? 'Надеть' : `🪙 ${s.price}`;
      return `<button class="item${cls}" data-id="${s.id}"><canvas width="26" height="24"></canvas><span>${s.name}</span><span class="price">${label}</span></button>`;
    }).join('');
    // превью: птичка своего цвета в наряде
    grid.querySelectorAll('.item').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      const bird = new Bird(BIRD_COLORS[st.color], b.dataset.id);
      bird.draw(c, 13, 14);
    });
    this.show('scr-shop');
  }

  // ---------- уровни ----------
  showLevels(storage) {
    $('levels-grid').innerHTML = LEVELS.map((L, i) => {
      const open = storage.levelOpen(i);
      const s = storage.levelStars(i);
      const stars = open ? '★'.repeat(s) + '☆'.repeat(3 - s) : '🔒';
      return `<button class="lvl${open ? '' : ' locked'}" data-i="${i}"><span>${i + 1}</span><span class="w">${WORLD_ICONS[L.world] || ''}</span><span class="st">${stars}</span></button>`;
    }).join('');
    this.show('scr-levels');
  }

  // res: { level, finished, stars, meters, goal, coins, total, half, clean }; hasNext — открыт ли следующий
  showLevelOver(res, hasNext) {
    $('lvl-title').textContent = res.finished ? `Уровень ${res.level + 1} пройден!` : 'Не долетел…';
    $('lvl-stars').innerHTML = [0, 1, 2]
      .map((i) => `<span class="${i < res.stars ? '' : 'off'}" style="animation-delay:${0.15 + i * 0.25}s">⭐</span>`)
      .join('');
    $('lvl-info').innerHTML = res.finished
      ? `Монетки: <b>${res.coins} из ${res.total}</b>${res.half ? ' ✓' : ''} · Сердечки: <b>${res.clean ? 'все целы ✓' : 'терял'}</b>`
      : `Пролетел <b>${res.meters} из ${res.goal} м</b>. Попробуй ещё!`;
    const next = $('lvl-next'), again = $('lvl-again');
    next.hidden = !(res.finished && hasNext);
    // главная кнопка (пробел/Enter): «Дальше», если можно, иначе «Ещё раз»
    next.toggleAttribute('data-primary', !next.hidden);
    again.toggleAttribute('data-primary', next.hidden);
    again.classList.toggle('big', next.hidden);
    this.show('scr-level-over');
  }

  // ---------- соревнование: итоги ----------
  showResults(results, myId) {
    $('results-list').innerHTML = results
      .map(
        (r) =>
          `<li class="${r.id === myId ? 'me' : ''}"><span class="place">${MEDALS[r.place - 1] || r.place + '.'}</span>${dot(r.color)}<b>${esc(r.name)}</b><span class="m">${r.meters} м</span></li>`
      )
      .join('');
    this.show('scr-results');
  }

  // ---------- рекорды ----------
  showRecords(data, local, kids = false) {
    $('records-title').textContent = kids ? 'Рекорды малышей 🐣' : 'Рекорды семьи';
    if (data) {
      data = { ...data, solo: (kids ? data.soloKids : data.solo) || [], race: (kids ? data.raceKids : data.race) || [] };
    }
    const row = (e, i, extra = '') => `<li><span class="place">${MEDALS[i] || i + 1 + '.'}</span><b>${esc(e.name)}</b><span class="m">${e.score} м${extra}</span></li>`;
    if (data) {
      $('rec-solo').innerHTML = data.solo.slice(0, 10).map((e, i) => row(e, i)).join('') || '<li class="empty">Пока пусто</li>';
      $('rec-race').innerHTML =
        data.race.slice(0, 10).map((e, i) => row(e, i, data.wins[e.name] ? ` · 🏆${data.wins[e.name]}` : '')).join('') ||
        '<li class="empty">Пока пусто</li>';
      $('rec-race-col').hidden = false;
    } else {
      $('rec-solo').innerHTML = local.best ? row({ name: local.name, score: local.best }, 0) : '<li class="empty">Пока пусто</li>';
      $('rec-race-col').hidden = true;
    }
    this.show('scr-records');
  }

  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }
}
