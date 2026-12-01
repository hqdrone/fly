import { WORLD } from './config.js';

// Скорость и пройденное расстояние — функции только от времени забега.
// Поэтому в соревновании все в один момент находятся в одной точке трассы.

export function speedAt(t, w) {
  return Math.min(w.speedMax, w.speedStart + w.speedAccel * t);
}

export function distAt(t, w) {
  const tm = (w.speedMax - w.speedStart) / w.speedAccel;
  if (t <= tm) return w.speedStart * t + 0.5 * w.speedAccel * t * t;
  return w.speedStart * tm + 0.5 * w.speedAccel * tm * tm + w.speedMax * (t - tm);
}

export function speedAtDist(x, w) {
  return Math.min(w.speedMax, Math.sqrt(w.speedStart * w.speedStart + 2 * w.speedAccel * Math.max(0, x)));
}

// Какой мир на участке трассы (номер участка i = floor(x / WORLD.every))
export function worldAt(i) {
  const n = WORLD.order.length;
  return WORLD.order[((i % n) + n) % n];
}
