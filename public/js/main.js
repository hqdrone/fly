// Точка входа: связывает игру, интерфейс, сеть и хранилище.
import { Game } from './game.js';
import { UI } from './ui.js';
import { Net } from './net.js';
import { Sfx } from './audio.js';
import { LEVELS, SKINS } from './config.js';
import { Storage, probeServer, fetchRecords, submitScore } from './storage.js';

const storage = new Storage();
const audio = new Sfx(storage.muted);
const canvas = document.getElementById('game');
const game = new Game(canvas, audio, storage);
const ui = new UI(storage);
window.game = game; // для отладки и подкрутки констант из консоли

let server = null;
let net = null;
let myId = null;
let players = [];
let recordsBack = 'scr-menu';
let levelNo = 0; // текущий уровень

ui.setSound(storage.muted);
ui.setKids(storage.kids);
ui.show('scr-menu');
probeServer().then((info) => {
  server = info;
  ui.setServer(info);
});

// ---------- полный экран и горизонтальная ориентация на телефоне ----------
const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

function enterFullscreen() {
  if (!matchMedia('(pointer: coarse)').matches || installed()) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  } catch {
    // iPhone не умеет fullscreen — ничего страшного
  }
}

// ---------- установка на рабочий стол ----------
// Service worker и установка работают только по HTTPS или с localhost
// (для домашнего http://192.168.x.x — см. README, раздел про рабочий стол).
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
let installPrompt = null;
const installBtn = document.getElementById('btn-install');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  installBtn.hidden = true;
});
window.addEventListener('appinstalled', () => {
  installBtn.hidden = true;
});

// ---------- кнопки интерфейса ----------
ui.on('color', (i) => game.setColor(i));

ui.on('kids', () => {
  storage.kids = !storage.kids;
  ui.setKids(storage.kids);
  ui.toast(storage.kids ? 'Малыш 🐣: 5 сердечек, летим медленнее' : 'Обычная игра');
});

ui.on('solo', () => {
  audio.unlock();
  enterFullscreen();
  leaveRoom();
  ui.hide();
  game.startSolo();
});

// ---------- магазин нарядов ----------
ui.on('shop', () => ui.showShop());
ui.on('skin', (id) => {
  audio.unlock();
  const s = SKINS.find((k) => k.id === id);
  if (!s) return;
  if (!storage.owns(id)) {
    if (!storage.buy(id, s.price)) {
      audio.hurt();
      ui.toast(`Нужно ещё ${s.price - storage.coins} монеток — полетай!`);
      return;
    }
    audio.record();
    ui.toast(`Куплено: ${s.name}!`);
  } else {
    audio.coin();
  }
  storage.skin = id;
  game.setSkin(id);
  ui.showShop();
});

// ---------- уровни ----------
function playLevel(n) {
  levelNo = n;
  audio.unlock();
  enterFullscreen();
  leaveRoom();
  ui.hide();
  game.startLevel(n);
}
ui.on('levels', () => {
  leaveRoom();
  if (game.mode !== 'attract') game.startAttract();
  ui.showLevels(storage);
});
ui.on('level', (n) => playLevel(n));
ui.on('level-again', () => playLevel(levelNo));
ui.on('level-next', () => playLevel(Math.min(LEVELS.length - 1, levelNo + 1)));

ui.on('race', () => {
  audio.unlock();
  enterFullscreen();
  joinRoom();
});

ui.on('start', () => {
  audio.unlock();
  net?.send({ type: 'start', kids: storage.kids });
});

ui.on('menu', () => {
  leaveRoom();
  game.startAttract();
  ui.show('scr-menu');
});

ui.on('records', async () => {
  recordsBack = ui.current || 'scr-menu';
  let data = null;
  if (server) {
    try {
      data = await fetchRecords();
    } catch {
      data = null;
    }
  }
  ui.showRecords(data, { name: storage.name, best: storage.best }, storage.kids);
});

ui.on('back', () => ui.show(recordsBack));

ui.on('sound', () => {
  storage.muted = !storage.muted;
  audio.setMuted(storage.muted);
  audio.unlock();
  ui.setSound(storage.muted);
});

// ---------- события игры ----------
game.hooks.onSoloOver = (res) => {
  storage.submitBest(res.meters);
  storage.addCoins(res.coins);
  ui.showOver(res);
  if (server && res.meters > 0) submitScore(storage.name, res.meters, storage.kids);
};

game.hooks.onLevelOver = (res) => {
  storage.addCoins(res.coins);
  storage.setLevelStars(res.level, res.stars);
  const hasNext = res.level + 1 < LEVELS.length && storage.levelOpen(res.level + 1);
  ui.showLevelOver(res, hasNext);
};

game.hooks.onPos = (t, y, vy, lives) => {
  net?.send({ type: 'pos', t: Math.round(t * 1000) / 1000, y: Math.round(y * 10) / 10, vy: Math.round(vy), l: lives });
};

game.hooks.onPrank = (kind) => {
  net?.send({ type: 'prank', kind });
};

game.hooks.onDead = (meters, coins) => {
  storage.addCoins(coins);
  net?.send({ type: 'dead', meters });
};

// ---------- комната ----------
function joinRoom() {
  if (net) return;
  ui.showLobby([], null, 'Подключаемся…');
  net = new Net({
    welcome: (m) => {
      myId = m.id;
    },
    room: (m) => {
      players = m.players;
      if (ui.current === 'scr-lobby') ui.showLobby(players, myId, m.racing ? 'Идёт забег…' : '');
    },
    race: (m) => {
      ui.hide();
      if (m.kids) ui.toast('Забег для малышей 🐣');
      game.startRace({ seed: m.seed, kids: !!m.kids, startIn: m.startIn, participants: m.participants, myId, rtt: net.rtt });
    },
    pos: (m) => game.remotePos(m),
    dead: (m) => game.remoteDead(m),
    prank: (m) => game.remotePrank(m),
    results: (m) => {
      game.endRace();
      ui.showResults(m.results, myId);
    },
    disconnect: () => {
      net = null;
      ui.toast('Связь с сервером потеряна');
      game.startAttract();
      ui.show('scr-menu');
    },
  });
  net.connect(storage.name, storage.color, storage.skin);
}

function leaveRoom() {
  if (!net) return;
  net.close();
  net = null;
  myId = null;
}

// ---------- управление: палец / мышь / пробел ----------
const pointers = new Set();
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pointers.add(e.pointerId);
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
  audio.unlock();
  game.setHeld(true);
});
const release = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) game.setHeld(false);
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

const KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
window.addEventListener('keydown', (e) => {
  if (!KEYS.has(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  audio.unlock();
  if (ui.current) ui.primary();
  else game.setHeld(true);
});
window.addEventListener('keyup', (e) => {
  if (KEYS.has(e.code)) game.setHeld(false);
});
window.addEventListener('blur', () => {
  pointers.clear();
  game.setHeld(false);
});

// без зума, выделения, контекстного меню и прокрутки
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => {
  if (!e.target.closest('.scroll')) e.preventDefault();
}, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
