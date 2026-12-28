// Discord Rich Presence sans dépendance : parle directement au canal IPC local de Discord (named pipe / socket Unix).
const net = require('net');
const path = require('path');
const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };
const pipePath = (i) => process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${i}`
  : path.join(process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || '/tmp', `discord-ipc-${i}`);
const pack = (op, obj) => { const d = Buffer.from(JSON.stringify(obj)); const b = Buffer.alloc(8 + d.length); b.writeInt32LE(op, 0); b.writeInt32LE(d.length, 4); d.copy(b, 8); return b; };

class DiscordRPC {
  constructor(onStatus) { this.onStatus = onStatus || (() => {}); this.clientId = ''; this.enabled = false; this.sock = null; this.ready = false; this.user = null; this.activity = null; this.buf = Buffer.alloc(0); this.timer = null; this.state = 'off'; this.n = 0; this.pending = new Map(); }
  set(s, extra) { this.state = s; this.onStatus(this.status(extra)); }
  status(extra) { return { state: this.state, user: this.user, error: extra || null }; }
  configure(enabled, clientId) {
    const changed = clientId !== this.clientId || enabled !== this.enabled;
    this.enabled = !!enabled; this.clientId = String(clientId || '').trim();
    if (!changed) return this.status();
    this.stop(true);
    if (!this.enabled) { this.set('off'); return this.status(); }
    if (!/^\d{15,22}$/.test(this.clientId)) { this.set('noid'); return this.status(); }
    this.connect(); return this.status();
  }
  stop(keep) { clearTimeout(this.timer); this.timer = null; this.ready = false; this.user = null; if (this.sock) { try { this.sock.removeAllListeners(); this.sock.destroy(); } catch {} this.sock = null; } this.buf = Buffer.alloc(0); if (!keep) this.set('off'); }
  retry() { if (!this.enabled || this.timer) return; this.set('waiting'); this.timer = setTimeout(() => { this.timer = null; this.connect(); }, 8000); }
  connect(i = 0) {
    if (!this.enabled || this.sock) return;
    if (i > 9) { this.retry(); return; }
    this.set('connecting');
    const s = net.createConnection(pipePath(i)); let opened = false;
    this.sock = s;
    s.on('connect', () => { opened = true; s.write(pack(OP.HANDSHAKE, { v: 1, client_id: this.clientId })); });
    s.on('data', (d) => { this.buf = Buffer.concat([this.buf, d]); this.read(); });
    s.on('error', () => { if (!opened) { this.sock = null; this.connect(i + 1); } });
    s.on('close', () => { if (opened) { this.sock = null; this.ready = false; this.user = null; this.retry(); } });
  }
  read() {
    while (this.buf.length >= 8) {
      const op = this.buf.readInt32LE(0), len = this.buf.readInt32LE(4);
      if (this.buf.length < 8 + len) return;
      let msg = {}; try { msg = JSON.parse(this.buf.slice(8, 8 + len).toString()); } catch {}
      this.buf = this.buf.slice(8 + len);
      if (msg.nonce && this.pending.has(msg.nonce)) { const p = this.pending.get(msg.nonce); this.pending.delete(msg.nonce); p(msg); continue; }
      if (op === OP.PING && this.sock) this.sock.write(pack(OP.PONG, msg));
      else if (op === OP.CLOSE) { this.set('error', (msg && msg.message) || 'Discord a refusé la connexion (ID d’application invalide ?)'); this.stop(true); this.state = 'error'; }
      else if (msg.evt === 'READY') { this.ready = true; this.user = msg.data && msg.data.user ? { name: msg.data.user.global_name || msg.data.user.username, id: msg.data.user.id, avatar: msg.data.user.avatar } : null; this.set('ready'); this.push(); }
      else if (msg.evt === 'ERROR') this.set('error', msg.data && msg.data.message);
    }
  }
  // Ouvre la fenêtre « Autoriser Sonora » dans Discord et attend la réponse de l'utilisateur
  authorize(timeoutMs = 120000) {
    return new Promise((resolve) => {
      if (!this.ready || !this.sock) return resolve({ ok: false, error: 'Discord n’est pas connecté' });
      const nonce = 'a' + (++this.n); let done = false;
      const end = (r) => { if (done) return; done = true; this.pending.delete(nonce); clearTimeout(t); resolve(r); };
      const t = setTimeout(() => end({ ok: false, error: 'Délai dépassé : aucune réponse dans Discord' }), timeoutMs);
      this.pending.set(nonce, (m) => {
        if (m.evt === 'ERROR') end({ ok: false, cancelled: m.data && m.data.code === 5000, error: (m.data && m.data.message) || 'Autorisation refusée' });
        else end({ ok: true, code: m.data && m.data.code });
      });
      this.sock.write(pack(OP.FRAME, { cmd: 'AUTHORIZE', args: { client_id: this.clientId, scopes: ['identify'] }, nonce }));
    });
  }
  waitReady(ms) { return new Promise((res) => { const t0 = Date.now(); const i = setInterval(() => { if (this.ready || Date.now() - t0 > ms) { clearInterval(i); res(this.ready); } }, 300); }); }
  setActivity(a) { this.activity = a || null; this.push(); }
  push() {
    if (!this.ready || !this.sock) return;
    let a = this.activity || undefined;
    // champs récents (titre affiché dans le statut, titre / artiste cliquables) : si Discord ne les connaît pas, on renvoie sans eux
    const NEW = ['status_display_type', 'details_url', 'state_url'];
    const strip = (x) => { if (!x) return x; const c = { ...x }; NEW.forEach((k) => delete c[k]); if (c.assets) { c.assets = { ...c.assets }; delete c.assets.large_url; delete c.assets.small_url; } return c; };
    if (this.legacy) a = strip(a);
    const nonce = 's' + (++this.n), sent = a;
    if (!this.legacy && a && NEW.some((k) => k in a)) {
      this.pending.set(nonce, (m) => { if (m.evt === 'ERROR' && !this.legacy) { this.legacy = true; if (this.activity === sent || this.activity) this.push(); } });
      setTimeout(() => this.pending.delete(nonce), 15000);
    }
    this.sock.write(pack(OP.FRAME, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: a }, nonce }));
  }
}
module.exports = DiscordRPC;
