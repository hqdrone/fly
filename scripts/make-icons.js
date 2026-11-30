// Рисует иконки приложения (PNG) из той же пиксельной птички, что и в игре.
// Запуск: node scripts/make-icons.js  → public/icons/*.png
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { BIRD_BODY, WINGS, birdPalette, hexToRgb, BIRD_COLORS } from '../public/js/gfx.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

// птичка со средним кадром крыла
const grid = BIRD_BODY.map((r) => r.split(''));
WINGS[1].rows.forEach((row, j) => [...row].forEach((ch, i) => {
  if (ch !== '.') grid[WINGS[1].y + j][2 + i] = ch;
}));
const pal = birdPalette(BIRD_COLORS[0]);

function render(size, birdScale) {
  const px = new Uint8Array(size * size * 4);
  const set = (x, y, [r, g, b]) => {
    const i = (y * size + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  };
  const sky = hexToRgb('#5db2ea'), grass = hexToRgb('#6cc04a'), dirt = hexToRgb('#8b5a2b');
  const groundY = Math.round(size * 0.8);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) set(x, y, y < groundY ? sky : y < groundY + size * 0.04 ? grass : dirt);
  }
  const bw = grid[0].length * birdScale, bh = grid.length * birdScale;
  const ox = Math.round((size - bw) / 2), oy = Math.round((size - bh) / 2 - size * 0.04);
  grid.forEach((row, gy) => row.forEach((ch, gx) => {
    if (ch === '.') return;
    const col = hexToRgb(pal[ch]);
    for (let dy = 0; dy < birdScale; dy++) {
      for (let dx = 0; dx < birdScale; dx++) set(ox + gx * birdScale + dx, oy + gy * birdScale + dy, col);
    }
  }));
  return encodePNG(size, size, px);
}

// ---------- минимальный PNG-кодировщик ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, size, scale] of [['icon-192.png', 192, 7], ['icon-512.png', 512, 18], ['apple-touch-icon.png', 180, 7]]) {
  fs.writeFileSync(path.join(OUT, name), render(size, scale));
  console.log('icons/' + name);
}
