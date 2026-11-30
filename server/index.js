// Сервер игры: отдаёт статику, держит комнату по WebSocket, хранит рекорды.
import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import qrcodeTerminal from 'qrcode-terminal';
import QRCode from 'qrcode';
import { Records } from './records.js';
import { Room } from './room.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;

function localIP() {
  const all = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) all.push({ name, address: a.address });
    }
  }
  // Предпочитаем обычные домашние сети (192.168.*, 10.*), Wi-Fi на Mac — en0
  const score = (a) =>
    (a.address.startsWith('192.168.') ? 4 : a.address.startsWith('10.') ? 3 : a.address.startsWith('172.') ? 1 : 0) +
    (a.name === 'en0' ? 2 : 0);
  all.sort((a, b) => score(b) - score(a));
  return all[0]?.address || 'localhost';
}

const url = `http://${localIP()}:${PORT}/`;
const qrSvg = QRCode.toString(url, { type: 'svg', margin: 1 });
const records = new Records(path.join(ROOT, 'data', 'records.json'));
const room = new Room(records);

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(ROOT, 'public'), { maxAge: 0 }));

app.get('/api/info', async (_req, res) => {
  res.json({ server: true, url, qr: await qrSvg });
});

app.get('/api/records', (_req, res) => {
  res.json(records.get());
});

app.post('/api/score', (req, res) => {
  const { mode, name, score } = req.body || {};
  if (mode !== 'solo' && mode !== 'soloKids') return res.status(400).json({ ok: false });
  const isRecord = records.submit(mode, name, score);
  res.json({ ok: true, record: isRecord });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => room.join(ws));

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  🐦  ПОЛЕТЕЛИ! — сервер запущен\n');
  console.log(`  На этом компьютере: http://localhost:${PORT}/`);
  console.log(`  С телефона (тот же Wi-Fi): ${url}\n`);
  qrcodeTerminal.generate(url, { small: true }, (q) => {
    console.log(q.replace(/^/gm, '  '));
    console.log('  Наведи камеру телефона на QR-код. Остановить сервер: Ctrl+C\n');
  });
});
