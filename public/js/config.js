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

export const SEND_RATE = 15; // сколько раз в секунду отправлять позицию
export const REMOTE_DELAY = 0.12; // задержка отрисовки чужих птичек для плавной интерполяции, сек
