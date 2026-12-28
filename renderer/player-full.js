// Sonora : vue plein écran « en lecture » — grande pochette, nom, et paroles synchronisées ligne par ligne et mot par mot.
// Ouverture : clic sur la pochette (barre du bas) = pochette en grand ; clic sur le crayon = paroles.
// Paroles : LRCLIB (gratuit, sans clé), déjà autorisé dans la CSP de index.html.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;

  const g = (id) => document.getElementById(id);
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
  const enc = encodeURIComponent;
  const OFFS = (typeof load === 'function' ? load('sonora.lyoffs', {}) : {}) || {};
  const PICK = (typeof load === 'function' ? load('sonora.lypick', {}) : {}) || {};     // version LRCLIB choisie à la main, par titre
  const MYLY = (typeof load === 'function' ? load('sonora.mylyrics', {}) : {}) || {};   // paroles collées par l'utilisateur, par titre
  const SRCP = (typeof load === 'function' ? load('sonora.lysrc', {}) : {}) || {};    // source choisie, par titre
  const RATE = (typeof load === 'function' ? load('sonora.lyrate', {}) : {}) || {};   // vitesse des paroles réglée à la main, par titre (sinon auto)
  const keep = (k, v) => { if (typeof store === 'function') store(k, v); };

  // ---------- nettoyage titre / artiste pour la recherche de paroles ----------
  const words = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean);
  const sim = (a, b) => { const A = words(a), B = words(b); if (!A.length || !B.length) return 0; const sb = new Set(B); let c = 0; for (const w of new Set(A)) if (sb.has(w)) c++; return c / Math.max(new Set(A).size, sb.size); };
  function cleanTitle(x) {
    return (x || '').replace(/\s*[\(\[\{][^\)\]\}]*[\)\]\}]/g, ' ').replace(/\s*[|｜].*$/, '')
      .replace(/\b(official\s+)?(music\s+|lyric\s+|audio\s+|hd\s+)?(video|audio|lyrics?|visuali[sz]er|clip\s+officiel|clip|4k|hq)\b/gi, ' ')
      .replace(/\s+-\s+(remaster|live|radio|single|version|edit|clip|official).*$/i, '')
      .replace(/\s+(feat\.?|ft\.?)\s.*$/i, '').replace(/\s+/g, ' ').replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();
  }
  // plusieurs lectures possibles du couple (artiste, titre) : les titres YouTube sont souvent « Artiste - Titre » ou « Titre - Artiste »
  function variants(t) {
    const artist = (t.artist || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
    const a1 = artist.split(/,|\bfeat\.?\b|\bft\.?\b| & | x /i)[0].trim();
    const title = cleanTitle(t.title), out = [];
    const add = (ar, ti) => { ti = (ti || '').trim(); ar = (ar || '').trim(); if (ti && !out.some((o) => o.artist === ar && o.title === ti)) out.push({ artist: ar, title: ti }); };
    const parts = title.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) {
      const first = parts[0], rest = parts.slice(1).join(' - ');
      if (sim(first, a1) >= .5) add(first, rest);
      else if (sim(parts[parts.length - 1], a1) >= .5) add(parts[parts.length - 1], parts.slice(0, -1).join(' - '));
      add(a1, title); add(first, rest); add(parts[parts.length - 1], parts.slice(0, -1).join(' - '));
    } else add(a1, title);
    add('', out[0] ? out[0].title : title);
    return out;
  }
  const clean = (t) => { const v = variants(t)[0] || { artist: '', title: '' }; return v; };
  function parseLRC(s) {
    const out = [];
    for (const raw of String(s || '').split('\n')) {
      const m = raw.match(/^((?:\[\d+:\d+(?:\.\d+)?\])+)(.*)$/);
      if (!m) continue;
      let text = m[2].trim(), words = null;                       // une ligne vide = pause instrumentale (on garde son horodatage)
      if (/<\d+:\d+(?:\.\d+)?>/.test(text)) {                      // LRC « enrichi » : <mm:ss.xx> devant chaque mot = minutage mot par mot
        const tk = [...text.matchAll(/<(\d+):(\d+(?:\.\d+)?)>([^<]*)/g)].map((x) => ({ t: +x[1] * 60 + +x[2], s: x[3] }));
        words = [];
        tk.forEach((k, j) => {
          const parts = k.s.trim().split(/\s+/).filter(Boolean); if (!parts.length) return;
          const e = j + 1 < tk.length ? tk[j + 1].t : k.t + .8, step = (e - k.t) / parts.length;
          parts.forEach((w, q) => words.push({ t: k.t + q * step, e: k.t + (q + 1) * step, text: w }));
        });
        text = words.map((w) => w.text).join(' ');
        if (!words.length) words = null;
      }
      for (const ts of m[1].matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push(words ? { t: +ts[1] * 60 + +ts[2], text, words } : { t: +ts[1] * 60 + +ts[2], text });
    }
    out.sort((a, b) => a.t - b.t);
    while (out.length && !out[0].text) out.shift();
    return out;
  }

  // ---------- LRCLIB ----------
  const cache = new Map();
  async function jget(url) { const r = await fetch(url); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  async function fetchLyrics(t) {
    const vs = variants(t); if (!vs.length) return null;
    const dur0 = Math.round(dur() || t.duration || 0);
    const cands = new Map(), add = (x) => { if (x && x.id != null && !cands.has(x.id)) cands.set(x.id, x); };
    const search = async (qs) => { const j = await jget('https://lrclib.net/api/search?' + qs); (Array.isArray(j) ? j : []).forEach(add); };
    const goodEnough = () => { for (const c of cands.values()) if ((c.syncedLyrics || c.plainLyrics) && best(c, vs, 0) >= 2.2) return true; return false; };
    let netErr = null;
    const step = async (fn) => { try { await fn(); } catch (e) { netErr = e; } };
    if (dur0 > 0 && vs[0].artist) await step(async () => add(await jget('https://lrclib.net/api/get?artist_name=' + enc(vs[0].artist) + '&track_name=' + enc(vs[0].title) + '&duration=' + dur0)));
    for (const v of vs) {
      if (goodEnough()) break;
      if (v.artist) await step(() => search('track_name=' + enc(v.title) + '&artist_name=' + enc(v.artist)));
      if (!goodEnough()) await step(() => search('q=' + enc((v.artist + ' ' + v.title).trim())));
    }
    if (!cands.size && netErr) throw netErr;
    return { cands: [...cands.values()], vs };
  }
  // note d'un résultat : ressemblance du titre (obligatoire) + de l'artiste + écart de durée (si connue)
  function best(c, vs, d) {
    let b = -9;
    for (const v of vs) {
      const ts = sim(c.trackName || c.name, v.title); if (ts < .5) continue;
      const as = v.artist ? sim(c.artistName, v.artist) : .5;
      b = Math.max(b, ts * 2 + as + (c.syncedLyrics ? .3 : 0) + (c.syncedLyrics && /<\d+:\d+/.test(c.syncedLyrics) ? .6 : 0));   // minutée mot par mot : passe devant
    }
    if (b < 0) return b;
    if (d > 0 && c.duration) { const x = Math.abs(c.duration - d); b += x <= 2 ? 1 : x <= 5 ? .6 : x <= 10 ? .2 : x <= 20 ? -.3 : -1; }
    return b;
  }
  function choose(res, d) {
    if (!res) return null;
    if (res.instrumental) return res;
    const all = res.cands.filter((c) => c.syncedLyrics || c.plainLyrics || c.instrumental);
    if (!all.length) return null;
    const scored = all.map((c) => ({ c, s: best(c, res.vs, d) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s);
    if (!scored.length) return null;
    const syncOk = scored.find((x) => x.c.syncedLyrics && (!(d > 0 && x.c.duration) || Math.abs(x.c.duration - d) <= 60));
    const pickS = syncOk || null;
    if (pickS) { const lines = parseLRC(pickS.c.syncedLyrics); if (lines.length) return { id: pickS.c.id, synced: true, lines }; }
    const pl = scored.find((x) => x.c.plainLyrics);
    if (pl) return { id: pl.c.id, synced: false, lines: pl.c.plainLyrics.split('\n').map((x) => ({ text: x.trim() })) };
    const sy = scored.find((x) => x.c.syncedLyrics);
    if (sy) { const lines = parseLRC(sy.c.syncedLyrics); if (lines.length) return { id: sy.c.id, synced: true, lines }; }
    if (scored.some((x) => x.c.instrumental)) return { instrumental: true };
    return null;
  }

  // ---------- interface ----------
  let userScroll = 0;   // dernier geste de l'utilisateur sur les paroles (on arrête alors le défilement automatique 4 s)
  let lineWords = null, sm = { t: 0, at: 0, last: -1 };
  let curRes = null, pickedDur = false, retry = 0;
  let el = null, open = false, mode = 'lyrics', key = '', ly = null, tok = 0, idx = -2, lit = -1, raf = 0, drag = false, off = 0;
  const hiRes = (u) => (u && /dzcdn\.net/.test(u) ? u.replace(/\/\d+x\d+-/, '/1000x1000-') : u);

  function build() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'fs'; el.className = 'hidden';
    el.innerHTML = `<div class="fs-bg"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i><canvas class="fs-gl"></canvas><div class="fs-kw"><div class="kw-s"><b class="k1"></b><b class="k2"></b><b class="k3"></b><b class="k4"></b></div><div class="kw-s"><b class="k1"></b><b class="k2"></b><b class="k3"></b><b class="k4"></b></div></div></div><div class="fs-shade"></div><div class="fs-frame"></div>
      <button class="fs-close" title="Réduire (Échap)">${I.chevDown}</button>
      <div class="fs-sync hidden">
        <button class="lyb-prev" title="Version précédente"><svg viewBox="0 0 24 24"><path d="M14.5 6l-6 6 6 6"/></svg></button>
        <div class="lyb-src"><button class="lyb-sbtn" title="Source des paroles"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h11M4 17h7"/></svg><span class="lyb-sname">Sonora Mono</span><span class="lyb-cnt"></span><svg class="lyb-car" viewBox="0 0 24 24"><path d="M7 14l5-5 5 5"/></svg></button><div class="lyb-menu hidden"></div></div>
        <button class="lyb-next" title="Version suivante"><svg viewBox="0 0 24 24"><path d="M9.5 6l6 6-6 6"/></svg></button>
        <i class="lyb-sep"></i><button class="lyb-rate" title="Vitesse des paroles (cadence)"><svg viewBox="0 0 24 24"><path d="M5.6 18.4A9 9 0 1 1 18.4 18.4"/><path d="M12 12l3.5-3.5"/></svg><span class="lyb-rv">Auto</span></button><div class="lyb-rpop hidden"><div class="lyb-rh">Vitesse des paroles</div><div class="lyb-rr"><button data-r="-0.02">−</button><span class="lyb-rx">×1.00</span><button data-r="0.02">+</button></div><button class="lyb-ra" data-r="auto">Auto</button><div class="lyb-rd"></div></div>
        <i class="lyb-sep"></i><button class="lyb-o" data-o="-0.5" title="Paroles plus tôt"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button><span class="lyb-time" title="Double-clic : remettre à 0"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg><span class="fs-off">0.0s</span></span><button class="lyb-o" data-o="0.5" title="Paroles plus tard"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>
        <i class="lyb-sep"></i><button class="lyb-bad" title="Signaler : ce ne sont pas les bonnes paroles (version suivante)"><svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg></button>
      </div>
      <div class="lyb-edit hidden"><div class="lyb-ebox"><div class="lyb-eh">Mes paroles</div><div class="lyb-ed">Colle les paroles du titre. Avec des minutages [01:23.45] (format .lrc), elles défileront en rythme.</div><textarea spellcheck="false"></textarea><div class="lyb-eb"><button data-e="del">Supprimer</button><span></span><button data-e="cancel">Annuler</button><button data-e="save" class="main">Enregistrer</button></div></div></div>
      <div class="fs-main">
        <section class="fs-left">
          <div class="fs-cover"></div>
          <div class="fs-meta"><div class="fs-title"></div><div class="fs-artist"><i class="fs-aph"></i><span></span></div></div>
          <div class="fs-seek"><span class="fs-cur">0:00</span><input class="fs-range" type="range" min="0" max="1000" value="0"><span class="fs-dur">0:00</span></div>
          <div class="fs-ctrl"><button data-c="btn-shuffle"></button><button data-c="btn-prev"></button><button class="fs-play" data-c="btn-play"></button><button data-c="btn-next"></button><button data-c="btn-repeat"></button></div>
          <div class="fs-vol"><span>${I.volHigh}</span><input class="fs-vrange" type="range" min="0" max="100"></div>
        </section>
        <section class="fs-lyrics"><div class="fs-ly-in"></div><div class="fs-msg"></div></section>
      </div>
      <button class="fs-ly-btn" title="Afficher / masquer les paroles"></button>
      <div class="pillg fs-wctl">${(document.getElementById('wctl') || {}).innerHTML || ''}</div>`;
    frameWatch();
    const lyBox = el.querySelector('.fs-lyrics'); ['wheel', 'touchstart', 'pointerdown'].forEach((ev) => lyBox.addEventListener(ev, () => { userScroll = Date.now(); }, { passive: true }));
    document.body.appendChild(el);
    const q = (s) => el.querySelector(s);
    el.querySelector('.fs-close').onclick = close;
    { const wc = el.querySelector('.fs-wctl'), api = () => window.api || {};            // boutons de fenêtre (réduire / agrandir / fermer) aussi dans ce mode
      wc.addEventListener('click', (e) => { const b = e.target.closest('[data-wc]'); if (b && api().winCmd) api().winCmd(b.dataset.wc); setTimeout(() => { const m = document.getElementById('wc-max'), mine = wc.querySelector('[data-wc="max"]'); if (m && mine) { mine.innerHTML = m.innerHTML; mine.title = m.title; } }, 250); });
      const mine = wc.querySelector('[data-wc="max"]'); if (mine) mine.removeAttribute('id'); }
    el.querySelector('.fs-ly-btn').onclick = () => setMode(mode === 'lyrics' ? 'cover' : 'lyrics');
    el.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { const s = g(b.dataset.c); if (s) s.click(); }; });
    q('.lyb-sbtn').onclick = (e) => { e.stopPropagation(); const m = q('.lyb-menu'); if (m.classList.contains('hidden')) { paintMenu(); m.classList.remove('hidden'); q('.lyb-src').classList.add('open'); moreVersions(); } else { m.classList.add('hidden'); q('.lyb-src').classList.remove('open'); } };
    el.addEventListener('click', (e) => { if (!e.target.closest('.lyb-rpop,.lyb-rate')) q('.lyb-rpop').classList.add('hidden'); if (!e.target.closest('.lyb-src')) { q('.lyb-menu').classList.add('hidden'); q('.lyb-src').classList.remove('open'); } });
    q('.lyb-menu').addEventListener('click', (e) => { const b = e.target.closest('[data-ly]'); if (b) { q('.lyb-menu').classList.add('hidden'); q('.lyb-src').classList.remove('open'); menuAct(b.dataset.ly); } });
    q('.lyb-time').ondblclick = () => { off = 0; delete OFFS[key]; keep('sonora.lyoffs', OFFS); idx = -2; showOff(); };
    q('.lyb-bad').onclick = () => nextVersion(1); q('.lyb-next').onclick = () => nextVersion(1); q('.lyb-prev').onclick = () => nextVersion(-1);
    q('.lyb-rate').onclick = (e) => { e.stopPropagation(); paintRate(); q('.lyb-rpop').classList.toggle('hidden'); };
    q('.lyb-rpop').addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-r]'); if (!b) return;
      if (b.dataset.r === 'auto') delete RATE[key]; else RATE[key] = Math.min(1.7, Math.max(0.5, Math.round((rate() + +b.dataset.r) * 100) / 100));
      keep('sonora.lyrate', RATE); idx = -2; paintRate(); });
    q('.lyb-edit').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (!b) return; const ta = q('.lyb-edit textarea');
      if (b.dataset.e === 'save') { const v = ta.value.trim(); if (v) { MYLY[key] = v; SRCP[key] = 'mine'; } else delete MYLY[key]; keep('sonora.mylyrics', MYLY); keep('sonora.lysrc', SRCP); applySource(); }
      if (b.dataset.e === 'del') { delete MYLY[key]; if (SRCP[key] === 'mine') delete SRCP[key]; keep('sonora.mylyrics', MYLY); keep('sonora.lysrc', SRCP); applySource(); }
      q('.lyb-edit').classList.add('hidden'); });
    el.querySelectorAll('.lyb-o').forEach((b) => { b.onclick = () => { off = Math.round((off + +b.dataset.o) * 10) / 10; OFFS[key] = off; if (typeof store === 'function') store('sonora.lyoffs', OFFS); idx = -2; showOff(); }; });
    const range = q('.fs-range');
    range.addEventListener('input', () => { drag = true; if (typeof fill === 'function') fill(range); q('.fs-cur').textContent = fmt(range.value / 1000 * dur()); });
    range.addEventListener('change', () => { seek(range.value / 1000 * dur()); drag = false; });
    const vr = q('.fs-vrange');
    vr.addEventListener('input', () => { if (typeof fill === 'function') fill(vr); const v = g('volume'); if (v) { v.value = vr.value; v.dispatchEvent(new Event('input', { bubbles: true })); } });
    // épingler une phrase des paroles sur ton profil : une épingle apparaît au survol d'une ligne
    {
      const box = q('.fs-lyrics'), pin = document.createElement('button');
      pin.className = 'ly-pin'; pin.type = 'button'; pin.title = 'Épingler cette phrase sur ton profil'; pin.setAttribute('aria-label', 'Épingler cette phrase sur ton profil');
      pin.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 15v5"/></svg>';
      box.appendChild(pin); let pinI = -1;
      if (!document.getElementById('ly-pin-css')) { const st = document.createElement('style'); st.id = 'ly-pin-css'; st.textContent = '.ly-pin{position:absolute;z-index:6;width:34px;height:34px;display:grid;place-items:center;padding:0;border:1px solid rgba(255,255,255,.18);border-radius:50%;background:rgba(20,20,22,.6);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;cursor:pointer;opacity:0;transform:scale(.8);pointer-events:none;transition:opacity .15s,transform .15s,background .15s}.ly-pin.show{opacity:1;transform:none;pointer-events:auto}.ly-pin:hover{background:rgba(255,255,255,.2)}.ly-pin.done{background:#fff;color:#111}.ly-pin svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}'; document.head.appendChild(st); }
      const hide = () => { pin.classList.remove('show'); pinI = -1; };
      box.addEventListener('mousemove', (e) => {
        if (CAL.on) return hide(); const p = e.target.closest('.ly[data-i]'); if (e.target.closest('.ly-pin')) return;
        if (!p || !p.textContent.trim()) return hide();
        const br = box.getBoundingClientRect(), r = p.getBoundingClientRect();
        pinI = +p.dataset.i; pin.style.top = (r.top - br.top + box.scrollTop + r.height / 2 - 17) + 'px'; pin.style.left = Math.min(br.width - 44, r.right - br.left + 10) + 'px'; pin.classList.add('show');
      });
      box.addEventListener('mouseleave', hide);
      pin.addEventListener('click', (e) => {
        e.stopPropagation(); if (pinI < 0) return;
        const p = box.querySelector(`.ly[data-i="${pinI}"]`), t = S.queue && S.queue[S.qi]; if (!p || !t) return;
        const txt = p.textContent.replace(/\s+/g, ' ').trim().slice(0, 200), at = ly && ly.synced && ly.lines[pinI] ? Math.max(0, ly.lines[pinI].t - off) : null;
        const img = typeof t.image === 'string' && /^https?:/.test(t.image) ? t.image : '';
        const track = { id: t.id, title: t.title, artist: t.artist, album: t.album, image: img, duration: t.duration, videoId: t.videoId, source: t.source };
        if (t.lazy || (t.source === 'youtube' && !t.videoId)) track.lazy = true;
        if (window.sonoraQuote) window.sonoraQuote.set({ t: txt, by: t.artist || '', track, at });
        pin.classList.add('done'); setTimeout(() => pin.classList.remove('done'), 900);
        if (window.toast) toast('Phrase épinglée sur ton profil');
        if (window.sonoraPublish) window.sonoraPublish();
      });
    }
    q('.fs-ly-in').addEventListener('click', (e) => { if (CAL.on) { calTap(); return; } if (e.target.closest('.ly-est-cta')) { calStart(); return; } const p = e.target.closest('.ly[data-i]'); if (p && ly && ly.synced) seek((ly.lines[+p.dataset.i].t - off) / rate()); });
    document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') close(); });
  }
  const dur = () => (typeof curDur === 'function' ? curDur() : 0) || 0;
  const time = () => {
    const raw = (typeof curTime === 'function' ? curTime() : 0) || 0, now = performance.now();
    const playing = typeof isPaused === 'function' ? !isPaused() : true;
    if (raw !== sm.last) { sm.last = raw; sm.t = raw; sm.at = now; }        // nouvelle mesure
    if (!playing) { sm.t = raw; sm.at = now; return raw; }
    const est = sm.t + (now - sm.at) / 1000;                                   // entre deux mesures : on avance avec l'horloge
    return Math.abs(est - raw) > .6 ? raw : Math.max(raw, est);
  };
  function seek(sec) {
    if (window.__jm) { window.__jm.cmd('seek', Math.max(0, sec)); return; }
    if (window.__rm) { window.__rm.cmd('seek', Math.max(0, sec)); return; }
    if (typeof isYT === 'function' && isYT()) { if (typeof ytReady !== 'undefined' && ytReady) ytPlayer.seekTo(Math.max(0, sec), true); }
    else if (typeof audio !== 'undefined') audio.currentTime = Math.max(0, sec);
  }
  const showOff = () => { el.querySelector('.fs-off').textContent = (off > 0 ? '+' : off < 0 ? '−' : '') + Math.abs(off).toFixed(1) + 's'; };

  function setMode(m) {
    mode = m;
    el.classList.toggle('cover', m === 'cover');
    el.querySelector('.fs-ly-btn').classList.toggle('on', m === 'lyrics');
    el.querySelector('.fs-sync').classList.toggle('hidden', m !== 'lyrics');
    el.querySelector('.fs-sync').classList.toggle('nosync', !(ly && ly.synced));
    paintBar();
    idx = -2;
  }

  function loadTrack(t, again) {
    key = norm((t.artist || '') + '|' + (t.title || ''));
    off = OFFS[key] || 0; showOff();
    const img = hiRes(t.image || t.fbimg);
    const cv = el.querySelector('.fs-cover'); cv.dataset.real = t.image && t.hq !== false ? '1' : '';
    cv.style.backgroundImage = img ? `url('${img}')` : '';
    setWarp(t.image || t.fbimg || img);
    cv.innerHTML = img ? '' : I.note;
    // pochette grise : si la version HD ne charge pas (ou est le gris par défaut), on retombe sur l'image d'origine
    if (img) { const raw = t.image || t.fbimg, im = new Image(); const bad = () => { if (raw && raw !== img && cv.style.backgroundImage.indexOf(img) > -1) cv.style.backgroundImage = `url('${raw}')`; }; im.onerror = bad; im.onload = () => { if (im.naturalWidth && im.naturalWidth <= 130 && raw !== img) bad(); }; im.src = img; }
    try { if (!t.image && window.sonoraCover) window.sonoraCover.ensure(t, true); } catch (e) { /* ignoré */ }
    if (window.sonoraAmbient) window.sonoraAmbient.update(true);
    el.querySelector('.fs-title').textContent = t.title || '';
    el.querySelector('.fs-artist span').textContent = t.artist || '';
    { const fa = el.querySelector('.fs-artist'); if (t.artist) { fa.dataset.aopen = t.artist; fa.title = 'Voir l’artiste'; } else { delete fa.dataset.aopen; fa.title = ''; } }
    const ph = el.querySelector('.fs-aph'); ph.style.backgroundImage = ''; ph.style.display = 'none';
    if (window.dzArtist) window.dzArtist(t.artist).then((u) => { if (u && key === norm((t.artist || '') + '|' + (t.title || ''))) { if (!img && !cv.dataset.real) { cv.style.backgroundImage = `url('${u}')`; cv.innerHTML = ''; } ph.style.backgroundImage = `url('${u}')`; ph.style.display = 'inline-block'; } });
    ly = null; idx = -2; lit = -1; localLy = null; curTrack = t; srcName = 'Sonora Mono';
    renderLyrics('Recherche des paroles…');
    { const lp = t.source === 'local' && (t.path || (String(t.id || '').startsWith('l:') ? String(t.id).slice(2) : '')), k0 = key;
      if (lp && window.api && window.api.localLyrics) window.api.localLyrics(lp).then((txt) => { if (txt && k0 === key) { localLy = txt; if (!SRCP[key] && !PICK[key]) applySource(); } }).catch(() => {}); }
    const my = ++tok, k = key; curRes = null; pickedDur = false; clearTimeout(retry);
    const done = (r, err) => {
      if (my !== tok) return;
      if (!err) cache.set(k, r || null);
      curRes = r || null; pickedDur = dur() > 0; curTrack = t;
      const c = applySource(true);
      if (r && !err) setTimeout(() => { if (my === tok) moreVersions(); }, 400);   // pour afficher tout de suite « 1/3 » et les flèches
      if (!ly) renderLyrics(c && c.instrumental ? 'Instrumental' : err ? 'Connexion impossible, nouvelle tentative…' : 'Paroles introuvables pour ce titre');
      setMode(mode);
      if (err) retry = setTimeout(() => { if (my === tok && open) loadTrack(t, true); }, 4000);
    };
    if (cache.has(k)) done(cache.get(k));
    else fetchLyrics(t).then((r) => done(r), (e) => done(null, e || true));
  }

  // ---------- sources des paroles ----------
  let srcName = 'Sonora Mono', localLy = null, curTrack = null;
  const fromText = (txt) => { const l = parseLRC(txt); return l.length ? { id: 'txt', synced: true, lines: l } : { id: 'txt', synced: false, lines: String(txt).split('\n').map((x) => ({ text: x.trim() })) }; };
  const toLy = (c) => { if (c.syncedLyrics) { const l = parseLRC(c.syncedLyrics); if (l.length) return { id: c.id, synced: true, lines: l }; } return c.plainLyrics ? { id: c.id, synced: false, lines: c.plainLyrics.split('\n').map((x) => ({ text: x.trim() })) } : null; };
  function ranked() {
    if (!curRes || !curRes.cands) return [];
    return curRes.cands.filter((c) => c.syncedLyrics || c.plainLyrics).map((c) => ({ c, s: best(c, curRes.vs, dur()) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s).map((x) => x.c);
  }
  // ordre : mes paroles > version choisie à la main > fichier .lrc local > meilleure version LRCLIB
  // source : celle choisie pour ce titre, sinon mes paroles > fichier .lrc > LRCLIB ; dans LRCLIB, la version choisie à la main ou la meilleure
  const curSrc = () => { const p = SRCP[key]; if (p === 'mine' && MYLY[key]) return 'mine'; if (p === 'local' && localLy) return 'local'; if (p === 'lrclib') return 'lrclib'; return MYLY[key] ? 'mine' : localLy ? 'local' : 'lrclib'; };
  const NAMES = { lrclib: 'Sonora Mono', local: 'Fichier .lrc', mine: 'Mes paroles' };
  function applySource(quiet) {
    let c = null; const src = curSrc();
    if (src === 'mine') ly = fromText(MYLY[key]);
    else if (src === 'local') ly = fromText(localLy);
    else { const pk = PICK[key] != null && ranked().find((x) => x.id == PICK[key]); if (pk) ly = toLy(pk); else { c = choose(curRes, dur()); ly = c && c.lines ? c : null; } }
    srcName = NAMES[src];
    idx = -2; lit = -1;
    if (ly || !quiet) renderLyrics(ly ? '' : 'Paroles introuvables pour ce titre');
    setMode(mode);
    return c;
  }
  // vitesse : durée de la version des paroles ÷ durée du son en cours (versions slowed / sped up / nightcore)
  const lyDur = () => { if (!ly || !curRes || !curRes.cands || curSrc() !== 'lrclib') return 0; const c = curRes.cands.find((x) => x.id === ly.id); return (c && c.duration) || 0; };
  function autoRate() {
    const a = lyDur(), d = dur(); if (!(ly && ly.synced) || !a || !d) return 1;
    const r = a / d; return Math.abs(1 - r) > 0.06 && r > 0.55 && r < 1.7 ? r : 1;
  }
  const rate = () => (typeof RATE[key] === 'number' ? RATE[key] : autoRate());
  function paintRate() {
    if (!el) return; const man = typeof RATE[key] === 'number', r = rate();
    el.querySelector('.lyb-rv').textContent = man ? '×' + r.toFixed(2) : Math.abs(r - 1) < 0.005 ? 'Auto' : 'Auto ×' + r.toFixed(2);
    el.querySelector('.lyb-rx').textContent = '×' + r.toFixed(2);
    el.querySelector('.lyb-ra').classList.toggle('on', !man);
    const a = lyDur(), d = dur();
    el.querySelector('.lyb-rd').textContent = a && d ? `Paroles minutées sur ${Math.floor(a / 60)}:${String(Math.round(a % 60)).padStart(2, '0')}, son de ${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}` : '';
  }
  function paintBar() {
    paintRate();
    if (!el) return; const src = curSrc(), list = src === 'lrclib' ? ranked() : [], i = ly ? list.findIndex((x) => x.id === ly.id) : -1;
    el.querySelector('.lyb-sname').textContent = NAMES[src] + (ly && ly.est ? ' · minutage estimé' : '');
    el.querySelector('.lyb-cnt').textContent = list.length > 1 && i > -1 ? `${i + 1}/${list.length}` : '';
    el.querySelectorAll('.lyb-prev,.lyb-next').forEach((b) => b.classList.toggle('dim', !(src === 'lrclib' && list.length > 1)));
  }
  // la recherche s'arrête dès qu'une bonne version est trouvée : pour naviguer entre les versions, on les cherche toutes
  let moreFor = '';
  async function moreVersions() {
    if (!curRes || !curRes.vs || moreFor === key) return; moreFor = key; const k = key;
    const seen = new Set(curRes.cands.map((c) => c.id));
    for (const v of curRes.vs.slice(0, 3)) {
      for (const qs of [v.artist ? 'track_name=' + enc(v.title) + '&artist_name=' + enc(v.artist) : null, 'q=' + enc((v.artist + ' ' + v.title).trim())]) {
        if (!qs) continue;
        try { const j = await jget('https://lrclib.net/api/search?' + qs); (Array.isArray(j) ? j : []).forEach((c) => { if (c && c.id != null && !seen.has(c.id)) { seen.add(c.id); curRes.cands.push(c); } }); } catch (e) { /* ignoré */ }
        if (k !== key) return;
      }
    }
    paintBar(); const m = el.querySelector('.lyb-menu'); if (m && !m.classList.contains('hidden')) paintMenu();
  }
  async function nextVersion(dir) {
    await moreVersions();
    const list = ranked(); if (!list.length) { if (typeof toast === 'function') toast('Aucune autre version trouvée'); return; }
    const i = curSrc() === 'lrclib' && ly ? list.findIndex((x) => x.id === ly.id) : -1, n = list[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + list.length) % list.length];
    SRCP[key] = 'lrclib'; PICK[key] = n.id; keep('sonora.lysrc', SRCP); keep('sonora.lypick', PICK); applySource();
    if (list.length < 2 && typeof toast === 'function') toast('C’est la seule version trouvée');
  }
  function paintMenu() {
    const src = curSrc(), n = ranked().length, ck = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const it = (id, name, cnt) => `<button data-ly="${id}" class="${src === id ? 'on' : ''}"><span>${name}</span>${src === id ? ck : `<em>${cnt}</em>`}</button>`;
    let h = it('lrclib', 'Sonora Mono', n || '');
    if (localLy) h += it('local', 'Fichier .lrc', 1);
    h += MYLY[key] ? it('mine', 'Mes paroles', 1) : '';
    h += `<i></i><button data-ly="edit"><span>${MYLY[key] ? 'Modifier mes paroles…' : 'Écrire mes paroles…'}</span></button>`;
    if (ly && ly.lines && ly.lines.some((l) => l.text)) h += `<button data-ly="cal"><span>Caler les paroles sur le son…</span></button>`;
    el.querySelector('.lyb-menu').innerHTML = h;
  }
  function menuAct(a) {
    if (a === 'cal') { calStart(); return; }
    if (a === 'lrclib' || a === 'local' || a === 'mine') { SRCP[key] = a; keep('sonora.lysrc', SRCP); applySource(); }
    else if (a === 'edit') { const ta = el.querySelector('.lyb-edit textarea'); ta.value = MYLY[key] || (ly ? (ly.synced ? ly.lines.map((l) => `[${String(Math.floor(l.t / 60)).padStart(2, '0')}:${(l.t % 60).toFixed(2).padStart(5, '0')}]${l.text}`) : ly.lines.map((l) => l.text)).join('\n') : ''); el.querySelector('.lyb-edit').classList.remove('hidden'); ta.focus(); }
    else if (a === 'genius') { const v = curTrack ? clean(curTrack) : { artist: '', title: '' }; const u = 'https://genius.com/search?q=' + enc((v.artist + ' ' + v.title).trim()); if (window.api && window.api.openExternal) window.api.openExternal(u); else window.open(u); }
  }
  // style de la barre
  { const st = document.createElement('style'); st.textContent = `
#fs .fs-sync{top:0 !important;left:50%;transform:translateX(-50%);gap:0;padding:0 8px;height:30px;border-radius:0 0 14px 14px;background:rgba(255,255,255,.07);border:0;border:1px solid rgba(255,255,255,.09);border-top:0;backdrop-filter:blur(22px) saturate(1.4);-webkit-backdrop-filter:blur(22px) saturate(1.4);font:600 12px/1 var(--font);color:rgba(255,255,255,.82)}
#fs .fs-sync button{display:grid;place-items:center;height:24px;width:auto;min-width:24px;padding:0 4px;border-radius:7px;color:inherit;background:none;font:inherit}
#fs .fs-sync button:hover{background:rgba(255,255,255,.1);color:#fff}
#fs .fs-sync svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#fs .lyb-sbtn{display:flex !important;align-items:center;gap:6px;padding:0 6px !important}
#fs .lyb-sname{letter-spacing:.02em} #fs .lyb-cnt{font-family:ui-monospace,Consolas,monospace;font-size:11px;opacity:.55} #fs .lyb-cnt:empty{display:none}
#fs .lyb-car{width:11px !important;height:11px !important;opacity:.7;transition:transform .15s} #fs .lyb-src.open .lyb-car{transform:rotate(180deg)}
#fs .lyb-prev.dim,#fs .lyb-next.dim{opacity:.3;pointer-events:none}
#fs .lyb-sep{width:1px;height:14px;background:rgba(255,255,255,.14);margin:0 6px}
#fs .lyb-time{display:flex;align-items:center;gap:5px;padding:0 6px} #fs .lyb-time svg{opacity:.75}
#fs .fs-off{min-width:30px;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;font-variant-numeric:tabular-nums}
#fs .fs-sync.nosync .lyb-o,#fs .fs-sync.nosync .lyb-time{opacity:.3;pointer-events:none}
#fs .lyb-src{position:relative}
#fs .fs-sync{position:absolute}
#fs .lyb-rate{display:flex !important;align-items:center;gap:5px;padding:0 6px !important} #fs .lyb-rv{font-family:ui-monospace,Consolas,monospace;font-size:11px}
#fs .lyb-rpop{position:absolute;top:34px;left:50%;transform:translateX(-50%);width:210px;padding:10px;border-radius:12px;background:rgba(18,18,20,.97);border:1px solid rgba(255,255,255,.07);box-shadow:0 18px 40px rgba(0,0,0,.55);z-index:5;text-align:center}
#fs .lyb-rh{font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.55;margin-bottom:8px}
#fs .lyb-rr{display:flex;align-items:center;justify-content:center;gap:10px} #fs .lyb-rr button{width:30px !important;height:30px !important;background:rgba(255,255,255,.08) !important;font-size:16px !important}
#fs .lyb-rx{font-family:ui-monospace,Consolas,monospace;font-size:15px;min-width:56px}
#fs .lyb-ra{width:100% !important;margin-top:8px;height:28px !important;background:rgba(255,255,255,.06) !important} #fs .lyb-ra.on{background:var(--accent) !important;color:var(--accent-text,#fff) !important}
#fs .lyb-rd{font-size:11px;opacity:.5;margin-top:8px;line-height:1.35} #fs .lyb-rd:empty{display:none}
#fs .fs-sync.nosync .lyb-rate{opacity:.3;pointer-events:none}
#fs .lyb-gen{display:flex !important;align-items:center;gap:4px;padding:0 7px !important} #fs .lyb-gen b{font-weight:800;font-size:11.5px;letter-spacing:.02em}
#fs .lyb-menu{position:absolute;left:-4px;top:32px;min-width:170px;padding:4px;border-radius:12px;background:rgba(30,30,34,.55);backdrop-filter:blur(26px) saturate(1.4);border:1px solid rgba(255,255,255,.07);box-shadow:0 18px 40px rgba(0,0,0,.55);z-index:5;text-align:left}
#fs .lyb-menu button{display:flex !important;align-items:center;justify-content:space-between;gap:16px;width:100% !important;height:30px !important;padding:0 10px !important;border-radius:8px !important;font-size:12px;color:rgba(255,255,255,.8)}
#fs .lyb-menu button.on{background:rgba(255,255,255,.1);color:#fff}
#fs .lyb-menu em{font-style:normal;font-family:ui-monospace,Consolas,monospace;font-size:11px;opacity:.5}
#fs .lyb-menu button svg{width:14px;height:14px;stroke-width:2.4}
#fs .lyb-menu > i{display:block;height:1px;margin:4px 6px;background:rgba(255,255,255,.08)}
#fs .lyb-edit{position:absolute;inset:0;z-index:6;display:grid;place-items:center;background:rgba(0,0,0,.5)}
#fs .lyb-ebox{width:min(560px,90vw);padding:20px;border-radius:18px;background:#141416;border:1px solid rgba(255,255,255,.08)}
#fs .lyb-eh{font-size:18px;font-weight:800} #fs .lyb-ed{font-size:13px;opacity:.6;margin:4px 0 12px}
#fs .lyb-ebox textarea{width:100%;height:46vh;resize:none;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:#0b0b0c;color:#fff;padding:12px;font:13px/1.5 ui-monospace,Consolas,monospace}
#fs .lyb-eb{display:flex;gap:8px;margin-top:12px} #fs .lyb-eb span{flex:1} #fs .lyb-eb button{height:38px;padding:0 16px;border-radius:999px;background:rgba(255,255,255,.08);font-weight:700}
#fs .lyb-eb .main{background:var(--accent);color:var(--accent-text,#fff)}
#fs .hidden{display:none !important}`; document.head.appendChild(st); }

  // ---------- fond animé : la pochette, très floutée, qui coule et tourne lentement (fondu d'1 s quand le son change) ----------
  let kwUrl = '', kwSlot = 0;
  // ---------- cadre façon Liner : bord sombre tout autour, et des « encoches » reliées au bord pour les boutons ----------
  const FM = 6, FT = 7, FNB = 39, FR = 16, Fr = 10;   // marge, haut du panneau, bas des encoches, arrondi du panneau, arrondi des encoches
  function framePath(W, H) {
    const q = (sel) => { const n = el.querySelector(sel); if (!n || n.offsetParent === null || n.classList.contains('hidden')) return null; const b = n.getBoundingClientRect(), o = el.getBoundingClientRect(); return [b.left - o.left, b.right - o.left]; };
    const L = q('.fs-flash') || q('.fs-close'), C = q('.fs-sync'), Rr = q('.fs-wctl');
    const l0 = FM, r0 = W - FM, t = FT, b = H - FM, nb = FNB, pad = 8;
    let d = '';
    // départ : bord gauche, sous l'encoche gauche
    const lx = L ? L[1] + pad : 0;
    if (lx) { d += `M${l0},${b - FR} L${l0},${nb + FR} A${FR},${FR} 0 0 1 ${l0 + FR},${nb} L${lx - Fr},${nb} A${Fr},${Fr} 0 0 0 ${lx},${nb - Fr} L${lx},${t + Fr} A${Fr},${Fr} 0 0 1 ${lx + Fr},${t}`; }
    else d += `M${l0},${b - FR} L${l0},${t + FR} A${FR},${FR} 0 0 1 ${l0 + FR},${t}`;
    if (C) { const a = C[0] - pad, z = C[1] + pad; d += ` L${a - Fr},${t} A${Fr},${Fr} 0 0 1 ${a},${t + Fr} L${a},${nb - Fr} A${Fr},${Fr} 0 0 0 ${a + Fr},${nb} L${z - Fr},${nb} A${Fr},${Fr} 0 0 0 ${z},${nb - Fr} L${z},${t + Fr} A${Fr},${Fr} 0 0 1 ${z + Fr},${t}`; }
    const rx = Rr ? Rr[0] - pad : 0;
    if (rx) d += ` L${rx - Fr},${t} A${Fr},${Fr} 0 0 1 ${rx},${t + Fr} L${rx},${nb - Fr} A${Fr},${Fr} 0 0 0 ${rx + Fr},${nb} L${r0 - FR},${nb} A${FR},${FR} 0 0 1 ${r0},${nb + FR}`;
    else d += ` L${r0 - FR},${t} A${FR},${FR} 0 0 1 ${r0},${t + FR}`;
    d += ` L${r0},${b - FR} A${FR},${FR} 0 0 1 ${r0 - FR},${b} L${l0 + FR},${b} A${FR},${FR} 0 0 1 ${l0},${b - FR} Z`;
    return d;
  }
  let frRaf = 0;
  function frame() {
    cancelAnimationFrame(frRaf);
    frRaf = requestAnimationFrame(() => {
      const f = el && el.querySelector('.fs-frame'); if (!f || el.classList.contains('hidden')) return;
      const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path fill-rule="evenodd" fill="#000" d="M0,0H${W}V${H}H0Z ${framePath(W, H)}"/></svg>`;
      const u = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      f.style.webkitMaskImage = u; f.style.maskImage = u;
    });
  }
  function frameWatch() {
    const ro = new ResizeObserver(frame); ['.fs-sync', '.fs-wctl', '.fs-close', '.fs-flash'].forEach((s) => { const n = el.querySelector(s); if (n) ro.observe(n); });
    ro.observe(el); new MutationObserver(frame).observe(el.querySelector('.fs-sync'), { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(frame).observe(el, { attributes: true, attributeFilter: ['class'] });
  }

  function setWarp(u) {
    if (!el) return; u = u || '';
    if (u === kwUrl) return; kwUrl = u;
    el.classList.toggle('has-kw', !!u);
    if (!u) return;
    const slots = el.querySelectorAll('.kw-s'), next = slots[kwSlot = 1 - kwSlot], prev = slots[1 - kwSlot];
    const show = () => { next.querySelectorAll('b').forEach((b) => { b.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; }); next.classList.add('on'); prev.classList.remove('on'); };
    const im = new Image(); im.onload = show; im.onerror = show; im.src = u;
    glCover(u);
  }

  // ---------- fond animé WebGL (même idée que Liner/Apple Music) : la pochette réduite à quelques pixels,
  // tordue en continu par des vagues, puis floutée : il ne reste que ses couleurs qui coulent. Repli : la version CSS ci-dessus.
  const GL = { ok: false, raf: 0, last: 0, t0: performance.now(), mix: 1, mixAt: 0 };
  function glInit() {
    if (GL.tried) return GL.ok; GL.tried = true;
    const cv = el.querySelector('.fs-gl'); if (!cv) return false;
    const g = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' }); if (!g) return false;
    const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;varying vec2 v;uniform sampler2D A,B;uniform float t,m,asp;
vec3 smp(sampler2D s,vec2 q){return texture2D(s,q).rgb;}
void main(){
  vec2 q=(v-.5)*vec2(asp,1.)*.62;
  float a=t*.035; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  for(int i=0;i<4;i++){float f=float(i);
    q+=.16*vec2(sin(q.y*3.3+t*.4+f*1.7),cos(q.x*2.9-t*.34+f*2.3));
    q=mat2(.86,-.5,.5,.86)*q*1.04;}
  vec2 u=q+.5;
  vec3 c=mix(smp(A,u),smp(B,u),m);
  float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.45);
  c*=.66-.24*length(v-.5);
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(c,1.);}`;
    const sh = (ty, src) => { const o = g.createShader(ty); g.shaderSource(o, src); g.compileShader(o); return g.getShaderParameter(o, g.COMPILE_STATUS) ? o : null; };
    const a = sh(g.VERTEX_SHADER, vs), b = sh(g.FRAGMENT_SHADER, fs); if (!a || !b) return false;
    const pr = g.createProgram(); g.attachShader(pr, a); g.attachShader(pr, b); g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) return false;
    g.useProgram(pr);
    const bf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, bf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const lp = g.getAttribLocation(pr, 'p'); g.enableVertexAttribArray(lp); g.vertexAttribPointer(lp, 2, g.FLOAT, false, 0, 0);
    const tex = () => { const o = g.createTexture(); g.bindTexture(g.TEXTURE_2D, o); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([10, 10, 12, 255])); return o; };
    Object.assign(GL, { g, cv, pr, tA: tex(), tB: tex(), uT: g.getUniformLocation(pr, 't'), uM: g.getUniformLocation(pr, 'm'), uAsp: g.getUniformLocation(pr, 'asp') });
    g.uniform1i(g.getUniformLocation(pr, 'A'), 0); g.uniform1i(g.getUniformLocation(pr, 'B'), 1);
    GL.ok = true; return true;
  }
  function glCover(u) {
    if (!u || !glInit()) return;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const N = 32, c = document.createElement('canvas'); c.width = c.height = N;            // 32×32 : on ne garde que les couleurs, pas les formes
        const x = c.getContext('2d'), s = Math.min(im.width, im.height); x.filter = 'blur(1.5px)';
        x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, -2, -2, N + 4, N + 4);
        const g = GL.g;
        // l'ancienne image passe en A, la nouvelle en B, puis fondu de 1,2 s
        const old = GL.mix >= .5 ? GL.tB : GL.tA; if (old !== GL.tA) { GL.tB = GL.tA; GL.tA = old; }
        g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, GL.tB); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
        g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, GL.tA);
        GL.mix = 0; GL.mixAt = performance.now();
        el.classList.add('has-gl'); glLoop();
      } catch (e) { el.classList.remove('has-gl'); }              // image protégée (pas de CORS) : on garde le fond CSS
    };
    im.src = u;
  }
  function glSize() {
    const k = MOB ? .12 : .18, w = Math.max(32, Math.round(innerWidth * k)), h = Math.max(32, Math.round(innerHeight * k));
    if (GL.cv.width !== w || GL.cv.height !== h) { GL.cv.width = w; GL.cv.height = h; GL.g.viewport(0, 0, w, h); }
  }
  function glLoop() {
    cancelAnimationFrame(GL.raf);
    const fr = (now) => {
      if (!open || !GL.ok) return;
      GL.raf = requestAnimationFrame(fr);
      if (now - GL.last < (MOB ? 50 : 33)) return;
      const dt = GL.last ? Math.min(100, now - GL.last) : 0; GL.last = now;      // 30 images/s (20 sur téléphone) : largement assez pour un fond flou
      const playing = !(typeof isPaused === 'function' && isPaused());
      el.classList.toggle('fs-paused', !playing);
      if (playing) GL.acc = (GL.acc || 0) + dt;                          // en pause, le fond s'arrête (le temps n'avance plus)
      else if (GL.mix >= 1 && now - (GL.lastDraw || 0) < 500) return;       // rien ne bouge : on redessine rarement (taille de fenêtre…)
      GL.lastDraw = now;
      glSize();
      const g = GL.g; GL.mix = Math.min(1, (now - GL.mixAt) / 1200);
      g.uniform1f(GL.uT, (GL.acc || 0) / 1000); g.uniform1f(GL.uM, GL.mix * GL.mix * (3 - 2 * GL.mix)); g.uniform1f(GL.uAsp, GL.cv.width / GL.cv.height);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    };
    GL.raf = requestAnimationFrame(fr);
  }
  { const st = document.createElement('style'); st.textContent = `
#fs .fs-kw{position:absolute;left:0;top:0;width:25%;height:25%;transform:scale(4);transform-origin:0 0;overflow:hidden;filter:blur(12px) saturate(1.45) brightness(.72);opacity:0;transition:opacity .8s}
#fs .ly.on .w{transition:transform .35s cubic-bezier(.2,.8,.2,1),filter .35s;transform:translateY(calc(var(--f,0) * -3px))}
#fs .ly.on .w.now{filter:drop-shadow(0 0 10px rgba(255,255,255,.35))}
#fs .ly.on .w.held.now{transform:translateY(-3px) scale(1.07);filter:drop-shadow(0 0 16px rgba(255,255,255,.55))}
#fs .ly .w{transform-origin:center bottom}
#fs .fs-ly-in{transition:transform .7s cubic-bezier(.22,1,.36,1)}
#fs.has-kw .fs-kw{opacity:1}
#fs.fs-paused .kw-s b{animation-play-state:paused !important}
#fs .fs-frame{position:absolute;inset:0;z-index:3;pointer-events:none;background:rgba(9,9,11,.86);-webkit-backdrop-filter:blur(30px) saturate(1.3);backdrop-filter:blur(30px) saturate(1.3);-webkit-mask-size:100% 100%;mask-size:100% 100%}
#fs .fs-sync{top:7px !important;height:32px !important;background:none !important;border:0 !important;border-radius:0 !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important;box-shadow:none !important;z-index:7}
#fs .fs-close,#fs .fs-flash{top:9px !important;width:28px !important;height:28px !important;background:none !important;border-radius:8px !important;z-index:7}
#fs .fs-close{left:14px !important} #fs .fs-flash{left:46px !important}
#fs .fs-close:hover,#fs .fs-flash:hover{background:rgba(255,255,255,.1) !important}
#fs .fs-close svg.i{width:18px !important;height:18px !important} #fs .fs-flash svg{width:15px !important;height:15px !important}
#fs .fs-flash.off::after{width:18px !important}
html:not(#zz1):not(#zz2):not(#zz3) #fs .fs-wctl.pillg{top:7px !important;right:12px !important;height:32px !important;background:none !important;border:0 !important;box-shadow:none !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important;padding:0 !important;z-index:7}
#fs .fs-wctl button{width:32px !important;height:26px !important;color:rgba(255,255,255,.75) !important}
#fs .fs-gl{position:absolute;inset:-6%;width:112%;height:112%;opacity:0;transition:opacity .8s;filter:blur(28px) saturate(1.15)}
#fs.has-gl .fs-gl{opacity:1} #fs.has-gl .fs-kw{opacity:0 !important}
#fs.has-gl .fs-bg{scale:calc(1 + var(--bass,0) * .04)}
#fs:not(.hidden){animation:fsUp .46s cubic-bezier(.22,1,.36,1)}
#fs.closing{animation:fsDown .3s cubic-bezier(.5,0,.75,0) forwards !important;pointer-events:none}
@keyframes fsUp{from{transform:translateY(100%)}to{transform:none}}
@keyframes fsDown{from{transform:none}to{transform:translateY(100%)}} #fs.has-kw .fs-bg > i{display:none}
#fs .kw-s{position:absolute;inset:0;opacity:0;transition:opacity 1s ease-out} #fs .kw-s.on{opacity:1}
#fs .kw-s b{position:absolute;background:center/cover no-repeat;will-change:transform;backface-visibility:hidden}
#fs .kw-s .k1{left:-30%;top:-30%;width:160%;height:160%;animation:kwA 38s linear infinite}
#fs .kw-s .k2{left:-10%;top:-25%;width:90%;height:120%;border-radius:50%;opacity:.85;animation:kwB 27s ease-in-out infinite alternate;mix-blend-mode:screen}
#fs .kw-s .k3{right:-20%;bottom:-30%;width:100%;height:130%;border-radius:45%;opacity:.8;animation:kwC 33s ease-in-out infinite alternate}
#fs .kw-s .k4{left:20%;top:30%;width:70%;height:80%;border-radius:50%;opacity:.6;animation:kwD 21s ease-in-out infinite alternate;mix-blend-mode:overlay}
@keyframes kwA{from{transform:rotate(0deg) scale(1.1)}to{transform:rotate(360deg) scale(1.1)}}
@keyframes kwB{from{transform:translate(0,0) rotate(0deg) scale(1)}to{transform:translate(30%,20%) rotate(-140deg) scale(1.35)}}
@keyframes kwC{from{transform:translate(0,0) rotate(20deg) scale(1.2)}to{transform:translate(-35%,-15%) rotate(200deg) scale(.95)}}
@keyframes kwD{from{transform:translate(-20%,10%) rotate(0deg) scale(1.3) skewX(10deg)}to{transform:translate(25%,-25%) rotate(-220deg) scale(1) skewX(-10deg)}}
#fs.has-kw .fs-kw{scale:calc(1 + var(--bass) * .05)}
@media (prefers-reduced-motion: reduce){#fs .kw-s b{animation:none !important}#fs:not(.hidden),#fs.closing{animation:none !important}}`; document.head.appendChild(st); }

  // poids d'un mot pour estimer son tempo : nombre de syllabes (groupes de voyelles) + une petite pause après la ponctuation
  function syl(w) {
    const n = (String(w).toLowerCase().match(/[aeiouyàâäéèêëîïôöùûüœæ\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/g) || []).length || 1;
    return n + (/[,;:]$/.test(w) ? .8 : /[.!?…]$/.test(w) ? 1.2 : 0);
  }
  // ---------- « Caler » : l'utilisateur tape Espace au début de chaque ligne, une seule fois, et les paroles sont gardées minutées ----------
  const CAL = { on: false, i: 0, t: [], lines: [] };
  function calStart() {
    if (!ly || !ly.lines) return;
    CAL.lines = ly.lines.map((l) => l.text).filter((x) => x && x.trim()); if (!CAL.lines.length) return;
    CAL.on = true; CAL.i = 0; CAL.t = [];
    el.classList.add('fs-cal'); calPaint();
    seek(0); try { if (typeof isPaused === 'function' && isPaused() && typeof togglePlay === 'function') togglePlay(); } catch (e) { /* ignoré */ }
  }
  function calStop(save) {
    const done = CAL.t.length;
    CAL.on = false; el.classList.remove('fs-cal');
    if (save && done) {
      const f = (t) => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;
      // lignes pas encore calées (arrêt avant la fin) : à la suite, au rythme moyen des lignes calées
      const gap = done > 1 ? Math.max(1.5, (CAL.t[done - 1] - CAL.t[0]) / (done - 1)) : 3;
      MYLY[key] = CAL.lines.map((x, j) => f(j < done ? CAL.t[j] : CAL.t[done - 1] + (j - done + 1) * gap) + x).join('\n');
      SRCP[key] = 'mine'; keep('sonora.mylyrics', MYLY); keep('sonora.lysrc', SRCP);
      if (typeof toast === 'function') toast('Paroles calées et gardées pour ce son (source « Mes paroles »)');
    }
    applySource();
  }
  function calTap() {
    if (!CAL.on) return;
    CAL.t[CAL.i] = Math.max(0, time() - .15 + off); CAL.i++;       // petit décalage : on appuie toujours un peu après le début de la ligne
    if (CAL.i >= CAL.lines.length) return calStop(true);
    calPaint();
  }
  function calPaint() {
    const inn = el.querySelector('.fs-ly-in'), box = el.querySelector('.fs-lyrics'); box.classList.remove('plain');
    inn.innerHTML = `<div class="cal-tip"><b>Caler les paroles</b><span>Appuie sur <kbd>Espace</kbd> (ou clique) au tout début de chaque ligne quand elle est chantée.</span><span><kbd>⌫</kbd> revenir d'une ligne · <kbd>Entrée</kbd> terminer · <kbd>Échap</kbd> annuler</span></div>` +
      CAL.lines.map((x, j) => `<p class="ly cal-l${j < CAL.i ? ' cal-done' : j === CAL.i ? ' on cal-next' : ''}" data-cal="${j}">${esc(x)}</p>`).join('');
    const cur = inn.querySelector('.cal-next') || inn.lastElementChild;
    if (cur) inn.style.transform = `translateY(${Math.round(box.clientHeight * .42 - (cur.offsetTop + cur.offsetHeight / 2))}px)`;
  }
  document.addEventListener('keydown', (e) => {
    if (!CAL.on || !open) return;
    if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); calTap(); }
    else if (e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); if (CAL.i > 0) { CAL.i--; CAL.t.length = CAL.i; seek(Math.max(0, (CAL.t[CAL.i - 1] || 0) - 1)); calPaint(); } }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); calStop(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); calStop(false); }
  }, true);
  { const st = document.createElement('style'); st.textContent = `
#fs.fs-cal .fs-ly-in{padding-top:30vh}
#fs .cal-tip{display:flex;flex-direction:column;gap:6px;margin:0 0 26px;padding:14px 16px;border-radius:14px;background:rgba(0,0,0,.35);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);font:500 14px/1.4 var(--font,inherit);color:rgba(255,255,255,.8)}
#fs .cal-tip b{font-size:16px;color:#fff}
#fs .cal-tip kbd{display:inline-block;padding:1px 7px;border-radius:6px;background:rgba(255,255,255,.14);font:600 12px inherit;color:#fff}
#fs .cal-l{opacity:.35;filter:blur(1px);cursor:pointer;transform:scale(.94)}
#fs .cal-l.cal-done{opacity:.55;filter:none}
#fs .cal-l.cal-next{opacity:1;filter:none;transform:scale(1);color:var(--accent) !important}
#fs .ly-est-cta{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;padding:8px 14px;border-radius:10px;border:0;background:rgba(0,0,0,.35);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font:600 13px inherit;cursor:pointer}
#fs .ly-est-cta:hover{background:rgba(0,0,0,.5)}`; document.head.appendChild(st); }

  function renderLyrics(msg) {
    prevAct = null;
    const box = el.querySelector('.fs-lyrics'), inn = el.querySelector('.fs-ly-in');
    el.querySelector('.fs-msg').textContent = msg || '';
    box.classList.toggle('plain', !!(ly && !ly.synced));
    if (!ly) { inn.innerHTML = ''; inn.style.transform = ''; return; }
    inn.innerHTML = (ly.est ? '<button class="ly-est-cta" type="button">Minutage estimé · Caler les paroles sur le son</button>' : '') + ly.lines.map((l, i) => l.text
      ? `<p class="ly${l.words ? ' wt' : ''}" data-i="${i}">${(l.words ? l.words.map((x) => x.text) : l.text.split(/\s+/)).map((w, j) => `<span class="w${l.words && l.words[j].e - l.words[j].t > 1 ? ' held' : ''}" data-n="${syl(w)}" data-w="${esc(w)}">${esc(w)}</span>`).join(' ')}</p>`
      : '<p class="ly gap"></p>').join('');
  }

  let prevAct = null;
  function activate(i) {
    const lines = el.querySelectorAll('.ly');
    // on ne touche qu'aux lignes proches de l'ancienne et de la nouvelle ligne (les autres ont déjà le même aspect lointain) : bien moins de travail à chaque changement de ligne
    const lo = prevAct === null ? 0 : Math.max(0, Math.min(prevAct, i) - 6), hi = prevAct === null ? lines.length - 1 : Math.min(lines.length - 1, Math.max(prevAct, i) + 6);
    prevAct = i;
    for (let n = lo; n <= hi; n++) {
      const p = lines[n], d = Math.abs(n - i), isOn = n === i, past = n < i;
      if (p.classList.contains('on') !== isOn) p.classList.toggle('on', isOn);
      if (p.classList.contains('past') !== past) p.classList.toggle('past', past);
      p.style.setProperty('--o', isOn ? 1 : Math.max(.16, .55 - d * .08));
      p.style.setProperty('--bl', isOn ? '0px' : Math.min(4, d * .9).toFixed(1) + 'px');
      if (!isOn) p.querySelectorAll('.w').forEach((w) => { if (w.dataset.f !== undefined) { w.style.removeProperty('--f'); delete w.dataset.f; w.classList.remove('now'); } });
    }
    const box = el.querySelector('.fs-lyrics'), inn = el.querySelector('.fs-ly-in');
    const cur = lines[Math.max(0, i)];
    if (cur) inn.style.transform = `translateY(${Math.round(box.clientHeight * .42 - (cur.offsetTop + cur.offsetHeight / 2))}px)`;
    lit = -1;
  }

  const MOB = document.documentElement.classList.contains('mobile'); let lastT = 0;
  function tick() {
    if (!open) return;
    raf = requestAnimationFrame(tick);
    if (MOB) { const nw = performance.now(); if (nw - lastT < 30) return; lastT = nw; }   // téléphone : ~30 images/s suffisent pour les paroles et allègent le processeur
    const t = S.queue[S.qi];
    if (t && norm((t.artist || '') + '|' + (t.title || '')) !== key) loadTrack(t);
    const c = time(), d = dur();
    if (!drag) {
      const rg = el.querySelector('.fs-range'); rg.value = d ? Math.min(1000, c / d * 1000) : 0; if (typeof fill === 'function') fill(rg);
      const cu = el.querySelector('.fs-cur'), ct = fmt(c); if (cu.textContent !== ct) cu.textContent = ct;
    }
    { const du = el.querySelector('.fs-dur'), dt = fmt(d); if (du.textContent !== dt) du.textContent = dt; }
    const pb = g('btn-play'), fp = el.querySelector('.fs-play');
    if (pb && fp.innerHTML !== pb.innerHTML) fp.innerHTML = pb.innerHTML;
    ['btn-shuffle', 'btn-repeat'].forEach((id) => { const s = g(id), b = el.querySelector(`[data-c="${id}"]`); if (s && b) b.classList.toggle('on', s.classList.contains('on')); });
    if (curRes && !pickedDur && d > 0) {                    // la durée vient d'être connue : on choisit la version qui colle le mieux
      pickedDur = true; paintRate(); const c = choose(curRes, d);
      if (!SRCP[key] && !PICK[key] && !localLy && c && c.lines && (!ly || c.id !== ly.id)) { ly = c; renderLyrics(''); setMode(mode); }
    }
    if (mode === 'lyrics' && ly && !ly.synced && d > 0 && ly.lines && ly.lines.some((l) => l.text)) {
      // paroles sans minutage : on estime l'heure de chaque ligne (syllabes, de ~4 % à ~94 % du titre) pour les afficher comme
      // des paroles minutées (ligne en cours mise en avant, mot par mot). Les boutons −/+ et la cadence permettent d'ajuster.
      const L = ly.lines, w = L.map((l) => l.text ? l.text.split(/\s+/).reduce((a, x) => a + syl(x), 0) + 1.2 : 2.5);
      const tot = w.reduce((a, x) => a + x, 0) || 1, t0 = d * .04, span = d * .9; let acc = 0;
      ly.lines = L.map((l, i) => { const o = { t: t0 + acc / tot * span, text: l.text }; acc += w[i]; return o; }).filter((l, i, a) => l.text || (a[i - 1] && a[i - 1].text));
      ly.synced = true; ly.est = true; idx = -2; lit = -1; renderLyrics(''); setMode(mode); paintBar();
      return;
    }
    if (mode === 'lyrics' && ly && !ly.synced) {            // (durée inconnue) défilement automatique approximatif selon l'avancement du titre
      const box = el.querySelector('.fs-lyrics');
      if (d > 0 && Date.now() - userScroll > 4000) {
        const max = box.scrollHeight - box.clientHeight, p = Math.min(1, Math.max(0, (c - d * .04) / (d * .88)));
        const target = p * max; box.scrollTop += (target - box.scrollTop) * .06;
      }
      return;
    }
    if (CAL.on) return;
    if (mode !== 'lyrics' || !ly || !ly.synced) return;
    const tt = c * rate() + off, L = ly.lines;
    let lo = 0, hi = L.length - 1, i = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].t <= tt) { i = m; lo = m + 1; } else hi = m - 1; }
    if (i !== idx) { idx = i; lineWords = null; activate(i); }
    if (i >= 0) {
      let n = i + 1; while (n < L.length && L[n].t === L[i].t) n++;
      const end = n < L.length ? Math.min(L[n].t, L[i].t + 8) : L[i].t + 5;
      const ws = lineWords || (lineWords = [...el.querySelectorAll('.ly.on .w')]);
      const WT = L[i].words;
      if (WT && ws.length === WT.length) {                     // minutage mot par mot : chaque mot s'allume pile à son heure
        ws.forEach((w, j) => {
          const f = Math.min(1, Math.max(0, (tt - WT[j].t) / Math.max(.08, WT[j].e - WT[j].t)));
          const fs = f.toFixed(2); if (w.dataset.f !== fs) { w.dataset.f = fs; w.style.setProperty('--f', fs); w.classList.toggle('now', f > 0 && f < 1); }
        });
      } else if (ws.length) {
        // pas de minutage par mot : on estime le temps chanté (≈ 0,3 s par syllabe) sans dépasser 92 % de l'intervalle avant la ligne suivante
        let sy = 0; for (const w of ws) sy += +w.dataset.n || 1;
        const gap = end - L[i].t, sung = Math.max(gap * .5, Math.min(gap * .92, sy * .3 + .5));
        const p = Math.min(1, Math.max(0, (tt - L[i].t) / Math.max(.5, sung)));
        let tot = 0; for (const w of ws) tot += +w.dataset.n || 3;
        let acc = 0;
        for (const w of ws) {
          const wl = (+w.dataset.n || 3) / tot, f = Math.min(1, Math.max(0, (p - acc) / wl)); acc += wl;
          const fs = f.toFixed(2); if (w.dataset.f !== fs) { w.dataset.f = fs; w.style.setProperty('--f', fs); w.classList.toggle('now', f > 0 && f < 1); }
        }
      }
    }
  }

  function openFS(m) {
    const t = S.queue[S.qi];
    if (!t) { if (typeof toast === 'function') toast('Lance d’abord un titre'); return; }
    build();
    ['btn-shuffle', 'btn-prev', 'btn-play', 'btn-next', 'btn-repeat'].forEach((id) => { const s = g(id), b = el.querySelector(`[data-c="${id}"]`); if (s && b) b.innerHTML = s.innerHTML; });
    const lb = g('btn-lyrics'); if (lb) el.querySelector('.fs-ly-btn').innerHTML = lb.innerHTML || I.edit;
    const v = g('volume'); if (v) { const vr = el.querySelector('.fs-vrange'); vr.value = v.value; if (typeof fill === 'function') fill(vr); }
    el.classList.remove('hidden'); open = true;
    key = ''; mode = m; el.classList.toggle('cover', m === 'cover');
    loadTrack(t); setMode(m);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    el.classList.remove('closing'); clearTimeout(GL.ct);
    if (GL.ok) glLoop();
  }
  function close() {
    if (!el || el.classList.contains('hidden')) return;
    open = false; cancelAnimationFrame(raf); cancelAnimationFrame(GL.raf);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('hidden'); return; }
    el.classList.add('closing');                                    // la vue glisse vers le bas, comme Liner
    clearTimeout(GL.ct); GL.ct = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('closing'); }, 300);
  }

  // clic sur la pochette / le titre (barre du bas) = pochette en grand ; clic sur le crayon = paroles
  document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-lyrics')) { e.stopImmediatePropagation(); e.preventDefault(); if (open) setMode(mode === 'lyrics' ? 'cover' : 'lyrics'); else openFS('lyrics'); return; }
    if (e.target.closest('#np-artist[data-aopen]')) return;   // clic sur l'artiste : sa page (géré ailleurs), pas le plein écran
    if (e.target.closest('#np-art') || e.target.closest('.np-text')) { if (!open) openFS('cover'); }
  }, true);

  document.addEventListener('sonora:cover', (e) => { if (!open || !el) return; const t = S.queue[S.qi]; if (t && e.detail && e.detail.track && norm(e.detail.track.title) === norm(t.title)) { const u = hiRes(e.detail.url); el.querySelector('.fs-cover').style.backgroundImage = `url('${u}')`; el.querySelector('.fs-cover').innerHTML = ''; el.querySelector('.fs-cover').dataset.real = '1'; } });
  // ligne de paroles en cours, pour l'overlay (mini lecteur) : marche même quand le plein écran est fermé
  const BG = { key: '', ly: null };
  function bgLyrics() {
    const t = S.queue && S.queue[S.qi]; if (!t) return null;
    const k = norm((t.artist || '') + '|' + (t.title || ''));
    if (open && k === key) return ly;
    if (BG.key !== k) {
      BG.key = k; BG.ly = null;
      if (MYLY[k]) BG.ly = fromText(MYLY[k]);
      else {
        const fin = (r) => { if (BG.key !== k) return; cache.set(k, r || null); const c = choose(r, dur()); BG.ly = c && c.lines ? c : null; };
        if (cache.has(k)) fin(cache.get(k)); else fetchLyrics(t).then(fin, () => { if (BG.key === k) BG.key = ''; });
      }
    }
    return BG.ly;
  }
  // ligne en cours avec l'heure de chaque mot (vrai minutage s'il existe, sinon réparti selon les syllabes) : l'overlay la fait défiler mot par mot
  function curInfo() {
    try {
      const L0 = bgLyrics(); if (!L0 || !L0.synced || !L0.lines) return null;
      const t = S.queue[S.qi], same = open && norm((t.artist || '') + '|' + (t.title || '')) === key;
      const r = same ? rate() : 1, tt = time() * r + (same ? off : 0), L = L0.lines;
      let lo = 0, hi = L.length - 1, i = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].t <= tt) { i = m; lo = m + 1; } else hi = m - 1; }
      if (i < 0) return null;
      const text = String(L[i].text || '').trim(); if (!text) return null;
      let n = i + 1; while (n < L.length && L[n].t === L[i].t) n++;
      const t0 = L[i].t, t1 = n < L.length ? Math.min(L[n].t, t0 + 10) : t0 + 5;
      let words;
      if (L[i].words && L[i].words.length) words = L[i].words.map((w) => ({ w: w.text, s: w.t }));
      else {
        const ws = text.split(/\s+/), wt = ws.map((w) => syl(w)), tot = wt.reduce((a, x) => a + x, 0) || 1, span = (t1 - t0) * 0.88; let acc = 0;
        words = ws.map((w, j) => { const o = { w, s: t0 + acc / tot * span }; acc += wt[j]; return o; });
      }
      return { id: i + '|' + t0, text, t0, t1, words, now: tt, rate: r };
    } catch (e) { return null; }
  }
  function curLine() { const o = curInfo(); return o ? o.text : ''; }
  window.sonoraFS = { open: openFS, close, parseLRC, clean, line: curLine, lineInfo: curInfo };
})();
