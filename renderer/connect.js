/* Sonora Connect : tes appareils (PC, téléphone) connectés au même compte se voient,
   tu envoies la musique de l'un vers l'autre et tu les contrôles à distance. */
(() => {
  'use strict';
  const RELAY = 'https://sonora.akapzz007.workers.dev', WSU = RELAY.replace(/^http/, 'ws') + '/connect';
  const tok = () => { try { return (JSON.parse(localStorage.getItem('sonora.auth')) || {}).token || ''; } catch (e) { return ''; } };
  const me = (() => { let i = ''; try { i = localStorage.getItem('sonora.devid') || ''; if (!i) { i = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3); localStorage.setItem('sonora.devid', i); } } catch (e) { i = 'd' + Math.random().toString(36).slice(2, 8); } return i; })();
  const kind = () => (document.documentElement.classList.contains('mobile') ? 'phone' : 'pc');
  const myName = () => (kind() === 'phone' ? 'Téléphone' : 'Ordinateur');
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let ws = null, devs = [], nextTry = 0, backoff = 2000, hb = 0, R = null, sendT = 0;
  const peer = {};                                   // dernier état connu des autres appareils
  const listeners = [];
  const emit = () => { listeners.forEach((f) => { try { f(); } catch (e) { /* ignoré */ } }); try { document.dispatchEvent(new CustomEvent('sonora-connect')); } catch (e) { /* ignoré */ } paintBtn(); };
  const send = (o) => { try { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } } catch (e) { /* ignoré */ } return false; };
  const others = () => devs.filter((d) => d.id !== me);

  // ---------- connexion ----------
  function open() {
    const t = tok(); if (!t || ws) return;
    let s; try { s = new WebSocket(WSU + '?t=' + encodeURIComponent(t) + '&id=' + me + '&kind=' + kind() + '&name=' + encodeURIComponent(myName())); } catch (e) { nextTry = Date.now() + backoff; return; }
    ws = s;
    s.onopen = () => { backoff = 2000; clearInterval(hb); hb = setInterval(() => { try { s.send('ping'); } catch (e) { /* ignoré */ } }, 25000); };
    s.onmessage = (e) => { if (e.data === 'pong') return; let o; try { o = JSON.parse(e.data); } catch (x) { return; } try { on(o); } catch (x) { /* ignoré */ } };
    s.onclose = () => {
      if (ws !== s) return;
      clearInterval(hb); ws = null; devs = []; nextTry = Date.now() + backoff; backoff = Math.min(backoff * 2, 30000);
      if (R) dropRemote('Connexion perdue'); else emit();
    };
    s.onerror = () => { try { s.close(); } catch (e) { /* ignoré */ } };
  }
  setInterval(() => { if (!ws && tok() && Date.now() >= nextTry) open(); if (ws && !tok()) { try { ws.close(); } catch (e) { /* ignoré */ } } }, 3000);
  setTimeout(open, 1500);

  // ---------- lecture locale ----------
  const slim = (t) => { try { const c = JSON.parse(JSON.stringify(t)); return JSON.stringify(c).length < 6000 ? c : { id: c.id, title: c.title, artist: c.artist, image: c.image, source: c.source, videoId: c.videoId, duration: c.duration }; } catch (e) { return null; } };
  const state = () => {
    const t = S.queue[S.qi];
    return { t: 'state', track: t ? slim(t) : null, qi: S.qi, playing: !!t && !isPaused(), pos: t ? curTime() || 0 : 0, dur: t ? curDur() || 0 : 0, vol: audio.volume };
  };
  function sendState() {
    if (J && J.host) jsend(state());
    if (R || !ws || devs.length < 2) return;
    send(state());
  }
  const schedule = () => { clearTimeout(sendT); sendT = setTimeout(sendState, 180); };
  setInterval(() => { if (typeof isPaused === 'function' && !isPaused()) sendState(); }, 3000);

  function seekLocal(sec) {
    sec = Math.max(0, sec);
    if (isYT()) { if (ytReady) ytPlayer.seekTo(sec, true); } else audio.currentTime = sec;
  }
  function handoffMsg(to) {
    const a = Math.max(0, S.qi - 5), q = S.queue.slice(a, S.qi + 60).map(slim).filter(Boolean);
    return { t: 'handoff', to, q, qi: S.qi - a, pos: curTime() || 0, shuffle: S.shuffle, repeat: S.repeat };
  }
  function applyHandoff(o) {
    if (R) { R = null; window.__rm = null; }
    if (!o.q || !o.q.length) { emit(); return; }
    S.queue = o.q; S.qi = Math.min(Math.max(o.qi | 0, 0), o.q.length - 1); S.ctxOrder = o.q.slice(); S.restored = false;
    S.shuffle = !!o.shuffle; S.repeat = o.repeat | 0;
    const pos = o.pos || 0, t0 = Date.now();
    playIndex(S.qi);
    let n = 0;
    const iv = setInterval(() => {                       // dès que ça joue, on reprend à la même seconde
      n++;
      try { if (!isPaused() && (curTime() > 0 || n > 4)) { clearInterval(iv); if (pos > 1) seekLocal(pos + (Date.now() - t0) / 1000 - 0.3); schedule(); } } catch (e) { /* ignoré */ }
      if (n > 40) clearInterval(iv);
    }, 300);
    try { toast('Lecture reprise ici'); } catch (e) { /* ignoré */ }
    emit(); schedule();
  }
  function remoteCmd(c, v) {
    if (c === 'toggle') togglePlay();
    else if (c === 'next') next(false);
    else if (c === 'prev') prev();
    else if (c === 'seek') seekLocal(+v || 0);
    else if (c === 'vol') { const x = Math.min(1, Math.max(0, +v || 0)); audio.volume = x; if (typeof ytReady !== 'undefined' && ytReady) ytPlayer.setVolume(Math.round(x * 100)); const r = $('#volume'); if (r) { r.value = x * 100; r.dispatchEvent(new Event('input')); } }
    setTimeout(sendState, 400);
  }

  // ---------- messages reçus ----------
  function on(o) {
    if (o.t === 'devs') {
      devs = o.list || [];
      Object.keys(peer).forEach((k) => { if (!devs.some((d) => d.id === k)) delete peer[k]; });
      if (R && !devs.some((d) => d.id === R.id)) { dropRemote(R.name + ' s’est déconnecté'); return; }
      emit(); schedule(); return;
    }
    if (o.t === 'state') {
      peer[o.from] = o; o.at = performance.now();
      if (R && R.id === o.from) applyRemote(o);
      emit(); return;
    }
    if (o.t === 'handoff') { applyHandoff(o); return; }
    if (o.t === 'xfer') {                                // un autre appareil me demande d'envoyer ma lecture vers « dest »
      if (R) return;
      if (S.queue[S.qi]) { send(Object.assign(handoffMsg(o.dest), {})); if (!isPaused()) togglePlay(); }
      return;
    }
    if (o.t === 'cmd') { if (!R) remoteCmd(o.c, o.v); return; }
  }

  // ---------- mode « télécommande » (la musique joue sur un autre appareil) ----------
  function applyRemote(o) {
    if (!R) return;
    R.playing = !!o.playing; R.base = o.pos || 0; R.at = performance.now(); R.dur = o.dur || 0;
    if (o.track) {
      const cur = S.queue[S.qi];
      if (!cur || cur.id !== o.track.id) {
        if (S.queue[o.qi] && S.queue[o.qi].id === o.track.id) S.qi = o.qi;
        else if (o.qi >= 0 && o.qi <= S.queue.length) { S.queue.splice(o.qi, 1, o.track); S.qi = o.qi; }
        else { S.queue = [o.track]; S.qi = 0; }
      }
    }
    try { updatePlayer(); } catch (e) { /* ignoré */ }
    emit();
  }
  function setRemote(d) {
    R = { id: d.id, name: d.name, playing: true, base: curTime() || 0, at: performance.now(), dur: curDur() || 0 };
    window.__rm = {
      get playing() { return R ? R.playing : false; },
      get dur() { return R ? R.dur : 0; },
      pos: () => (R ? R.base + (R.playing ? (performance.now() - R.at) / 1000 : 0) : 0),
      get name() { return R ? R.name : ''; },
      cmd(c, v) {
        if (!R) return;
        if (c === 'toggle') { R.base = window.__rm.pos(); R.at = performance.now(); R.playing = !R.playing; try { updatePlayer(); } catch (e) { /* ignoré */ } }
        if (c === 'seek') { R.base = +v || 0; R.at = performance.now(); }
        send({ t: 'cmd', to: R.id, c, v });
      }
    };
    try { updatePlayer(); } catch (e) { /* ignoré */ }
    emit();
  }
  function dropRemote(msg) {
    R = null; window.__rm = null;
    if (msg) { try { toast(msg); } catch (e) { /* ignoré */ } }
    try { updatePlayer(); } catch (e) { /* ignoré */ }
    emit();
  }
  setInterval(() => {                                    // barre de progression en mode télécommande
    if (!R) return;
    const p = window.__rm.pos(), d = R.dur, sk = $('#seek');
    if (sk && !sk.dataset.drag && d) { sk.value = Math.min(1000, p / d * 1000); try { fill(sk); } catch (e) { /* ignoré */ } }
    const c = $('#t-cur'), u = $('#t-dur');
    if (c) c.textContent = fmt(p); if (u) u.textContent = fmt(d);
  }, 500);

  // un titre lancé pendant la télécommande se joue chez l'autre appareil
  const basePlay = window.playIndex;
  if (typeof basePlay === 'function') {
    window.playIndex = playIndex = function (i) {
      if (!R) return basePlay.apply(this, arguments);
      const t = S.queue[i]; if (!t) return;
      S.qi = i;
      const m = handoffMsg(R.id); m.pos = 0; send(m);
      R.playing = true; R.base = 0; R.at = performance.now(); R.dur = t.duration || 0;
      try { updatePlayer(); } catch (e) { /* ignoré */ }
    };
  }
  const baseUpd = window.updatePlayer;
  if (typeof baseUpd === 'function') window.updatePlayer = updatePlayer = function () { const r = baseUpd.apply(this, arguments); schedule(); return r; };


  // ---------- Jam : écouter la même musique à plusieurs (un salon à code, l'hôte décide du titre) ----------
  let J = null;
  const enc = encodeURIComponent;
  const prof = () => { try { const p = window.sonoraProfile && window.sonoraProfile.get(); return (p && p.name) || myName(); } catch (e) { return myName(); } };
  const jsend = (o) => { try { if (J && J.ws && J.ws.readyState === 1) { J.ws.send(JSON.stringify(o)); return true; } } catch (e) { /* ignoré */ } return false; };
  const locally = (f) => { const j = window.__jm; window.__jm = null; try { f(); } finally { if (J && !J.host) window.__jm = j; } };
  function startAt(pos, playing) {
    const t0 = Date.now(); let n = 0;
    const iv = setInterval(() => {
      n++;
      try {
        if (!isPaused() && (curTime() > 0 || n > 4)) { clearInterval(iv); if (pos > 1) seekLocal(pos + (Date.now() - t0) / 1000 - 0.3); if (!playing) locally(() => togglePlay()); }
      } catch (e) { /* ignoré */ }
      if (n > 40) clearInterval(iv);
    }, 300);
  }
  function followJam(o) {
    if (!J || J.host || !o.track || o.track.fileId) return;
    const cur = S.queue[S.qi], now = performance.now();
    if (!cur || cur.id !== o.track.id) {
      if (J.loadId === o.track.id && now - J.loadAt < 8000) return;
      J.loadId = o.track.id; J.loadAt = now;
      S.queue = [o.track]; S.qi = 0; S.restored = false;
      locally(() => window.playIndex(0));
      startAt(o.pos || 0, !!o.playing);
      return;
    }
    const want = !!o.playing, p = (o.pos || 0) + 0.15;
    if (want && isPaused()) locally(() => togglePlay());
    else if (!want && !isPaused()) locally(() => togglePlay());
    if (want && !isPaused() && Math.abs((curTime() || 0) - p) > 2.5) seekLocal(p);
  }
  function jamLeave(silent) {
    const j = J; J = null; window.__jm = null;
    if (j) { clearInterval(j.hb); try { j.ws.onclose = null; j.ws.close(); } catch (e) { /* ignoré */ } if (!silent) { try { toast('Tu as quitté le Jam'); } catch (e) { /* ignoré */ } } }
    emit();
  }
  function jamOpen(code, host) {
    if (!tok()) { try { toast('Connecte-toi à ton compte Sonora pour lancer ou rejoindre un Jam.'); } catch (e) { /* ignoré */ } return false; }
    if (J) jamLeave(true);
    if (R) dropRemote();
    let s; try { s = new WebSocket(WSU + '?t=' + enc(tok()) + '&id=' + me + '&kind=' + kind() + '&name=' + enc(prof()) + '&room=' + code); } catch (e) { return false; }
    const j = J = { code, host, ws: s, members: [], hostId: host ? me : '', hb: 0 };
    window.__jm = host ? null : { cmd: (c, v) => jsend({ t: 'cmd', to: j.hostId, c, v }) };
    s.onopen = () => { j.hb = setInterval(() => { try { s.send('ping'); } catch (e) { /* ignoré */ } }, 25000); if (host) jsend(state()); emit(); };
    s.onmessage = (e) => {
      if (e.data === 'pong' || J !== j) return; let o; try { o = JSON.parse(e.data); } catch (x) { return; }
      if (o.t === 'devs') {
        j.members = o.list || [];
        if (!host && j.hostId && !j.members.some((m) => m.id === j.hostId)) { jamLeave(true); try { toast('L’hôte a quitté le Jam'); } catch (x) { /* ignoré */ } return; }
        if (host) jsend(state());
        emit();
      } else if (o.t === 'state' && !host) { if (!j.hostId) j.hostId = o.from; if (o.from === j.hostId) followJam(o); }
      else if (o.t === 'cmd' && host) remoteCmd(o.c, o.v);
    };
    s.onclose = () => { if (J === j) { clearInterval(j.hb); J = null; window.__jm = null; try { toast('Jam terminé'); } catch (x) { /* ignoré */ } emit(); } };
    s.onerror = () => { try { s.close(); } catch (e) { /* ignoré */ } };
    emit(); return true;
  }
  const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)]; return c; };
  const jam = {
    state: () => (J ? { code: J.code, host: J.host, members: J.members.map((m) => m.name + (m.id === me ? ' (toi)' : '')) } : null),
    start: () => jamOpen(newCode(), true),
    join: (code) => { code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) { try { toast('Code de Jam invalide'); } catch (e) { /* ignoré */ } return false; } return jamOpen(code, false); },
    leave: () => jamLeave(false),
    share: async () => { if (!J) return; const txt = 'Rejoins mon Jam Sonora avec le code : ' + J.code; try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { return; } try { await navigator.clipboard.writeText(txt); toast('Code copié'); } catch (e) { toast('Code : ' + J.code); } }
  };

  // ---------- choisir l'appareil ----------
  function select(id) {
    if (!tok()) { try { toast('Connecte-toi à ton compte Sonora pour relier tes appareils.'); } catch (e) { /* ignoré */ } return false; }
    const active = R ? R.id : me;
    if (id === active) return true;
    const T = devs.find((d) => d.id === id);
    if (id !== me && !T) return false;
    if (R) {                                             // on contrôle déjà un appareil : il envoie sa lecture vers la destination
      send({ t: 'xfer', to: R.id, dest: id });
      if (id === me) { R = null; window.__rm = null; try { updatePlayer(); } catch (e) { /* ignoré */ } emit(); }
      else setRemote(T);
      return true;
    }
    const t = S.queue[S.qi], pp = peer[id];
    if (id !== me && pp && pp.track && (!t || isPaused())) {   // l'autre appareil joue déjà quelque chose : on le télécommande
      setRemote(T); pp.at = performance.now(); applyRemote(pp);
      try { toast('Télécommande de ' + T.name); } catch (e) { /* ignoré */ }
      return true;
    }
    if (!t) { try { toast('Lance d’abord un titre, puis choisis l’appareil.'); } catch (e) { /* ignoré */ } return false; }
    if (t.fileId || t.source === 'file') { try { toast('Ce titre est un fichier de cet appareil : impossible de l’envoyer.'); } catch (e) { /* ignoré */ } return false; }
    send(handoffMsg(id));
    if (!isPaused()) togglePlay();                        // on coupe ici avant de passer en télécommande
    setRemote(T);
    try { toast('Lecture sur ' + T.name); } catch (e) { /* ignoré */ }
    return true;
  }

  const list = () => {
    const act = R ? R.id : me;
    const rows = [{ id: me, name: myName(), kind: kind(), self: true, active: act === me, playing: act === me && typeof isPaused === 'function' && !isPaused() && !!S.queue[S.qi], sub: '' }];
    others().forEach((d) => {
      const p = peer[d.id], on = act === d.id;
      rows.push({ id: d.id, name: d.name, kind: d.kind, self: false, active: on, playing: !!(p && p.playing), sub: p && p.track && (p.playing || on) ? (p.playing ? 'Lit ' : 'En pause : ') + p.track.title : '' });
    });
    return rows;
  };
  window.sonoraConnect = {
    jam, me, list, select, online: () => !!ws && ws.readyState === 1, loggedIn: () => !!tok(),
    remote: () => (R ? { id: R.id, name: R.name } : null), onchange: (f) => listeners.push(f), count: () => others().length
  };

  // ---------- bouton + fenêtre (ordinateur) ----------
  const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h6"/><path d="M8 21h4"/><circle cx="17.5" cy="16.5" r="3"/><circle cx="17.5" cy="16.5" r=".7" fill="currentColor"/></svg>';
  const KICO = { phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>', pc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></svg>' };
  window.sonoraConnect.icon = (k) => KICO[k] || KICO.pc;
  const st = document.createElement('style');
  st.textContent = `
  #cn-panel{position:fixed;z-index:60;width:320px;max-height:70vh;overflow:auto;padding:14px;border-radius:18px;color:var(--text,#fff);background:var(--panel,rgba(24,24,36,.92));backdrop-filter:blur(26px) saturate(1.5);-webkit-backdrop-filter:blur(26px) saturate(1.5);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.45)}
  #cn-panel h3{margin:2px 4px 10px;font-size:15px;font-weight:800}
  #cn-panel .cn-row{display:flex;align-items:center;gap:12px;padding:10px;border-radius:12px;cursor:pointer;margin-bottom:4px}
  #cn-panel .cn-row:hover{background:rgba(255,255,255,.08)}
  #cn-panel .cn-row.on{background:rgba(255,255,255,.12);color:var(--accent,#a99bff)}
  #cn-panel .cn-row i{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.08);flex:none}
  #cn-panel .cn-row svg{width:20px;height:20px}
  #cn-panel .cn-row b{display:block;font-size:14px;font-weight:700}
  #cn-panel .cn-row small{display:block;font-size:12px;opacity:.7;margin-top:1px;max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #cn-panel .cn-hint{font-size:12.5px;opacity:.75;margin:8px 4px 2px;line-height:1.4}
  #btn-conn svg{width:18px;height:18px;display:block;margin:auto}
  #btn-conn.on{color:var(--accent,#a99bff)}
  html.mobile #btn-conn,html.mobile #cn-panel{display:none!important}`;
  document.head.appendChild(st);
  const panel = document.createElement('div'); panel.id = 'cn-panel'; panel.style.display = 'none'; document.body.appendChild(panel);
  const paintPanel = () => {
    if (panel.style.display === 'none') return;
    let h = '<h3>Se connecter à un appareil</h3>';
    if (!tok()) h += '<div class="cn-hint">Connecte-toi à ton compte Sonora (Paramètres → Compte) sur cet appareil et sur l’autre : ils apparaîtront ici.</div>';
    else {
      list().forEach((d) => { h += `<div class="cn-row${d.active ? ' on' : ''}" data-id="${esc(d.id)}"><i>${KICO[d.kind] || KICO.pc}</i><div><b>${esc(d.self ? (d.kind === 'phone' ? 'Ce téléphone' : 'Cet ordinateur') : d.name)}</b><small>${esc(d.active ? (d.self ? 'Lecture ici' : 'Écoute en cours' + (d.sub ? ' · ' + d.sub : '')) : d.sub || 'Prêt')}</small></div></div>`; });
      if (!others().length) h += '<div class="cn-hint">' + (window.sonoraConnect.online() ? 'Aucun autre appareil. Ouvre Sonora sur ton téléphone avec le même compte.' : 'Connexion à Sonora Connect…') + '</div>';
    }
    panel.innerHTML = h;
  };
  panel.addEventListener('click', (e) => { const r = e.target.closest('.cn-row'); if (r) { select(r.dataset.id); paintPanel(); } });
  listeners.push(paintPanel);
  const btn = document.createElement('button');
  btn.id = 'btn-conn'; btn.className = 'icon-btn'; btn.title = 'Se connecter à un appareil'; btn.innerHTML = SPK;
  const mute = $('#btn-mute'); if (mute && mute.parentNode) mute.parentNode.insertBefore(btn, mute);
  function paintBtn() { btn.classList.toggle('on', !!R); btn.title = R ? 'Écoute sur ' + R.name : 'Se connecter à un appareil'; }
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (panel.style.display !== 'none') { panel.style.display = 'none'; return; }
    panel.style.display = 'block'; paintPanel();
    const r = btn.getBoundingClientRect(); panel.style.left = Math.max(8, Math.min(r.right - 320, innerWidth - 328)) + 'px'; panel.style.top = Math.max(8, r.top - panel.offsetHeight - 10) + 'px';
  });
  document.addEventListener('click', (e) => { if (panel.style.display !== 'none' && !e.target.closest('#cn-panel') && !e.target.closest('#btn-conn')) panel.style.display = 'none'; });
})();
