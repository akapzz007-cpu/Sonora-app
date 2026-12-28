// Sonora — accueil « Ma Wave » : bandeau animé, lecture mélangée de tes mixes, pochettes de mixes en trame.
// Tout est dessiné dans l'appli (canvas) à partir des pochettes des titres : aucune image ni marque tierce.
(() => {
  'use strict';
  const CSS = `
.wv { position: relative; display: flex; align-items: flex-end; min-height: 300px; margin: 0 0 22px; padding: 10px 0 6px; isolation: isolate; }
.wv-l { position: relative; z-index: 1; padding-bottom: 4px; }
.wv-t { line-height: .84; margin: 0 0 24px; display: flex; flex-direction: column; font-family: var(--disp, var(--font)); }
.wv-t span { font-size: 70px; font-weight: 800; letter-spacing: -2px; color: var(--text); }
.wv-t b { font-size: 132px; font-weight: 900; letter-spacing: -5px; margin-top: -2px; color: color-mix(in srgb, var(--accent) 42%, #fff); }
.wv-b { display: flex; gap: 10px; align-items: center; }
.wv-play { display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 32px 0 24px; border-radius: 14px; font-weight: 700; font-size: 15px;
  background: color-mix(in srgb, var(--accent) 42%, #fff); color: #0e130d; transition: transform .12s, filter .12s; }
.wv-play:hover { filter: brightness(1.05); } .wv-play:active { transform: scale(.97); }
.wv-play:focus-visible, .wv-cfg:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }
.wv-play svg { width: 17px; height: 17px; fill: currentColor; stroke: none; }
.wv-cfg { width: 48px; height: 48px; border-radius: 14px; background: color-mix(in srgb, var(--text) 9%, transparent); display: grid; place-items: center; color: var(--text); }
.wv-cfg:hover, .wv-cfg.on { background: color-mix(in srgb, var(--text) 16%, transparent); }
.wv-cfg svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.wv-opts { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; } .wv-opts.hidden { display: none; }
.wv-opts button { padding: 8px 15px; border-radius: 999px; font-size: 13px; font-weight: 600; background: color-mix(in srgb, var(--text) 8%, transparent); color: var(--muted); }
.wv-opts button.on { background: var(--text); color: var(--bg); }
.wv-bg { position: fixed; inset: 0; width: 100vw; height: 100vh; display: block; pointer-events: none; z-index: 0; }

/* ---- pochettes de mixes ---- */
.hm-dm.ht { width: 200px; } .hm-dm.ht .hm-dmc { width: 200px; height: 200px; }
.hm-dmc.ht { background: #111; border-radius: 10px; }
.hm-dmc.ht .hm-dots { position: absolute; inset: 0; background: center / cover no-repeat; }
.hm-dmc.ht .hm-lg { position: absolute; left: 13px; top: 12px; width: 21px; color: #fff; z-index: 2; opacity: .95; } .hm-dmc.ht .hm-lg svg { width: 100%; height: auto; display: block; }
.hm-dmc.ht .hm-mixn { position: absolute; left: 13px; right: 13px; bottom: 9px; z-index: 2; display: flex; justify-content: space-between; align-items: flex-end;
  font-family: var(--mixf, "Archivo"), system-ui, sans-serif; font-weight: 900; font-stretch: 125%; font-size: 38px; line-height: .8; letter-spacing: -1px; color: #fff; }
.hm-dmc.ht .hm-mixn b { font-weight: 900; }
.hm-dm.ht .hm-ct { margin-top: 11px !important; font-size: 15px; font-weight: 700; }
.hm-dm.ht .hm-cs { font-size: 13px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ---- Vague : titres de section bicolores, liste de titres sur 3 colonnes ---- */
html:not(.mobile) .hm-h { margin: 38px 0 16px; } html:not(.mobile) .hm-h .hm-i { display: none; }
html:not(.mobile) .hm-h h2 { font-size: 38px; font-weight: 700; letter-spacing: -1.2px; }
html:not(.mobile) .hm-h h2 .hl { color: color-mix(in srgb, var(--accent) 42%, #fff); }
html:not(.mobile) .hm-tracks { background: transparent !important; padding: 0 !important; gap: 4px 24px; }
html:not(.mobile) .hm-trow { padding: 8px 6px; border-radius: 10px; } html:not(.mobile) .hm-trow:hover { background: var(--hover); }
html:not(.mobile) .hm-trow .hm-img { width: 56px; height: 56px; border-radius: 8px; }
html:not(.mobile) .hm-trow .hm-t { font-size: 15px; } html:not(.mobile) .hm-trow .hm-s { font-size: 13.5px; }
@media (min-width: 1250px) { html:not(.mobile) .hm-tracks { grid-template-columns: repeat(3, 1fr) !important; } }
html:not(.mobile) .hm-dmc.ht { border-radius: 12px; }

@media (max-width: 760px) {
  .wv { min-height: 220px; }
  .wv-t span { font-size: 42px; } .wv-t b { font-size: 78px; letter-spacing: -3px; }
  .wv-play { height: 44px; padding: 0 24px 0 18px; } .wv-cfg { width: 44px; height: 44px; }
  .hm-dm.ht, .hm-dm.ht .hm-dmc { width: 158px; } .hm-dm.ht .hm-dmc { height: 158px; } .hm-dmc.ht .hm-mixn { font-size: 31px; }
  html:not(.mobile) .hm-h h2 { font-size: 28px; }
}
@media (max-height: 900px) and (min-width: 761px) { .wv { min-height: 250px; } .wv-t span { font-size: 56px; } .wv-t b { font-size: 108px; letter-spacing: -4px; } .wv-t { margin-bottom: 20px; } }
`;
  const st = document.createElement('style'); st.id = 'wave-css'; st.textContent = CSS; document.head.appendChild(st);

  const W = { cfg: false };
  const root = document.documentElement;
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); const n = m ? parseInt(m[1], 16) : 0xb5476f; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const blend = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (a, al) => al === undefined ? `rgb(${a[0]},${a[1]},${a[2]})` : `rgba(${a[0]},${a[1]},${a[2]},${al})`;
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cssVar = (n, d) => (getComputedStyle(root).getPropertyValue(n) || '').trim() || d;
  const PI2 = 6.2832;

  // ================= pochettes en trame =================
  const N = 62, SZ = 432;                                         // 62 × 62 cellules, rendu net jusqu'à ~290 px
  // teintes sourdes, une par numéro de mix
  const WAVE_T = ['#1d6e8e', '#8f8d1c', '#5d63b2', '#7d7d7d', '#2b379a', '#86643f', '#3d7d5c', '#8a3d5e'];
  const sample = (src) => new Promise((res, rej) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const c = cvs(N, N), x = c.getContext('2d', { willReadFrequently: true }), s = Math.min(im.width, im.height); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, N, N); res(x.getImageData(0, 0, N, N).data); } catch (e) { rej(e); } };
    im.onerror = () => rej(new Error('image')); setTimeout(() => rej(new Error('délai')), 8000); im.src = src;
  });
  // sans image lisible : un motif doux tiré de l'identifiant du mix
  const procedural = (id) => {
    const r = rnd(hash(id)), bl = Array.from({ length: 4 }, () => ({ x: 0.2 + 0.6 * r(), y: 0.2 + 0.6 * r(), s: 0.16 + 0.22 * r(), a: 0.55 + 0.45 * r() })), out = new Uint8ClampedArray(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let s = 0; for (const b of bl) s += b.a * Math.exp(-(((i / N - b.x) ** 2 + (j / N - b.y) ** 2) / (b.s * b.s)) * 1.6);
      const v = Math.min(255, Math.round(s * 230)), o = (j * N + i) * 4; out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
    }
    return out;
  };
  // luminosité normalisée (niveaux automatiques) : les visages et les formes ressortent même sur une pochette terne
  function levels(px) {
    const L = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) L[k] = (0.2126 * px[k * 4] + 0.7152 * px[k * 4 + 1] + 0.0722 * px[k * 4 + 2]) / 255;
    const s = Array.from(L).sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.04)], hi = Math.max(lo + 0.4, s[Math.floor(s.length * 0.98)]);   // contraste limité : une pochette presque unie ne devient pas un motif bruité
    for (let k = 0; k < L.length; k++) L[k] = Math.max(0, Math.min(1, (L[k] - lo) / (hi - lo)));
    return L;
  }
  // Technique d'impression tramée reprise du skill Taste (photo-halftone, licence MIT, Leonxlnx) :
  // une courbe d'encrage (les tons très faibles ne déposent aucun point, les plus forts sont pleins),
  // un rayon de point proportionnel à la surface encrée, et des points renforcés le long des contours
  // de l'image (filtre de Sobel) pour qu'un sujet clair sur un fond clair garde sa silhouette.
  const share = (c) => Math.pow(Math.max(0, Math.min(1, (c - 0.1) / 0.87)), 1.12);
  function edges(L) {
    const E = new Float32Array(N * N), at = (i, j) => L[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const gx = at(i + 1, j - 1) + 2 * at(i + 1, j) + at(i + 1, j + 1) - at(i - 1, j - 1) - 2 * at(i - 1, j) - at(i - 1, j + 1);
      const gy = at(i - 1, j + 1) + 2 * at(i, j + 1) + at(i + 1, j + 1) - at(i - 1, j - 1) - 2 * at(i, j - 1) - at(i + 1, j - 1);
      E[j * N + i] = Math.min(1, Math.hypot(gx, gy) / 4);
    }
    return E;
  }
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // part d'encre d'une cellule (tone : 0 sombre → 1 clair), contour compris
  const inkAt = (L, E, k, dark) => Math.max(share(dark ? 1 - L[k] : L[k]), 0.4 * smooth(0.1, 0.45, E[k]));
  // rayon d'un point qui encre la part c d'une cellule de côté st (au-delà de 50 %, les points se rejoignent)
  const rad = (c, st) => c <= 0.5 ? st * Math.sqrt(c / Math.PI) : st * (0.399 + (c - 0.5) * 0.62);
  const RECIPE = {
    // bichromie — fond sombre de la teinte, points de la couleur de l'image tirée vers la teinte
    tint(x, L, px, o) {
      const st = SZ / N, t = o.tint;
      x.fillStyle = rgb(blend(t, [0, 0, 0], 0.7)); x.fillRect(0, 0, SZ, SZ);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, l = L[k], r = rad(inkAt(L, o.E, k), st); if (r < 0.5) continue;
        x.fillStyle = rgb(blend(blend([px[k * 4], px[k * 4 + 1], px[k * 4 + 2]], t, 0.55), [255, 255, 255], 0.12 + 0.38 * l));
        x.beginPath(); x.arc((i + 0.5) * st, (j + 0.5) * st, r, 0, PI2); x.fill();
      }
    }
  };
  function draw(px, o) { const c = cvs(SZ, SZ), x = c.getContext('2d'); const L = levels(px); o.E = edges(L); RECIPE.tint(x, L, px, o); return c.toDataURL('image/png'); }

  const cache = new Map(), pend = new Set();
  const apply = (id, key, url) => document.querySelectorAll('.hm-dmc[data-ht]').forEach((e) => { if (e.dataset.ht === String(id) && e.dataset.hk === key) { const d = e.querySelector('.hm-dots'); if (d) d.style.backgroundImage = `url('${url}')`; } });
  // renvoie { key, url } : url vide tant que l'image n'est pas calculée (elle s'ajoute ensuite toute seule)
  function dots(id, src, color, n) {
    const tint = hex(WAVE_T[((n || 1) - 1) % WAVE_T.length]);
    const key = [id, src || '', tint.join()].join('|');
    if (cache.has(key)) return { key, url: cache.get(key) };
    if (!pend.has(key)) {
      pend.add(key);
      (async () => {
        let px; try { px = src ? await sample(src) : procedural(id); } catch (e) { px = procedural(id); }
        const u = draw(px, { tint, id }); cache.set(key, u); pend.delete(key); apply(id, key, u);
      })();
    }
    return { key, url: '' };
  }

  // ================= bandeau =================
  const ICO_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const ICO_CFG = '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
  const MODES = [['mix', 'Un peu de tout'], ['known', 'Ce que j’aime'], ['new', 'Découverte']];
  const hero = () => {
    const m = (S.settings && S.settings.waveMode) || 'mix';
    return `<section class="wv"><div class="wv-l"><h1 class="wv-t"><span>Mon</span><b>Flow</b></h1>` +
      `<div class="wv-b"><button class="wv-play" data-hm="wave">${ICO_PLAY}Lecture</button><button class="wv-cfg${W.cfg ? ' on' : ''}" data-hm="wavecfg" title="Régler ton Flow" aria-expanded="${W.cfg}">${ICO_CFG}</button></div>` +
      `<div class="wv-opts${W.cfg ? '' : ' hidden'}">${MODES.map(([k, n]) => `<button class="${m === k ? 'on' : ''}" data-hm="wavemode" data-m="${k}">${n}</button>`).join('')}</div></div>` +
      `</section>`;
  };
  // ================= fond animé de l'appli (thème violet) =================
  // des dégradés qui dérivent lentement (couleurs tirées de la pochette en cours) et deux rubans de points
  // en trame qui ondulent et se replient sur tout le fond, comme une bande de tissu imprimée.
  const BG = { c: null, raf: 0 };
  const colorOf = (host, v) => { const p = document.createElement('i'); p.style.cssText = 'position:absolute;width:0;height:0;color:' + v; host.appendChild(p); const s = getComputedStyle(p).color, m = s.match(/[\d.]+/g) || [128, 128, 128], k = s.startsWith('color(') ? 255 : 1; p.remove(); return m.slice(0, 3).map((n) => Math.round(Number(n) * k)); };
  // couleur vive dérivée d'une couleur (teinte décalée de dh degrés) : une pochette grise donne quand même un fond coloré
  const vivid = (c, dh, fb) => {
    let [r, g, b] = c.map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = fb;
    if (d > 0.06) { hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh = (hh * 60 + 360) % 360; }
    hh = (hh + dh + 360) % 360; const S = 0.72, Lg = 0.5, C = (1 - Math.abs(2 * Lg - 1)) * S, X = C * (1 - Math.abs((hh / 60) % 2 - 1)), m = Lg - C / 2;
    [r, g, b] = hh < 60 ? [C, X, 0] : hh < 120 ? [X, C, 0] : hh < 180 ? [0, C, X] : hh < 240 ? [0, X, C] : hh < 300 ? [X, 0, C] : [C, 0, X];
    return [r, g, b].map((v) => Math.round((v + m) * 255));
  };
  const RIB = [   // y du centre (fraction), pente, amplitude, fréquence, vitesse, largeur, torsion
    { y: 0.35, k: -0.7, A: 0.15, f: 0.9, s: 0.00016, w: 0.16, tw: 1.1, ph: 0 },
    { y: 0.65, k: 0.5, A: 0.12, f: 1.2, s: -0.00012, w: 0.1, tw: 1.6, ph: 2.1 },
    { y: 0.5, k: 0.25, A: 0.18, f: 0.6, s: 0.0001, w: 0.08, tw: 0.8, ph: 4.2 }
  ];
  function bgStart() {
    if (BG.c || window.sonoraFlowOn) return;   // remplacé par le fond « Mon Flow » (flow.js)
    const main = document.body;
    const c = BG.c = document.createElement('canvas'); c.className = 'wv-bg'; c.setAttribute('aria-hidden', 'true');
    document.body.prepend(c);                                        // derrière toute la fenêtre, pas seulement dans le cadre central
    const x = c.getContext('2d'); let w = 0, h = 0, dpr = 1, last = 0, key = '', pal = null, light = false;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, sp = 1;   // volontairement en mouvement même si Windows a « effets d'animation » désactivés
    const fit = () => { w = window.innerWidth; h = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.25); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); };
    const colors = () => {
      light = root.dataset.theme === 'clair';
      const g = [128, 128, 128]; pal = { a: vivid(g, 0, 268), b: vivid(g, 0, 214), d: vivid(g, 0, 318), hl: colorOf(main, 'var(--hl)') };   // thème violet fixe : il ne suit pas la pochette
      const P = window.sonoraBgPal && window.sonoraBgPal();   // couleurs choisies dans Paramètres › Apparence
      if (P) { pal.a = P.a; pal.b = P.b; pal.d = P.d; pal.dot = P.dot; }
    };
    const blob = (cx, cy, r, col, al) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, rgb(col, al)); g.addColorStop(0.55, rgb(col, al * 0.35)); g.addColorStop(1, rgb(col, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
    const frame = (t) => {
      const k = root.dataset.theme + '|' + (S.view === 'home') + '|' + (window.sonoraBgPal ? window.sonoraBgPal().v : 0); if (k !== key) { key = k; colors(); }
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      // rubans de points
      const st = 13, cols = Math.ceil(w / st) + 1, rows = Math.ceil(h / st) + 1;
      x.beginPath();
      for (const R of RIB) {
        for (let i = 0; i < cols; i++) {
          const px = i * st, u = px / w;
          const yy = R.y + 0.32 * Math.sin(t * 0.00013 * sp + R.ph * 1.7), kk = R.k * Math.cos(t * 0.00009 * sp + R.ph);   // le ruban se promène sur tout l'écran
          const cy = h * (yy + kk * (u - 0.5) + R.A * Math.sin(PI2 * R.f * u + R.ph + t * R.s * 9 * sp) + 0.035 * Math.sin(t * 0.0006 * sp + R.ph + u * 3));
          const th = PI2 * 0.5 * R.tw * u + R.ph + t * R.s * 10 * sp;            // torsion : le ruban se replie et s'affine
          const fold = 0.22 + 0.78 * Math.abs(Math.cos(th)), hw = h * R.w * fold;
          const j0 = Math.max(0, Math.floor((cy - hw) / st)), j1 = Math.min(rows, Math.ceil((cy + hw) / st));
          for (let j = j0; j <= j1; j++) {
            const py = j * st, v = (py - cy) / hw; if (v <= -1 || v >= 1) continue;
            const body = Math.pow(1 - v * v, 0.7), shade = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(th + v * 1.4));
            const pulse = 0.72 + 0.28 * Math.sin(u * 16 - t * 0.0022 * sp + v * 2.2 + R.ph);   // une onde parcourt le ruban : les points grossissent puis rapetissent
            const r = st * 0.5 * Math.pow(body * shade, 0.85) * (0.5 + 0.5 * fold) * pulse; if (r < 0.45) continue;
            x.moveTo(px + r, py); x.arc(px, py, r, 0, PI2);
          }
        }
      }
      const home = S.view === 'home'; x.fillStyle = light ? `rgba(20,20,30,${home ? 0.35 : 0.2})` : rgb(pal.dot || blend(pal.hl, [255, 255, 255], 0.55), home ? 0.42 : 0.34); x.fill();
      // dégradés : trois nappes de couleur qui tournent lentement l'une autour de l'autre
      x.globalCompositeOperation = 'destination-over'; const m = Math.max(w, h), al = light ? 0.45 : 0.85;
      blob(w * (0.78 + 0.12 * Math.sin(t * 0.00011)), h * (0.18 + 0.14 * Math.cos(t * 0.00013)), m * 0.62, pal.a, al);
      blob(w * (0.18 + 0.14 * Math.cos(t * 0.00009)), h * (0.75 + 0.15 * Math.sin(t * 0.00012)), m * 0.55, pal.b, al * 0.8);
      blob(w * (0.5 + 0.25 * Math.sin(t * 0.00007 + 1)), h * (0.45 + 0.2 * Math.sin(t * 0.0001 + 2)), m * 0.42, pal.d, al * 0.7);
      x.globalCompositeOperation = 'source-over';
    };
    fit(); frame(4000);
    window.addEventListener('resize', () => { fit(); frame(last || 4000); });
    const loop = (t) => {
      requestAnimationFrame(loop);
      if (document.hidden || t - last < 28) return; last = t; frame(t);
    };
    requestAnimationFrame(loop);
  }
  const after = () => { try { bgStart(); } catch (e) { /* ignoré */ } try { if (window.sonoraMotionIntro) window.sonoraMotionIntro(document.querySelector('.wv')); } catch (e) { /* ignoré */ } };

  // ================= actions =================
  function play() {
    const hm = window.sonoraHome; if (!hm) return;
    const mode = (S.settings && S.settings.waveMode) || 'mix', lists = [];
    hm.DAILY().forEach(({ m }) => {
      const l = hm.H.mixes[m.id]; if (!l || !l.length) return;
      if (mode === 'known' && m.disc) return;
      if (mode === 'new' && m.pers && !m.disc) return;
      lists.push(l);
    });
    if (!lists.length && hm.H.tracks && hm.H.tracks.length) lists.push(hm.H.tracks);
    if (!lists.length) { if (typeof toast === 'function') toast('Ton Flow se prépare, réessaie dans quelques secondes'); return; }
    const seen = new Set(), all = [];
    lists.flat().forEach((t) => { const k = t.id || t.title + '|' + t.artist; if (!seen.has(k)) { seen.add(k); all.push(t); } });
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    playFrom(all.slice(0, 60), 0, 'Mon Flow');
  }
  function click(k, b) {
    if (k === 'wave') { play(); return true; }
    if (k === 'wavecfg') { W.cfg = !W.cfg; b.classList.toggle('on', W.cfg); b.setAttribute('aria-expanded', W.cfg); const o = document.querySelector('.wv-opts'); if (o) o.classList.toggle('hidden', !W.cfg); return true; }
    if (k === 'wavemode') { S.settings.waveMode = b.dataset.m; try { persist(); } catch (e) { /* ignoré */ } document.querySelectorAll('.wv-opts button').forEach((e) => e.classList.toggle('on', e === b)); return true; }
    return false;
  }
  const prevAR = window.sonoraAfterRender;
  window.sonoraAfterRender = () => { if (prevAR) prevAR(); try { bgStart(); } catch (e) { /* ignoré */ } };
  document.addEventListener('DOMContentLoaded', () => { try { bgStart(); } catch (e) { /* ignoré */ } });
  window.sonoraWave = { hero, after, dots, click };
})();
