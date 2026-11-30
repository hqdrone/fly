// 8-битные звуки прямо из кода (Web Audio API).
export class Sfx {
  constructor(muted = false) {
    this.muted = muted;
    this.ctx = null;
    this.noiseBuf = null;
  }

  // Браузеры разрешают звук только после касания — вызываем на первом нажатии.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
  }

  tone(freq, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0 } = {}) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.3) {
    if (this.muted || !this.ctx) return;
    if (!this.noiseBuf) {
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3000, t0);
    f.frequency.exponentialRampToValueAtTime(200, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t0);
    s.stop(t0 + dur);
  }

  flap() {
    this.tone(260, 0.08, { vol: 0.08, slide: 480 });
  }
  coin() {
    this.tone(988, 0.07, { vol: 0.12 });
    this.tone(1319, 0.14, { vol: 0.12, delay: 0.07 });
  }
  hit() {
    this.noise(0.3, 0.4);
    this.tone(220, 0.4, { vol: 0.2, slide: 50, type: 'sawtooth' });
  }
  hurt() {
    this.noise(0.15, 0.25);
    this.tone(440, 0.2, { vol: 0.16, slide: 180, type: 'square' });
  }
  heart() {
    [659, 880, 1175].forEach((f, i) => this.tone(f, 0.12, { vol: 0.13, delay: i * 0.07, type: 'triangle' }));
  }
  beep() {
    this.tone(440, 0.18, { vol: 0.18 });
  }
  go() {
    this.tone(880, 0.35, { vol: 0.18 });
    this.tone(1320, 0.35, { vol: 0.08 });
  }
  record() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.16, { vol: 0.14, delay: i * 0.09 }));
  }
  bonus() {
    [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, 0.1, { vol: 0.12, delay: i * 0.05, type: 'square' }));
  }
  pop() {
    this.noise(0.12, 0.25);
    this.tone(900, 0.15, { vol: 0.14, slide: 300, type: 'triangle' });
  }
  click() {
    this.tone(660, 0.05, { vol: 0.08 });
  }
}
