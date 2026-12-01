// Все «крутилки» игры в одном месте.

// Внутреннее разрешение: высота фиксирована, ширина подстраивается под экран.
export const VIEW = { H: 180, W_MIN: 240, W_MAX: 400, W_DEFAULT: 320 };

export const GROUND_Y = 164; // земля (касание = проигрыш)
export const CEIL_Y = 2; // мягкий потолок (не убивает)
export const BIRD_X = 70; // где птичка на экране по горизонтали
export const BIRD_R = 5; // радиус хитбокса (меньше спрайта — прощает касания)
export const SIM_STEP = 1 / 120; // фиксированный шаг физики, сек

// Движущиеся препятствия «включаются» на одинаковом расстоянии на всех экранах,
// чтобы у всех игроков с разной шириной экрана всё было одинаково.
export const ACTIVATE_AHEAD = 420;

// Физика птички (пиксели и секунды; y растёт вниз)
export const PHYSICS = {
  gravity: 420, // ускорение вниз, когда палец отпущен
  lift: 460, // ускорение вверх, когда палец держат
  response: 16, // как быстро тяга следует за пальцем (больше = резче)
  maxUp: 115, // предельная скорость вверх
  maxDown: 150, // предельная скорость вниз
};

// Профили сложности. Детский режим (на потом) — просто другой профиль.
const UNLOCK = { pipe: 0, bale: 700, bees: 1500, swing: 2300, fan: 3100, cave: 3900 }; // с какой дистанции (px)
const WEIGHTS = { pipe: 5, bale: 3, bees: 3, swing: 2, fan: 2, cave: 1.5 };

export const DIFFICULTY = {
  normal: {
    world: { speedStart: 60, speedAccel: 0.8, speedMax: 135, pxPerMeter: 10 },
    firstX: 420, // где первое препятствие
    gapStart: 80, gapEnd: 50, // зазор в заборах: в начале → на максимальной сложности
    caveGapStart: 92, caveGapEnd: 60,
    spaceStart: 170, spaceEnd: 105, // расстояние между препятствиями
    rampDist: 14000, // через сколько px сложность максимальная
    lives: 3, // сердечек на старте и максимум
    heartChance: 0.07, // шанс сердечка на трассе после каждого препятствия
    bonusChance: 0.1, // шанс бонуса (если не выпало сердечко)
    unlock: UNLOCK,
    weights: WEIGHTS,
  },
  kids: {
    world: { speedStart: 50, speedAccel: 0.5, speedMax: 95, pxPerMeter: 10 },
    firstX: 420,
    gapStart: 100, gapEnd: 74,
    caveGapStart: 110, caveGapEnd: 84,
    spaceStart: 190, spaceEnd: 140,
    rampDist: 20000,
    lives: 5,
    heartChance: 0.1,
    bonusChance: 0.14,
    unlock: UNLOCK,
    weights: WEIGHTS,
  },
};

// Сердечки
export const LIVES = {
  invuln: 1.5, // сколько секунд после удара птичка мигает и пролетает сквозь препятствия
  coinsPerHeart: 30, // столько монеток автоматически превращаются в сердечко
  heartsFrom: 800, // с какой дистанции (px) на трассе появляются сердечки
};

// Бонусы на трассе (выпадают из seed, у всех в забеге одинаковые)
export const BONUS = {
  from: 600, // с какой дистанции (px) появляются
  // сколько секунд действуют; щит — до первого удара
  dur: { magnet: 8, slow: 5, ghost: 4, small: 8, double: 10 },
  weights: { shield: 3, magnet: 3, slow: 2, ghost: 2, small: 2, double: 3 },
  magnetR: 60, // радиус магнита, px
  magnetSpeed: 220, // как быстро монетки летят к птичке
  slowFactor: 0.6, // замедление мира (только одиночная игра)
  // «Пакости» — только в забеге: подобрал → у соперников на пару секунд тучка или ветер вниз
  prankWeight: 4,
  prank: { cloud: 4, wind: 3 }, // сколько секунд действуют
  windForce: 140, // ветер вниз, px/с² (палец всё равно поднимает птичку)
  afterGrace: 0.8, // сек неуязвимости, когда кончился призрак/малютка (чтобы не застрять в столбе)
};

// Миры: каждые every px мир меняется по кругу, fade — длина плавного перехода фона
export const WORLD = {
  every: 5000, fade: 260,
  order: ['village', 'forest', 'winter', 'city', 'space'],
  // надпись при влёте в мир
  title: { village: 'ДЕРЕВНЯ', forest: 'ЛЕС!', winter: 'ЗИМА!', city: 'НОЧНОЙ ГОРОД!', space: 'КОСМОС!' },
  // слабая гравитация: множители для тяжести и тяги пальца (зависит только от места на трассе)
  physics: { space: { gravity: 0.6, lift: 0.8, maxDown: 0.6 } },
};

// Уровни: своя постоянная трасса (seed), длина и мир. По 2 уровня на мир, второй — длиннее.
export const LEVELS = Array.from({ length: 10 }, (_, i) => ({
  seed: 4242 + i * 977,
  meters: 200 + (i % 2) * 100 + Math.floor(i / 2) * 40, // 200…460 м — весь уровень в одном мире
  world: Math.floor(i / 2), // номер мира в WORLD.order
}));

// Наряды в магазине (рисунки — в gfx.js, SKIN_ART)
export const SKINS = [
  { id: 'none', name: 'Без наряда', price: 0 },
  { id: 'bow', name: 'Бантик', price: 15 },
  { id: 'cap', name: 'Кепка', price: 25 },
  { id: 'glasses', name: 'Очки', price: 35 },
  { id: 'party', name: 'Колпак', price: 45 },
  { id: 'crown', name: 'Корона', price: 80 },
  { id: 'rainbow', name: 'Радуга', price: 120 },
];

export const SEND_RATE = 15; // сколько раз в секунду отправлять позицию
export const REMOTE_DELAY = 0.12; // задержка отрисовки чужих птичек для плавной интерполяции, сек
