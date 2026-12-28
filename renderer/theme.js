// Sonora — thème d'origine retravaillé (remplace les « Styles »).
// Garde la palette de base (fond sombre teinté par la pochette, accent du thème choisi) et ajoute :
// une police d'affichage (Archivo, auto-hébergée, licence OFL) pour les grands titres, des titres de section
// sans pictogramme, des en-têtes de page communs (playlist, album, artiste, mix) et des listes plus lisibles.
// Ordinateur seulement : le mobile garde sa mise en page.
(() => {
  'use strict';
  const D = 'html:not(.mobile)';
  const V = ['var(--accent)', 'var(--accent)', 'var(--accent)', '#c03f8f'];   // violet, bleu, mauve, rose
  const vg = (x, y, c, a) => `radial-gradient(circle 85vmax at ${x} ${y}, color-mix(in srgb, ${c} ${a}%, transparent) 0%, color-mix(in srgb, ${c} ${Math.round(a * 0.5)}%, transparent) 36%, transparent 72%)`;
  const css = `@font-face { font-family: "Archivo"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/archivo-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Archivo"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/archivo-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
:root { --font: "Archivo", "Segoe UI Variable", system-ui, sans-serif; --disp: "Archivo", "Segoe UI Variable", system-ui, sans-serif; --hl: color-mix(in srgb, var(--amb1, var(--accent)) 38%, #fff); }
[data-theme="clair"] { --hl: color-mix(in srgb, var(--amb1, var(--accent)) 70%, #000); }

/* ---- thème violet : fond fixe de toute l'appli (ne suit plus la pochette ; le lecteur plein écran, lui, la suit toujours) ---- */
html, body { background: #212123 !important; }
body::before { background: ${vg('32%', '38%', V[0], 90)}, ${vg('68%', '62%', V[1], 80)} !important; }
body::after { background: ${vg('62%', '30%', V[2], 70)}, ${vg('38%', '70%', V[3], 55)} !important; }
body::before, body::after, body.has-amb::before, body.has-amb::after { display: none !important; }   /* remplacés par le fond animé (wave.js) */
/* panneaux en verre clair, sans flou : les points du fond passent au travers */
html:not(.mobile) #sidebar, html:not(.mobile) #player, html:not(.mobile) #np-panel, html:not(.mobile) #queue-panel {
  background: rgba(12, 6, 28, .18) !important; -webkit-backdrop-filter: blur(9px) !important; backdrop-filter: blur(9px) !important; border: 1px solid rgba(255, 255, 255, .08) !important; }
/* le cadre central n'a plus de rectangle : le contenu flotte sur le fond */
html:not(.mobile) #main { background: transparent !important; background-image: none !important; border: 0 !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
/* seul « En écoute en ce moment » garde un cadre en verre */
html:not(.mobile) #home-root .hm-tracks { background: rgba(22, 22, 24, .32) !important; border: 1px solid rgba(255, 255, 255, .09); border-radius: 18px; padding: 10px !important;
  -webkit-backdrop-filter: blur(9px); backdrop-filter: blur(9px); }
html:not(.mobile) .tb-search, html:not(.mobile) .pillg { background: rgba(12, 6, 28, .35) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
#main, body.has-amb #main { background-image: none !important; }
[data-theme="clair"] body, html[data-theme="clair"], [data-theme="clair"] { --hl: #6b34c9; }
html[data-theme="clair"], html[data-theme="clair"] body { background: #efeaf8 !important; }
:root:not([data-theme="clair"]) { --hl: #c9b6f2; }

/* ---- typo : Archivo partout, titres en gras (comme « Heaven Can Wait ») ---- */
body, button, input, textarea, select { font-family: var(--font); }
.t-title, .lv-t, .hm-t, .hm-ct, .rs-n, .np-title, #np-title, .pr-row b, .pr-person b, .pr-plrow b, .lib-name, .card .t, .nav span { font-weight: 700 !important; letter-spacing: -.1px; }
.t-title, .lv-t, .hm-t, .rs-n { font-size: 15px; }
.lv-s, .hm-s, .rs-s, .t-artist, .hm-cs, .t-album, .ph-meta, .pr-row span, .pr-person span { font-weight: 600 !important; }
.hm-cs { font-size: 13.5px !important; color: #cacacc !important; }
.tb-search input, .tb-search input::placeholder { font-weight: 700; font-size: 15px; }
.tb-search input::placeholder { color: #c7c7c9; }
/* ---- icônes plus épaisses et plus grandes ---- */
svg.i { stroke-width: 2.3px; }
.pillg { height: 44px !important; padding: 0 5px !important; } .pillg button { width: 40px !important; height: 36px !important; }
.pillg button svg { width: 20px !important; height: 20px !important; stroke-width: 2.4 !important; }
.tb-ico svg, .tb-ico .i { width: 21px !important; height: 21px !important; stroke-width: 2.4px; }
#player .i, #player svg.i { stroke-width: 2.3px; }
.hm-arrow svg { width: 22px !important; height: 22px !important; stroke-width: 2.8 !important; }

/* ---- titres de section : une taille, pas de pictogramme ---- */
${D} .hm-h { margin: 40px 0 16px; gap: 0; }
${D} .hm-h .hm-i { display: none !important; }
${D} .hm-h h2 { font-family: var(--disp); font-size: 28px; font-weight: 800; letter-spacing: -.7px; line-height: 1.1; }
${D} .hm-h h2 .hl, ${D} .rs-h h2 .hl { color: var(--hl); }
${D} .rs-h { margin: 40px 0 16px; align-items: baseline; }
${D} .rs-h h2 { font-family: var(--disp); font-size: 28px; font-weight: 800; letter-spacing: -.7px; line-height: 1.1; }
${D} .rs-t { border: 1px solid rgba(255, 255, 255, .07); background: rgba(22, 22, 24, .3) !important; -webkit-backdrop-filter: blur(9px); backdrop-filter: blur(9px); } ${D} .rs-t:hover { background: color-mix(in srgb, var(--accent) 40%, transparent) !important; } ${D} .rs-s { font-size: 12.5px; opacity: 1; color: var(--muted); }
${D} .rs-clear { font-size: 13.5px; font-weight: 600; color: var(--muted); padding: 6px 10px; border-radius: 8px; }
${D} .rs-clear:hover { color: var(--text); background: var(--hover); text-decoration: none; }

/* ---- bandeau Ma Wave et pochettes de mixes ---- */
.wv-t b { font-stretch: 125%; }
.wv-t b, .wv-play { color: var(--text); }
.wv-t b { color: var(--hl); }
.wv-play { background: var(--text); color: var(--bg); }
${D} .hm-cover { border-radius: 10px; }
${D} .hm-trow { border-radius: 8px; }

/* ---- pages de détail : playlist, titres aimés, mix, album, artiste ---- */
${D} .page-head, ${D} .plp-head, ${D} .lv-head { gap: 28px; margin: 12px 0 26px; align-items: flex-end; }
${D} .ph-cover, ${D} .plp-cover, ${D} .lv-cover.big { width: 232px; height: 232px; border-radius: 12px; box-shadow: 0 24px 48px -20px rgba(0,0,0,.75); }
${D} .lv-cover.big.round { border-radius: 50%; }
${D} .ph-kind, ${D} .lv-head .mut:first-child { text-transform: none; letter-spacing: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
${D} .ph-info h1, ${D} .lv-head h1, ${D} .plp-title { font-family: var(--disp); font-weight: 900; letter-spacing: -2px; line-height: 1; margin: 6px 0 14px; }
${D} .ph-info h1, ${D} .lv-head h1 { font-size: clamp(40px, 4.6vw, 68px); }
${D} .ph-meta { font-size: 14px; }
${D} .track-head, ${D} .plp-hrow { text-transform: none !important; letter-spacing: 0 !important; font-size: 12.5px; font-weight: 600; }
${D} .track, ${D} .plp-track, ${D} .lv-row { border-radius: 8px; }
${D} .ph-cover.hm-dmc { width: 232px; height: 232px; } ${D} .ph-cover.hm-dmc .hm-mixn { font-size: 50px; left: 16px; right: 16px; bottom: 12px; } ${D} .ph-cover.hm-dmc .hm-lg { width: 26px; left: 16px; top: 15px; }
${D} .lib-top h1 { font-family: var(--disp); font-weight: 900; letter-spacing: -1px; }
${D} .lib-cover { border-radius: 10px; }
/* ---- listes de titres (mix, playlist, album, titres aimés) : verre violet légèrement flouté ---- */
${D} #main .tracks, ${D} #plp-list, ${D} #lv-page .lv-rows { background: rgba(22, 22, 24, .34); border: 1px solid rgba(255, 255, 255, .08); border-radius: 18px; padding: 8px;
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }

/* ---- rangées qui défilent : elles continuent jusqu'au bord du cadre, avec un fondu ---- */
${D} .hm-scroll { margin-right: -32px; padding-right: 32px; -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 64px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 64px), transparent); }
${D} .hm-wrap .hm-arrow.r { right: -18px; } ${D} .hm-wrap .hm-arrow.l { left: -14px; }
/* flèches : cachées au début (gauche) et à la fin (droite) de la rangée */
.hm-wrap.at-start .hm-arrow.l, .hm-wrap.at-end .hm-arrow.r { opacity: 0 !important; pointer-events: none !important; }
/* flèches dans le style de l'appli : verre violet, chevron fin */
.hm-arrow { width: 42px !important; height: 42px !important; border-radius: 14px !important; display: grid !important; place-items: center; padding: 0 !important; font-size: 0 !important;
  background: rgba(35, 35, 37, .72) !important; border: 1px solid rgba(255, 255, 255, .14) !important; color: #fff !important;
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); box-shadow: 0 10px 24px -10px rgba(0, 0, 0, .7); transition: opacity .18s, background .15s, transform .15s; }
.hm-arrow:hover { background: color-mix(in srgb, var(--accent) 85%, transparent) !important; } .hm-arrow:active { transform: scale(.94); }
.hm-arrow svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
/* recherche : un seul contour (le cadre), pas d'anneau à l'intérieur */
.tb-search input:focus, .tb-search input:focus-visible { outline: none !important; box-shadow: none !important; border: 0 !important; }
html:not(.mobile) .tb-search:focus-within { border-color: rgba(212, 212, 214, .45) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent), 0 10px 40px rgba(0, 0, 0, .45) !important; }
.search-pop { background: rgba(27, 27, 29, .97) !important; border: 1px solid rgba(255, 255, 255, .09) !important; border-radius: 16px !important; box-shadow: 0 24px 60px -20px rgba(0, 0, 0, .8) !important; }
.search-pop h2 { font-family: var(--disp); font-weight: 800; }

/* ---- mixes par genre : les 4 pochettes restent, fondu violet, trame de points à la couleur du genre ---- */
.gxc { container-type: inline-size; position: relative; overflow: hidden; border-radius: 14px !important; background: color-mix(in srgb, var(--mc) 30%, #18181a) !important; isolation: isolate; }
.hm-dm.gx { width: 200px; flex: 0 0 200px; } .hm-dm.gx .hm-mixc { width: 200px; aspect-ratio: 1; display: block; transition: transform .22s cubic-bezier(.2,.8,.2,1); } .hm-dm.gx:hover .hm-mixc { transform: translateY(-3px); }
.ph-cover.gxc .gx-t b { font-size: clamp(24px, 15cqw, 38px); } .ph-cover.gxc .gx-t small { font-size: 17px; } .ph-cover.gxc .gx-t { left: 18px; bottom: 16px; }
.gxc .hm-mosaic { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
.gxc .hm-mosaic i { background: center / cover no-repeat; filter: saturate(.9); }
.gxc::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none;
  background: linear-gradient(180deg, transparent 30%, rgba(17, 17, 19, .45) 55%, rgba(17, 17, 19, .92) 100%); }
.gxc .gx-dots { position: absolute; left: 0; right: 0; bottom: 0; height: 46%; z-index: 1; pointer-events: none;
  background: radial-gradient(circle, var(--mc) 1.3px, transparent 1.6px) 0 0 / 6px 6px;
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 75%); mask-image: linear-gradient(180deg, transparent, #000 75%); opacity: .3; }
.gxc .gx-t { position: absolute; left: 14px; right: 12px; bottom: 12px; z-index: 2; display: flex; flex-direction: column; line-height: 1; color: #fff; }
.gxc .gx-t small { font-size: 15px; font-weight: 800; text-shadow: 0 1px 8px rgba(0, 0, 0, .7); color: color-mix(in srgb, var(--mc) 55%, #fff); margin-bottom: 4px; }
.gxc .gx-t b { font-family: var(--disp); font-weight: 900; font-size: clamp(17px, 12.5cqw, 27px); letter-spacing: -.5px; line-height: 1.02; overflow-wrap: anywhere; hyphens: auto; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-shadow: 0 2px 14px rgba(0, 0, 0, .5); }
.gxc .mb { display: none !important; } .gxc .hm-mosaic { opacity: 1 !important; }
`;
  // flèches des rangées : on sait si on est tout à gauche ou tout à droite
  const edge = (sc) => { const w = sc && sc.closest('.hm-wrap'); if (!w) return; w.classList.toggle('at-start', sc.scrollLeft <= 4); w.classList.toggle('at-end', sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 4); };
  const edgeAll = () => document.querySelectorAll('.hm-wrap .hm-scroll').forEach(edge);
  document.addEventListener('scroll', (e) => { if (e.target && e.target.classList && e.target.classList.contains('hm-scroll')) edge(e.target); }, true);
  window.addEventListener('resize', edgeAll);
  let eT = 0; new MutationObserver(() => { clearTimeout(eT); eT = setTimeout(edgeAll, 60); }).observe(document.documentElement, { childList: true, subtree: true });
  const el = document.createElement('style'); el.id = 'theme-css'; el.textContent = css; document.head.appendChild(el);
  // les anciens « Styles » ne s'appliquent plus
  try { delete document.documentElement.dataset.look; if (typeof S !== 'undefined' && S.settings) { delete S.settings.look; delete S.settings.lookAccent; } } catch (e) { /* ignoré */ }
})();
