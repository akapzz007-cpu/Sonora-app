// Sonora — actions partout : + (ajouter à une playlist), cœur et ⋯ sur les pages mix / album / artiste,
// sur les titres « En écoute en ce moment » et dans le lecteur plein écran.
// Aussi : titre des pochettes de mix toujours affiché en entier, flèches précédent / suivant du haut retirées.
(() => {
  'use strict';
  if (typeof S === 'undefined' || typeof showMenu !== 'function') return;
  const $1 = (s, r) => (r || document).querySelector(s);
  const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
  const say = (m) => { try { toast(m); } catch (e) { /* ignoré */ } };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const css = document.createElement('style');
  css.textContent = `
/* flèches précédent / suivant de la barre du haut : retirées */
.pillg:has(> #nav-back) { display: none !important; }
/* titre des pochettes de mix : jamais coupé, la taille s'adapte (voir fit()) */
.gxc .gx-t b { display: block !important; -webkit-line-clamp: unset !important; overflow: visible !important; overflow-wrap: normal !important; word-break: normal !important; hyphens: manual !important; }
/* boutons + / cœur / ⋯ */
.sx-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sx-acts.lv { margin: -8px 0 18px; }
.ph-actions .sx-b:first-of-type { margin-left: 6px; }
.sx-b { width: 44px; height: 44px; border-radius: 50%; display: inline-grid; place-items: center; color: var(--muted); background: transparent; flex: none; transition: color .12s, background .12s, transform .12s; }
.sx-b:hover { color: var(--text); background: var(--hover); } .sx-b:active { transform: scale(.93); }
.sx-b:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.sx-b svg { width: 26px; height: 26px; }
.sx-b.sx-add svg { fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; }
.sx-b.on { color: var(--accent); }
.hm-trow .sx-hl { width: 34px; height: 34px; } .hm-trow .sx-hl svg { width: 19px; height: 19px; }
.hm-trow .sx-hl { opacity: 0; } .hm-trow:hover .sx-hl, .hm-trow .sx-hl.on, .hm-trow .sx-hl:focus-visible { opacity: 1; }
@media (hover: none) { .hm-trow .sx-hl { opacity: 1; } }
/* plein écran */
/* plein écran : + ♥ ⋯ à droite du titre, comme Spotify ; la ligne des commandes reste symétrique */
#fs .fs-meta.sx-meta { display: flex; align-items: center; gap: 6px; text-align: left; }
#fs .fs-meta.sx-meta .sx-mt { flex: 1; min-width: 0; } #fs .fs-meta.sx-meta .fs-artist { justify-content: flex-start; }
#fs .sx-ma { display: flex; align-items: center; gap: 2px; flex: none; }
#fs .sx-ma .fs-x { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: rgba(255,255,255,.8); background: transparent; }
#fs .sx-ma .fs-x:hover { color: #fff; background: rgba(255,255,255,.12); }
#fs .sx-ma .fs-x svg { width: 22px; height: 22px; } #fs .sx-ma .fs-x.sx-add svg { fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; }
#fs .fs-ctrl .fs-x.on { color: var(--accent); }
/* bouton lecture du plein écran : l'icône reste noire au survol (avant elle devenait blanche sur fond blanc) */
#fs .fs-ctrl .fs-play:hover, #fs .fs-ctrl .fs-play:focus-visible { color: #000 !important; background: #fff !important; }
/* Aléatoire / Répéter activés : seulement l'icône, dans la couleur choisie dans Paramètres › Apparence */
#btn-shuffle.on, #btn-repeat.on, #fs .fs-ctrl button.on:not(.fs-x):not(.fs-play) { color: var(--sx-on, var(--hl, #d0d0d2)) !important; }
#btn-shuffle.on svg, #btn-repeat.on svg, #fs .fs-ctrl button.on svg { color: inherit !important; }   /* l'icône elle-même avait sa propre couleur : elle suit maintenant le bouton */
#fs .sx-ma .fs-x.on { color: var(--sx-on, var(--hl, #d0d0d2)) !important; }

/* ---- Bibliothèque : pochettes plus grandes ---- */
html:not(.mobile) .lib-grid:not(.list) { grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)) !important; gap: 18px !important; }
html:not(.mobile) .lib-grid:not(.list) .lib-cover { border-radius: 14px !important; }
html:not(.mobile) .lib-grid:not(.list) .lib-t, html:not(.mobile) .lib-grid:not(.list) .lib-name { font-size: 15.5px; }
/* ---- « Titres aimés » et « Ma musique » : dégradé flou sombre + grand pictogramme argenté ---- */
html body .lib-cover.liked, html body .ph-cover.liked, html body .nav .pl-cover.liked {
  background: radial-gradient(circle at 22% 18%, color-mix(in srgb, var(--accent) 62%, transparent), transparent 56%), radial-gradient(circle at 82% 86%, color-mix(in srgb, var(--accent) 66%, transparent), transparent 58%),
    radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--accent) 34%, transparent), transparent 50%), linear-gradient(160deg, var(--accent), #161618) !important; }
html body .lib-cover.liked, html body .ph-cover.liked, html body .lib-cover.sx-local, html body .lm-cover.sx-local { position: relative; }
html body .lib-cover.liked > svg, html body .ph-cover.liked > svg, html body .lib-cover.sx-local > svg, html body .lm-cover.sx-local > svg { position: absolute !important; inset: 0 !important; margin: auto !important; width: 32% !important; height: 32% !important; }
html body .lib-grid.list .lib-cover.liked svg, html body .lib-grid.list .lib-cover.sx-local svg { width: 46% !important; height: 46% !important; }
html body .lib-cover.liked svg, html body .ph-cover.liked svg, html body .nav .pl-cover.liked svg { fill: url(#sx-silver) !important; stroke: none !important; color: #e4deff !important; filter: drop-shadow(0 6px 14px rgba(8, 4, 40, .55)); }
html body .lib-cover.sx-local svg { filter: drop-shadow(0 6px 14px rgba(17, 17, 19, .55)); }
html body .lib-cover.liked svg path, html body .ph-cover.liked svg path, html body .nav .pl-cover.liked svg path { fill: url(#sx-silver) !important; stroke: none !important; }
html body .lib-cover.sx-local, html body .lm-cover.sx-local { display: grid !important; place-items: center;
  background: radial-gradient(circle at 20% 82%, rgba(214, 72, 170, .55), transparent 56%), radial-gradient(circle at 84% 18%, color-mix(in srgb, var(--accent) 60%, transparent), transparent 56%),
    radial-gradient(circle at 80% 88%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 50%), linear-gradient(160deg, #2a2a2c, #161618) !important; }


/* ---- typo plus grosse et en gras : filtres (Tout / Playlists / Ma musique…), onglets, boutons Lire / Aléatoire ---- */
html:not(.mobile) #main .chips .chip, html:not(.mobile) #main .lm-tabs button { font-family: var(--disp) !important; font-size: 15.5px !important; font-weight: 800 !important; letter-spacing: -.2px; padding: 9px 18px !important; height: auto !important; }
html:not(.mobile) #main .btn:not(.small):not(.lib-btns .btn):not(.lib-tools .btn) { font-family: var(--disp) !important; font-size: 15.5px !important; font-weight: 800 !important; letter-spacing: -.2px; height: 44px; padding: 0 20px !important; display: inline-flex; align-items: center; gap: 9px; }
html:not(.mobile) #main .btn:not(.small):not(.lib-btns .btn) svg { width: 19px !important; height: 19px !important; stroke-width: 2.5; }
/* en haut à droite de la Bibliothèque : même taille qu'avant, mais texte en gras et plus lisible */
html:not(.mobile) #main .lib-btns .btn, html:not(.mobile) #main .lib-tools .chip, html:not(.mobile) #main .lib-q { font-family: var(--disp) !important; font-weight: 800 !important; letter-spacing: -.1px; }
html:not(.mobile) #main .lib-tools .chip { color: #fff !important; }
html:not(.mobile) #main .lib-q { color: #fff !important; }
html:not(.mobile) #main .lib-q::placeholder { font-weight: 800; color: rgba(235, 225, 255, .78) !important; }
html:not(.mobile) #main .lib-tools .icon-btn { color: #fff !important; }
/* ---- netteté du texte partout ----
   1) rendu soigné (crénage, pas de faux gras/italique) ; 2) « Ma Wave » gardait un filtre flou à 0 après son animation,
   ce qui faisait passer le texte par un calque filtré (bords légèrement baveux) : on finit maintenant sans aucun filtre. */
html { text-rendering: optimizeLegibility; font-kerning: normal; font-synthesis: none; -webkit-font-smoothing: antialiased; }
@keyframes t-rise { to { opacity: 1; transform: none; filter: none; } }
.t-st.sx-done { animation: none !important; opacity: 1 !important; transform: none !important; filter: none !important; }
/* fenêtre de recherche : verre transparent avec flou, comme les menus */
:root:not([data-theme="clair"]) .search-pop { background: rgba(14, 7, 30, .42) !important; border: 1px solid rgba(255, 255, 255, .12) !important;
  -webkit-backdrop-filter: blur(22px) saturate(1.2) !important; backdrop-filter: blur(22px) saturate(1.2) !important; box-shadow: 0 26px 60px -14px rgba(13, 13, 15, .7), inset 0 1px 0 rgba(255, 255, 255, .06) !important; }
:root:not([data-theme="clair"]) .search-pop .lv-row:hover { background: rgba(255, 255, 255, .1) !important; }
/* cartes de la Bibliothèque : la première pochette alignée sur le bouton « Tout » */
html:not(.mobile) #main .lib-grid:not(.list) { margin-left: -12px !important; margin-right: -12px !important; }
/* boutons retour (« Bibliothèque », « Accueil », « Retour »…) : typo de l'appli, en gras */
#main .btn.ghost.small[data-act="goto"], #main [data-lm="back"], #main [data-lv="back"] { font-family: var(--disp) !important; font-weight: 800 !important; font-size: 14px !important; letter-spacing: -.2px;
  display: inline-flex !important; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px !important; border-radius: 999px !important; }
#main .btn.ghost.small[data-act="goto"] svg, #main [data-lm="back"] svg, #main [data-lv="back"] svg { width: 17px; height: 17px; stroke-width: 2.6; }
/* petit libellé au-dessus des grands titres (« Bibliothèque », « Playlist », « Album »…) : en gras */
.ph-kind, .lv-head .mut:first-child, .plp-kind { font-family: var(--disp) !important; font-weight: 800 !important; font-size: 14px !important; letter-spacing: -.1px !important; color: #dcdcde !important; }
/* Ma musique vide : pas de pictogramme au-dessus du titre */
.lm-empty-ic { display: none !important; }
/* menus et fenêtres au-dessus du plein écran */

/* ---- menus (⋯, clic droit) et fenêtre « ajouter à une playlist » : verre violet de l'appli ---- */
:root:not([data-theme="clair"]) .menu, :root:not([data-theme="clair"]) .apl {
  background: rgba(14, 7, 30, .38) !important; border: 1px solid rgba(255, 255, 255, .12) !important;
  border-radius: 18px !important; padding: 7px !important; -webkit-backdrop-filter: blur(16px) !important; backdrop-filter: blur(16px) !important;
  box-shadow: 0 26px 60px -12px rgba(13, 13, 15, .75), inset 0 1px 0 rgba(255, 255, 255, .07) !important; color: #efe8ff; }
.menu { min-width: 236px !important; }
.menu button { display: flex !important; align-items: center; gap: 12px; padding: 10px 14px 10px 11px !important; border-radius: 11px !important; font-family: var(--font); font-weight: 700; font-size: 14px; letter-spacing: -.1px; color: inherit; }
.menu button .mi { width: 20px; height: 20px; flex: none; display: grid; place-items: center; color: #c3c3c5; }
.menu button .mi svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
.menu button .mi.f svg { fill: currentColor; stroke: none; }
:root:not([data-theme="clair"]) .menu button:hover, .menu button:focus-visible { background: rgba(255, 255, 255, .1) !important; color: #fff; outline: none; }
.menu button:hover .mi { color: #fff; }
.menu button.dz, .menu button.dz .mi { color: #ff9cbc; } .menu button.dz:hover { background: rgba(255, 80, 140, .18) !important; }
.menu button.sep { margin-top: 5px; position: relative; } .menu button.sep::before { content: ""; position: absolute; left: 10px; right: 10px; top: -3px; height: 1px; background: rgba(255, 255, 255, .1); }
:root:not([data-theme="clair"]) .apl .apl-r:hover { background: rgba(255, 255, 255, .1) !important; }
/* recherches récentes : la loupe bien centrée dans sa vignette */
.lv-img:has(> svg) { display: grid !important; place-items: center; background: color-mix(in srgb, var(--accent) 16%, transparent) !important; border: 1px solid rgba(204, 204, 206, .16); border-radius: 12px; }
.lv-img > svg { width: 20px !important; height: 20px !important; margin: 0 !important; color: #d0d0d2 !important; }

.modal { z-index: 310 !important; } .menu, .apl { z-index: 330 !important; } .toast { z-index: 340 !important; }
`;
  document.head.appendChild(css);

  // dégradé argenté réutilisable (cœur des Titres aimés)
  { const d = document.createElement('div'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="sx-silver" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#f3efff"/><stop offset="1" stop-color="#b4b4b6"/></linearGradient></defs></svg>';
    document.body.appendChild(d); }


  // ---------- icône devant chaque ligne des menus ----------
  const sv = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const MI = {
    play: [sv('<path d="M8 5.5v13l11-6.5z"/>'), 1], next: [sv('<path d="M4 6h11M4 12h11M4 18h7"/><path d="M17 14l4 3-4 3z"/>')],
    queue: [sv('<path d="M4 6h16M4 12h16M4 18h10"/>')], heart: [sv('<path d="M12 20s-7.5-4.6-9-9.4C2 7.2 4 4.5 7 4.5c2 0 3.5 1 5 3 1.5-2 3-3 5-3 3 0 5 2.7 4 6.1C19.5 15.4 12 20 12 20z"/>')],
    heartF: [sv('<path d="M12 20s-7.5-4.6-9-9.4C2 7.2 4 4.5 7 4.5c2 0 3.5 1 5 3 1.5-2 3-3 5-3 3 0 5 2.7 4 6.1C19.5 15.4 12 20 12 20z"/>'), 1],
    plus: [sv('<path d="M12 5v14M5 12h14"/>')], artist: [sv('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/>')],
    video: [sv('<rect x="3" y="5.5" width="18" height="13" rx="3.5"/><path d="M10.2 9.4v5.2l4.4-2.6z"/>')], shuffle: [sv('<path d="M3 7h3c4 0 6 10 10 10h5M3 17h3c1.6 0 2.8-1.6 3.8-3.6M14 9.6C15 8 16.2 7 18 7h3M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>')],
    trash: [sv('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5"/>')], edit: [sv('<path d="M4 20h4L19 9l-4-4L4 16z"/>')],
    down: [sv('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>')], up: [sv('<path d="M12 19V7M7 11l5-5 5 5"/>')], dn: [sv('<path d="M12 5v12M7 13l5 5 5-5"/>')],
    check: [sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>')], copy: [sv('<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>')],
    link: [sv('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>')], dot: [sv('<circle cx="12" cy="12" r="2.2"/>'), 1]
  };
  const pick = (l) => {
    const s = l.toLowerCase();
    if (/^(supprimer|vider|retirer de la playlist|retirer \d)/.test(s)) return ['trash', 1];
    if (/retirer des titres aimés|retirer de ta bibliothèque/.test(s)) return ['heartF'];
    if (/titres aimés|enregistrer dans ta bibliothèque/.test(s)) return ['heart'];
    if (/vidéo youtube/.test(s)) return ['video'];
    if (/artiste/.test(s)) return ['artist'];
    if (/aléatoire/.test(s)) return ['shuffle'];
    if (/ensuite|à la suite/.test(s)) return ['next'];
    if (/file d.attente/.test(s)) return ['queue'];
    if (/^lire|^écouter/.test(s)) return ['play'];
    if (/playlist|ajouter à «|nouvelle/.test(s)) return ['plus'];
    if (/renommer|modifier|éditer/.test(s)) return ['edit'];
    if (/export|import|télécharg/.test(s)) return ['down'];
    if (/monter|en haut/.test(s)) return ['up'];
    if (/descendre|en bas/.test(s)) return ['dn'];
    if (/dupliquer|copier/.test(s)) return ['copy'];
    if (/lien|partager/.test(s)) return ['link'];
    if (/^✓ /.test(s)) return ['check'];
    if (/doublon|inverser|trier|sélection/.test(s)) return ['queue'];
    return ['dot'];
  };
  function decorate() {
    const m = document.getElementById('menu'); if (!m) return;
    let prevDz = false;
    m.querySelectorAll('button[data-mi]').forEach((b, i) => {
      if (b.querySelector('.mi')) return;
      const lab = b.textContent, [k, dz] = pick(lab), ic = MI[k] || MI.dot;
      const clean = lab.replace(/^✓ /, '');
      b.innerHTML = `<i class="mi${ic[1] ? ' f' : ''}">${ic[0]}</i><span>${esc(clean)}</span>`;
      if (dz) { b.classList.add('dz'); if (i > 0 && !prevDz) b.classList.add('sep'); }
      prevDz = !!dz;
    });
    const w = m.offsetWidth, h = m.offsetHeight, x = parseFloat(m.style.left) || 8, y = parseFloat(m.style.top) || 8;
    m.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + 'px';
  }
  try { const _sm = showMenu; showMenu = function (x, y, items) {
    // « Lire ensuite » et « Ajouter à la file d'attente » font la même chose : on garde seulement le premier
    if (Array.isArray(items) && items.some((it) => it && /ensuite|à la suite/i.test(it.label || ''))) items = items.filter((it) => !(it && /^ajouter à la file d.attente$/i.test(it.label || '')));
    const r = _sm.call(this, x, y, items); try { decorate(); } catch (e) { /* ignoré */ } return r; }; } catch (e) { /* ignoré */ }

  // ---------- titre des pochettes de mix : la police rétrécit jusqu'à ce que tout tienne ----------
  function fitOne(b) {
    const box = b.closest('.gxc'); if (!box || !box.clientWidth) return;
    const big = box.classList.contains('ph-cover'), w = box.clientWidth;
    const max = Math.round(w * (big ? 0.16 : 0.14)), min = 11;
    const room = box.clientHeight * 0.5;                  // le titre garde au moins la moitié haute de la pochette visible
    let fs = Math.max(min, Math.min(max, big ? 40 : 28));
    b.style.setProperty('font-size', fs + 'px', 'important');
    let guard = 40;
    while (fs > min && guard-- && (b.scrollWidth > b.clientWidth + 1 || b.offsetHeight > room)) {
      fs -= 1; b.style.setProperty('font-size', fs + 'px', 'important');
    }
    b.dataset.fit = w;
  }
  const fitAll = (force) => document.querySelectorAll('.gxc .gx-t b').forEach((b) => { if (force || b.dataset.fit != String(b.closest('.gxc') && b.closest('.gxc').clientWidth)) fitOne(b); });
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => fitAll(true), 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitAll(true));



  const NOTE_SVG = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#f3efff"/><stop offset="1" stop-color="#b4b4b6"/></linearGradient></defs>` +
    `<path fill="url(#${id})" d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>`;
  // pochette « Ma musique » sans fichiers : dégradé + note argentée (dessinée en vrai SVG)
  try {
    const _lc = libCover;
    libCover = function (it) {
      if (it && it.id === 'local')   // Ma musique garde toujours son icône, même avec des titres dedans
        return '<div class="lib-cover sx-local">' + NOTE_SVG('sx-silver-n') + '</div>';
      return _lc.apply(this, arguments);
    };
  } catch (e) { /* ignoré */ }


  // ---------- photos d'artistes remplacées dans l'appli (choisies par le créateur de Sonora) ----------
  // Pour en ajouter une : mettre l'image carrée dans renderer/artistes/ et une ligne ici (nom exact de l'artiste).
  const ARTPICS = [
    { name: 'Drake', file: 'artistes/drake.jpg', sp: '4293385d324db8558179afd9' }
  ];
  try { localStorage.removeItem('sonora.artpics'); } catch (e) { /* ancienne option retirée */ }
  const keyOf = (u) => { u = String(u || ''); let m = u.match(/\/images\/artist\/([0-9a-f]{16,})\//i); if (m) return 'dz:' + m[1];
    m = u.match(/(?:scdn\.co|spotifycdn\.com)\/image\/[0-9a-f]{16}([0-9a-f]{24})/i); if (m) return 'sp:' + m[1];
    return ''; };
  const urlOf = (el) => { if (el.tagName === 'IMG') return el.getAttribute('src') || ''; const m = (el.getAttribute('style') || '').match(/url\((?:&quot;|["'])?([^"')&]+)/); return m ? m[1] : ''; };
  const PMAP = {};
  ARTPICS.forEach((a) => { if (a.sp) PMAP['sp:' + a.sp] = a.file; });
  // la photo Deezer de chaque artiste : retrouvée une fois, puis gardée
  const PCK = 'sonora.artpicKeys';
  let known = {}; try { known = JSON.parse(localStorage.getItem(PCK)) || {}; } catch (e) { known = {}; }
  ARTPICS.forEach((a) => { (known[a.name] || []).forEach((k) => { PMAP[k] = a.file; }); });
  (async () => {
    let ch = false;
    for (const a of ARTPICS) {
      if (known[a.name] && known[a.name].length) continue;
      try {
        const d = await window.api.fetchJson('https://api.deezer.com/search/artist?limit=10&q=' + encodeURIComponent(a.name));
        const ks = ((d && d.data) || []).filter((x) => String(x.name).toLowerCase() === a.name.toLowerCase()).map((x) => keyOf(x.picture_xl || x.picture_big)).filter(Boolean);
        if (ks.length) { known[a.name] = ks; ks.forEach((k) => { PMAP[k] = a.file; }); ch = true; }
      } catch (e) { /* hors ligne : on réessaiera au prochain démarrage */ }
    }
    if (ch) { try { localStorage.setItem(PCK, JSON.stringify(known)); } catch (e) { /* ignoré */ } swapPics(); }
  })();
  function swapPics() {
    if (!Object.keys(PMAP).length) return;
    document.querySelectorAll('[style*="url("], img[src^="http"]').forEach((el) => {
      const k = keyOf(urlOf(el)), f = k && PMAP[k]; if (!f) return;
      if (el.tagName === 'IMG') el.src = f; else el.style.backgroundImage = `url("${f}")`;
    });
  }
  { let pend2 = false; new MutationObserver(() => { if (pend2) return; pend2 = true; requestAnimationFrame(() => { pend2 = false; swapPics(); }); }).observe(document.body, { childList: true, subtree: true }); }

  // ---------- outils sur une liste de titres ----------
  const ids = (p) => new Set(p.tracks.map((x) => x.id));
  function addAll(p, list) {
    const have = ids(p); let n = 0;
    list.forEach((t) => { if (t && !have.has(t.id)) { const c = { ...t, addedAt: Date.now() }; delete c._q; p.tracks.push(c); have.add(t.id); n++; } });
    persist(); try { renderPlaylists(); } catch (e) { /* ignoré */ }
    say(n ? n + ' titre' + (n > 1 ? 's' : '') + ' ajouté' + (n > 1 ? 's' : '') + ' à « ' + p.name + ' »' : 'Déjà tous dans « ' + p.name + ' »');
  }
  const savedPl = (key) => S.playlists.find((p) => p.src === key);
  function toggleSave(c) {
    const p = savedPl(c.key);
    if (p) { S.playlists = S.playlists.filter((x) => x !== p); persist(); try { renderPlaylists(); } catch (e) { /* ignoré */ } say('Retiré de ta bibliothèque'); }
    else {
      const list = c.list().filter(Boolean); if (!list.length) return say('Rien à enregistrer pour le moment');
      S.playlists.push({ id: uid(), name: c.name, src: c.key, tracks: list.map((t) => { const x = { ...t, addedAt: Date.now() }; delete x._q; return x; }) });
      persist(); try { renderPlaylists(); } catch (e) { /* ignoré */ } say('Enregistré dans ta bibliothèque');
    }
    paintHearts();
  }
  function addMenu(c, b) {
    const list = c.list().filter(Boolean); if (!list.length) return say('Rien à ajouter pour le moment');
    const r = b.getBoundingClientRect();
    showMenu(r.left, r.bottom + 6, [
      { label: 'Nouvelle playlist…', fn: () => { askText('Nouvelle playlist', 'Nom de la playlist', (n) => { const p = { id: uid(), name: n, tracks: [] }; S.playlists.push(p); addAll(p, list); }); const i = document.getElementById('modal-in'); if (i) { i.value = c.name; i.select(); } } },
      ...S.playlists.filter((p) => p.src !== c.key).map((p) => ({ label: 'Ajouter à « ' + p.name + ' »', fn: () => addAll(p, list) }))
    ]);
  }
  function moreMenu(c, b) {
    const list = c.list().filter(Boolean), r = b.getBoundingClientRect();
    const it = [];
    if (list.length) {
      it.push({ label: 'Lire', fn: () => playFrom(list, 0, c.name) });
      it.push({ label: 'Lecture aléatoire', fn: () => { S.shuffle = true; playFrom(list, Math.floor(Math.random() * list.length), c.name); } });
      it.push({ label: 'Lire à la suite', fn: () => { list.slice().reverse().forEach((t) => queueNext(t)); say(list.length + ' titres lus à la suite'); } });
      it.push({ label: 'Ajouter à la file d’attente', fn: () => { list.forEach((t) => queueAdd(t)); } });
      it.push({ label: 'Ajouter à une playlist…', fn: () => addMenu(c, b) });
    }
    if (c.key) it.push({ label: savedPl(c.key) ? 'Retirer de ta bibliothèque' : 'Enregistrer dans ta bibliothèque', fn: () => toggleSave(c) });
    if (c.artist) it.push({ label: 'Voir l’artiste', fn: () => { if (window.sonoraOpenArtist) window.sonoraOpenArtist(c.artist); } });
    if (!it.length) return say('Chargement en cours…');
    showMenu(r.left, r.bottom + 6, it);
  }
  const btns = (heart) => `<button class="sx-b sx-add" data-sx="add" data-keepmenu="1" title="Ajouter à une playlist" aria-label="Ajouter à une playlist">${PLUS}</button>` +
    (heart ? `<button class="sx-b sx-save" data-sx="save" title="Enregistrer dans ta bibliothèque" aria-label="Enregistrer dans ta bibliothèque" aria-pressed="false">${I.heart}</button>` : '') +
    `<button class="sx-b" data-sx="more" data-keepmenu="1" title="Plus d’options" aria-label="Plus d’options">${I.moreH || I.more}</button>`;

  // ---------- contexte de la page affichée ----------
  function pageCtx() {
    if (S.view === 'mix') {
      const h = $1('#main .page-head h1'), name = h ? h.textContent.trim() : 'Mix';
      return { key: 'mix:' + S.viewArg, name, list: () => (typeof cur !== 'undefined' && cur.list ? cur.list.slice() : []) };
    }
    const pg = $1('#main #lv-page'); if (!pg) return null;
    const head = $1('.lv-head', pg); if (!head) return null;
    const isArtist = !!$1('.lv-cover.round', head);
    const title = ($1('h1', head) || {}).textContent || '', link = $1('.lv-link[data-lv="artist"]', head);
    const artist = isArtist ? title.trim() : (link ? link.textContent.trim() : '');
    const list = () => [...pg.querySelectorAll('.lv-row[data-lv="track"]')].map((r) => (window.sonoraLVTrack ? window.sonoraLVTrack(r) : null));
    if (isArtist) return { key: '', name: title.trim(), list, artist: null, artistPage: true };
    return { key: 'album:' + norm(title + '|' + artist), name: title.trim() + (artist ? ' — ' + artist : ''), list, artist };
  }
  // artistes suivis (bouton « S'abonner » de la page artiste) : ils apparaissent dans la Bibliothèque
  const FK = 'sonora.follows';
  const follows = () => { const v = typeof load === 'function' ? load(FK, []) : []; return Array.isArray(v) ? v : []; };
  const curArtist = () => { const p = window.sonoraLVPage && window.sonoraLVPage(); return p && p.type === 'artist' && p.a ? p.a : null; };
  function paintFollow() {
    const a = curArtist(), on = !!(a && follows().some((x) => String(x.id) === String(a.id)));
    document.querySelectorAll('#main [data-sx="follow"]').forEach((b) => { b.classList.toggle('on', on); b.textContent = on ? 'Abonné' : 'S’abonner'; b.setAttribute('aria-pressed', on); b.title = on ? 'Ne plus suivre cet artiste' : 'Suivre cet artiste (il apparaît dans ta Bibliothèque)'; });
  }
  function toggleFollow() {
    const a = curArtist(); if (!a) return;
    let l = follows(); const on = l.some((x) => String(x.id) === String(a.id));
    l = on ? l.filter((x) => String(x.id) !== String(a.id)) : [{ id: a.id, name: a.name, img: a.picture_xl || a.picture_big || a.picture_medium || '', at: Date.now() }, ...l];
    if (typeof store === 'function') store(FK, l);
    paintFollow(); say(on ? 'Tu ne suis plus ' + a.name : 'Tu suis ' + a.name + ' : retrouve-le dans ta Bibliothèque');
  }
  window.sonoraFollows = follows;
  function paintHearts() {
    const c = pageCtx(), on = !!(c && c.key && savedPl(c.key));
    document.querySelectorAll('#main [data-sx="save"]').forEach((b) => { b.classList.toggle('on', on); b.innerHTML = on ? I.heartFill : I.heart; b.setAttribute('aria-pressed', on); b.title = on ? 'Retirer de ta bibliothèque' : 'Enregistrer dans ta bibliothèque'; });
  }

  function inject() {
    // page d'un mix : à côté de Lire / Aléatoire
    if (S.view === 'mix') {
      const row = $1('#main .ph-actions');
      if (row && !$1('.sx-b', row)) { row.insertAdjacentHTML('beforeend', btns(true)); paintHearts(); }
    }
    // page album / artiste : une rangée Lire / Aléatoire / + / cœur / ⋯ sous l'en-tête
    const pg = $1('#main #lv-page'), head = pg && $1('.lv-head', pg);
    if (head && !(head.nextElementSibling && head.nextElementSibling.classList.contains('sx-acts'))) {
      const artistPage = !!$1('.lv-cover.round', head);
      const fol = artistPage ? `<button class="btn ghost sx-follow" data-sx="follow"></button>` : '';
      head.insertAdjacentHTML('afterend', `<div class="sx-acts lv row"><button class="btn" data-sx="play">${I.play} Lire</button><button class="btn ghost" data-sx="shuffle">${I.shuffle} Aléatoire</button>${fol}${btns(!artistPage)}</div>`);
      paintHearts(); paintFollow();
    }
    // « En écoute en ce moment » : un cœur à côté du ⋯
    document.querySelectorAll('#main .hm-trow[data-i]:not([data-sxl])').forEach((r) => {
      r.dataset.sxl = '1';
      const more = $1('[data-hm="more"]', r); if (!more) return;
      const H = window.sonoraHome && window.sonoraHome.H, t = H && H.tracks && H.tracks[+r.dataset.i], on = !!(t && isLiked(t));
      more.insertAdjacentHTML('beforebegin', `<button class="icon-btn sx-hl${on ? ' on' : ''}" data-sx="hlike" title="${on ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés'}" aria-pressed="${on}">${on ? I.heartFill : I.heart}</button>`);
    });
    // boutons « ← Bibliothèque » : vraie flèche au lieu du caractère ←
    document.querySelectorAll('#main .btn.small[data-act="goto"]:not([data-sxb])').forEach((b) => { b.dataset.sxb = '1'; const t = b.textContent.trim(); if (/^←/.test(t)) b.innerHTML = (I.arrowLeft || '') + ' ' + esc(t.replace(/^←\s*/, '')); });
    // page « Ma musique » : bouton retour vers la Bibliothèque, comme les autres pages
    { const h = $1('#main .lm > .lm-head'); if (h && !$1('#main .lm > .sx-backrow')) h.insertAdjacentHTML('beforebegin', `<div class="row sx-backrow" style="margin-bottom:10px"><button class="btn ghost small" data-act="goto" data-view="collection" data-sxb="1">${I.arrowLeft || ''} Bibliothèque</button></div>`); }
    // page « Ma musique » : même pochette que dans la Bibliothèque
    document.querySelectorAll('#main .lm-cover:not(.sx-local)').forEach((c) => { c.classList.add('sx-local'); c.innerHTML = NOTE_SVG('sx-silver-p'); });
    fitAll(false);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('#main [data-sx]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const k = b.dataset.sx;
    if (k === 'hlike') {
      const r = b.closest('.hm-trow'), H = window.sonoraHome && window.sonoraHome.H, t = H && H.tracks && H.tracks[+r.dataset.i]; if (!t) return;
      toggleLike(t); try { updatePlayer(); } catch (er) { /* ignoré */ }
      const on = isLiked(t); b.classList.toggle('on', on); b.innerHTML = on ? I.heartFill : I.heart; b.setAttribute('aria-pressed', on);
      say(on ? 'Ajouté aux titres aimés' : 'Retiré des titres aimés');
      return;
    }
    if (k === 'follow') { toggleFollow(); return; }
    const c = pageCtx(); if (!c) return;
    if (k === 'add') addMenu(c, b);
    else if (k === 'more') moreMenu(c, b);
    else if (k === 'save') toggleSave(c);
    else if (k === 'play' || k === 'shuffle') {
      const list = c.list().filter(Boolean); if (!list.length) return say('Chargement en cours…');
      if (k === 'shuffle') { S.shuffle = true; playFrom(list, Math.floor(Math.random() * list.length), c.name); } else playFrom(list, 0, c.name);
    }
  }, true);

  // fin d'une animation d'entrée : on retire tout reste de transformation / filtre (texte net)
  document.addEventListener('animationend', (e) => { const t = e.target; if (t && t.classList && t.classList.contains('t-st')) t.classList.add('sx-done'); }, true);
  const main = document.getElementById('main');
  let pend = false;
  if (main) new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; inject(); }); }).observe(main, { childList: true, subtree: true });
  inject();

  // ---------- lecteur plein écran ----------
  const curT = () => S.queue[S.qi];
  function fsPaint() {
    const box = $1('#fs .sx-ma'); if (!box) return;
    const t = curT(), on = !!(t && isLiked(t)), lb = $1('[data-fx="like"]', box);
    lb.classList.toggle('on', on); lb.innerHTML = on ? I.heartFill : I.heart; lb.setAttribute('aria-pressed', on); lb.title = on ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés';
  }
  function fsInject() {
    const meta = $1('#fs .fs-meta'); if (!meta || meta.classList.contains('sx-meta')) return;
    meta.classList.add('sx-meta');
    const txt = document.createElement('div'); txt.className = 'sx-mt';
    [...meta.children].forEach((c) => txt.appendChild(c)); meta.appendChild(txt);
    meta.insertAdjacentHTML('beforeend', `<div class="sx-ma"><button class="fs-x sx-add" data-fx="add" title="Ajouter à une playlist" aria-label="Ajouter à une playlist">${PLUS}</button>` +
      `<button class="fs-x" data-fx="like" aria-pressed="false">${I.heart}</button>` +
      `<button class="fs-x" data-fx="more" data-keepmenu="1" title="Plus d’options" aria-label="Plus d’options">${I.moreH || I.more}</button></div>`);
    const row = meta.querySelector('.sx-ma');
    row.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fx]'); if (!b) return; e.stopPropagation();
      const t = curT(); if (!t) return say('Aucun titre en cours');
      const k = b.dataset.fx;
      if (k === 'add') { if (window.sonoraAddTo) window.sonoraAddTo(t, b); }
      else if (k === 'like') { toggleLike(t); try { updatePlayer(); render(); } catch (er) { /* ignoré */ } fsPaint(); say(isLiked(t) ? 'Ajouté aux titres aimés' : 'Retiré des titres aimés'); }
      else if (k === 'more') {
        const r = b.getBoundingClientRect();
        const it = [
          { label: 'Ajouter à une playlist…', fn: () => { if (window.sonoraAddTo) window.sonoraAddTo(t, b); } },
          { label: isLiked(t) ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés', fn: () => { toggleLike(t); try { updatePlayer(); render(); } catch (er) { /* ignoré */ } fsPaint(); } }
        ];
        if (t.artist) it.push({ label: 'Voir l’artiste', fn: () => { const x = $1('#fs .fs-close'); if (x) x.click(); if (window.sonoraOpenArtist) window.sonoraOpenArtist(t.artist); } });
        if (window.sonoraPinVideo) it.push({ label: 'Choisir la vidéo YouTube…', fn: () => window.sonoraPinVideo(t) });
        showMenu(r.left - 60, r.top - 8 - it.length * 38, it);
      }
    });
    fsPaint();
  }
  new MutationObserver(() => { if (document.getElementById('fs')) fsInject(); }).observe(document.body, { childList: true });
  fsInject();
  try { const _up = updatePlayer; updatePlayer = function () { const r = _up.apply(this, arguments); try { fsPaint(); paintHearts(); } catch (e) { /* ignoré */ } return r; }; } catch (e) { /* ignoré */ }
})();
