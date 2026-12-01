// WebSocket-клиент комнаты.
export class Net {
  constructor(handlers) {
    this.h = handlers; // { welcome, room, race, pos, dead, prank, results, disconnect }
    this.rtt = 60;
    this.ws = null;
    this.closing = false;
  }

  connect(name, color, skin = 'none') {
    const url = new URL('ws', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = (this.ws = new WebSocket(url));
    ws.onopen = () => {
      this.send({ type: 'hello', name, color, skin });
      this.ping();
      this.pingTimer = setInterval(() => this.ping(), 2000);
    };
    ws.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'pong') {
        const rtt = performance.now() - m.c;
        this.rtt = this.rtt * 0.7 + rtt * 0.3;
        return;
      }
      this.h[m.type]?.(m);
    };
    ws.onclose = () => {
      clearInterval(this.pingTimer);
      if (!this.closing) this.h.disconnect?.();
    };
  }

  ping() {
    this.send({ type: 'ping', c: performance.now() });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  close() {
    this.closing = true;
    clearInterval(this.pingTimer);
    this.ws?.close();
  }
}
