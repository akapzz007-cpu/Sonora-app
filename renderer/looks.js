// Sonora — « Styles » : des directions graphiques complètes (palette, police, forme des pochettes, boutons, barres, bandeau animé).
// Le style (data-look) est indépendant du mode Clair / Sombre / Système. L'accent peut être changé séparément.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;
  const PN = '#sidebar, #main, #player, #np-panel, #queue-panel';
  // d = palette ; l = accent en mode clair ; r = arrondi ; g = espace entre panneaux ; art = animation du bandeau ; mo = motif de l'aperçu
  const LOOKS = [
    { id: 'sonora', n: 'Classique', d: null, mo: 'dots' },
    { id: 'wave', n: 'Vague', r: 24, g: 10, art: 'dots', mo: 'dots', d: { bg: '#07090a', pn: '#0f1210', tx: '#eef3ea', mu: '#98a394', ac: '#cdeebd', at: '#0b1409' }, l: { ac: '#2f7d3a', at: '#fff' } },
    { id: 'pressage', n: 'Pressage', r: 10, g: 10, art: 'rings', mo: 'disc', d: { bg: '#0a0e14', pn: '#111923', tx: '#ecebe6', mu: '#8a93a3', ac: '#f2b53a', at: '#1a1204' }, l: { ac: '#a86f00', at: '#fff' } },
    { id: 'hifi', n: 'Hi-Fi', r: 6, g: 6, art: 'bars', mo: 'bars', d: { bg: '#0b0b0c', pn: '#161617', tx: '#ebe6dc', mu: '#8d8678', ac: '#ffa41b', at: '#1a0f00' }, l: { ac: '#b06800', at: '#fff' } },
    { id: 'neon', n: 'Néon', r: 14, g: 8, art: 'grid', mo: 'sun', d: { bg: '#090513', pn: '#120a22', tx: '#f5efff', mu: '#a597c6', ac: '#ff3ea5', at: '#1a0412', ac2: '#29e7ff' }, l: { ac: '#c4157a', at: '#fff' } },
    { id: 'glyphe', n: 'Glyphe', r: 6, g: 8, art: 'eye', mo: 'glyph', d: { bg: '#040506', pn: '#0a0c0f', tx: '#e9ecf0', mu: '#8b939d', ac: '#2f6bff', at: '#ffffff', ac2: '#8fb0ff' }, l: { ac: '#1d4fd6', at: '#fff' } }
  ];
  const SWATCH = ['#7ee2a8', '#4cc9f0', '#9d7cff', '#ff7ac6', '#ff5c5c', '#ff9a3c', '#f2c14e', '#f1f1f1'];
  const byId = (id) => LOOKS.find((x) => x.id === id) || LOOKS[0];

  // ---------- CSS ----------
  // polices d'affichage : une par style, auto-hébergées dans renderer/fonts (Google Fonts, licence OFL), donc disponibles hors connexion
  const FACES = `@font-face { font-family: "Archivo"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/archivo-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Archivo"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/archivo-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Instrument Serif"; font-style: normal; font-weight: 400; font-stretch: 62% 125%; font-display: swap; src: url("fonts/instrument-serif-400-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Instrument Serif"; font-style: normal; font-weight: 400; font-stretch: 62% 125%; font-display: swap; src: url("fonts/instrument-serif-400-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Big Shoulders Display"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/big-shoulders-display-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Big Shoulders Display"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/big-shoulders-display-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Unbounded"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/unbounded-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Unbounded"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/unbounded-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Bricolage Grotesque"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/bricolage-grotesque-latin-ext.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Bricolage Grotesque"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; src: url("fonts/bricolage-grotesque-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
`;
  const SH = 'html[data-look]:not([data-look="sonora"]):not(.mobile)';
  const L = (id) => `${SH}[data-look="${id}"]`;
  const scope = (pre, sels) => sels.split(',').map((z) => `${pre} ${z.trim()}`).join(', ');
  const NA = `${SH}:not([data-look="verre"])`;
  let css = FACES + `${SH} .panel { border-radius: var(--lk-r) !important; } ${SH} #app { gap: var(--lk-g); padding: var(--lk-g); box-sizing: border-box; }
${NA}, ${NA} body { background: var(--bg) !important; } ${NA} body::before, ${NA} body::after, ${NA} #ambient { display: none !important; }
${scope(NA, PN)} { background: var(--panel-solid) !important; background-image: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; border: 0 !important; }
${NA} #main { background-image: linear-gradient(to bottom, color-mix(in srgb, var(--accent) 14%, transparent) 0, transparent 380px) !important; }
${NA} .tb-search, ${NA} .pillg { background: color-mix(in srgb, var(--panel-solid) 82%, var(--text) 6%) !important; border: 0 !important; }
${SH} .hm-h h2, ${SH} .wv-t span, ${SH} .wv-t b { font-family: var(--disp, var(--font)); }
${SH}:not([data-look="wave"]) .hm-h .hm-i { display: none; }
${SH} .hm-h { margin: 36px 0 16px; } ${SH} .rs-h { margin: 36px 0 16px; align-items: baseline; } ${SH} .rs-h h2 { font-family: var(--disp, var(--font)); font-size: 28px; letter-spacing: -.6px; line-height: 1.1; }
${L('wave')} .rs-h h2 { font-size: 38px; letter-spacing: -1.2px; } ${L('pressage')} .rs-h h2 { font-size: 38px !important; }
${SH} .rs-t { background: var(--hover); border: 0; } ${SH} .rs-t:hover { background: color-mix(in srgb, var(--text) 12%, transparent); }
${SH} .rs-n { font-size: 14px; } ${SH} .rs-s { font-size: 12.5px; opacity: 1; color: var(--muted); }
${SH} .rs-clear { font-size: 13.5px; font-weight: 600; padding: 6px 10px; border-radius: 8px; } ${SH} .rs-clear:hover { background: var(--hover); text-decoration: none; }
${SH} .rs-clear { color: var(--muted); } ${SH} .rs-clear:hover { color: var(--text); }
${L('wave')} .rs-h h2 { font-weight: 700; }
${L('pressage')} .rs-h h2 { font-weight: 400; font-size: 30px; } ${SH} .hm-h h2 { font-size: 28px; letter-spacing: -.6px; line-height: 1.1; }
${L('pressage')} .hm-h h2 { font-size: 34px; letter-spacing: -.5px; } ${L('hifi')} .hm-h h2 { font-size: 30px; } ${L('neon')} .hm-h h2 { font-size: 30px; }
${SH} .hm-h h2 .hl { color: var(--accent); }
${SH} .nav { border-radius: calc(var(--lk-r) * .6); } ${SH} .nav.active { background: color-mix(in srgb, var(--accent) 20%, transparent); color: var(--accent); }
${SH} .play-btn { background: var(--accent) !important; } ${SH} #player .play-btn { color: var(--accent-text) !important; }
${SH} input[type=range]::-webkit-slider-runnable-track { background: linear-gradient(to right, var(--accent) var(--fill, 0%), color-mix(in srgb, var(--text) 20%, transparent) var(--fill, 0%)); }
${SH} input[type=range]::-webkit-slider-thumb { background: var(--accent); }
`;
  for (const k of LOOKS) {
    if (!k.d) continue;
    const q = `html[data-look="${k.id}"]`;
    css += `${q} { --lk-r: ${k.r}px; --lk-g: ${k.g}px; }\n`;
    css += `${q}:not([data-theme="clair"]) { --bg: ${k.d.bg}; --panel-solid: ${k.d.pn}; --text: ${k.d.tx}; --muted: ${k.d.mu}; --accent: ${k.d.ac}; --accent-text: ${k.d.at}; --ac2: ${k.d.ac2 || k.d.tx}; --hover: ${k.light ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.07)'}; --border: ${k.light ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'}; }\n`;
    css += `${q}[data-theme="clair"] { --accent: ${k.l.ac}; --accent-text: ${k.l.at}; }\n`;
  }
  // ---- Vague : panneaux flottants arrondis, bandeau en trame de points ----
  css += `
${L('wave')} { --disp: "Archivo", system-ui, sans-serif; --mixf: "Archivo"; } ${L('wave')} .wv-t b { font-stretch: 125%; } ${L('wave')} .hm-h h2 { font-family: "Archivo", system-ui, sans-serif; }
${L('wave')} #player { border-radius: 30px !important; } ${L('wave')} .hm-cover, ${L('wave')} .hm-dmc { border-radius: 18px; }
${L('wave')} .play-btn { width: 52px; height: 52px; box-shadow: 0 8px 22px -6px color-mix(in srgb, var(--accent) 55%, transparent); }
${L('wave')} .hm-album:hover .hm-cover { box-shadow: 0 14px 30px -10px color-mix(in srgb, var(--accent) 45%, #000); }
`;
  // ---- Pressage : pochettes d'albums = disques vinyle, titres en italique serif ----
  css += `
${L('pressage')} { --disp: "Instrument Serif", Georgia, serif; --mixf: "Instrument Serif"; }
${L('pressage')} .wv-t span, ${L('pressage')} .wv-t b, ${L('pressage')} .hm-h h2 { font-weight: 400; } ${L('pressage')} .wv-t b { letter-spacing: -3px; } ${L('pressage')} .hm-h h2 { font-size: 38px; letter-spacing: -.5px; }
${L('pressage')} .wv-t b { color: var(--accent); letter-spacing: -4px; } ${L('pressage')} .hm-h h2 .hl { color: var(--accent); }
${L('pressage')} .hm-album .hm-cover { border-radius: 50%; position: relative; box-shadow: 0 10px 24px -8px #000; transition: transform .6s cubic-bezier(.2,.7,.2,1), box-shadow .3s; }
${L('pressage')} .hm-album .hm-cover::before { content: ''; position: absolute; inset: 0; border-radius: 50%;
  background: repeating-radial-gradient(circle, rgba(0,0,0,0) 0 2px, rgba(0,0,0,.2) 2px 3px), conic-gradient(from 25deg, rgba(255,255,255,.16), transparent 22%, rgba(255,255,255,.1) 50%, transparent 72%, rgba(255,255,255,.16)); }
${L('pressage')} .hm-album .hm-cover::after { content: ''; position: absolute; left: 50%; top: 50%; width: 27%; height: 27%; transform: translate(-50%, -50%); border-radius: 50%;
  background: radial-gradient(circle, #0a0e14 0 6%, var(--accent) 7% 100%); box-shadow: 0 0 0 3px rgba(0,0,0,.45); }
${L('pressage')} .hm-album:hover .hm-cover { transform: rotate(24deg) translateY(-3px); }
${L('pressage')} .hm-dmc { border-radius: 3px; box-shadow: 0 16px 30px -14px #000, inset 0 0 0 1px rgba(255,255,255,.08); }
${L('pressage')} .hm-trow.playing .hm-img, ${L('pressage')} .plp-track.playing .t-img { box-shadow: 0 0 0 2px var(--accent); }
`;
  // ---- Hi-Fi : façade de platine, bouton rotatif, barre à LED ----
  css += `
${L('hifi')} { --disp: "Big Shoulders Display", sans-serif; --mixf: "Big Shoulders Display"; }
${L('hifi')} .wv-t span, ${L('hifi')} .wv-t b, ${L('hifi')} .hm-h h2 { font-variation-settings: "wdth" 72; font-stretch: 72%; font-weight: 700; letter-spacing: 0; }
${L('hifi')} .wv-t b { color: var(--accent); text-shadow: 0 0 26px color-mix(in srgb, var(--accent) 55%, transparent); letter-spacing: -1px; }
${scope(L('hifi'), PN)} { box-shadow: inset 0 1px 0 rgba(255,255,255,.08), inset 0 0 0 1px rgba(255,255,255,.035), 0 1px 0 #000 !important; background-image: linear-gradient(180deg, rgba(255,255,255,.025), transparent 40%) !important; }
${L('hifi')} .hm-cover, ${L('hifi')} .hm-dmc { border-radius: 4px; box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 8px 16px -8px #000; }
${L('hifi')} #player .play-btn { width: 58px; height: 58px; color: var(--accent) !important; background: radial-gradient(circle at 34% 28%, #55555a, #1c1c1e 72%) !important;
  box-shadow: 0 0 0 3px #0b0b0c, 0 0 0 4.5px var(--accent), 0 0 20px color-mix(in srgb, var(--accent) 45%, transparent), inset 0 1px 0 rgba(255,255,255,.22) !important; }
${L('hifi')} input[type=range]::-webkit-slider-runnable-track { height: 8px; border-radius: 1px;
  background: repeating-linear-gradient(90deg, transparent 0 5px, var(--panel-solid) 5px 7px), linear-gradient(to right, var(--accent) var(--fill, 0%), color-mix(in srgb, var(--text) 16%, transparent) var(--fill, 0%)); }
${L('hifi')} input[type=range]::-webkit-slider-thumb { border-radius: 1px; width: 6px; height: 16px; margin-top: -4px; opacity: 1; }
${L('hifi')} .wv-play, ${L('hifi')} .wv-cfg, ${L('hifi')} .wv-opts button { border-radius: 4px; }
`;
  // ---- Néon : synthwave, lueur, italique lourd ----
  css += `
${L('neon')} { --disp: "Unbounded", sans-serif; --mixf: "Unbounded"; }
${L('neon')} .wv-t span, ${L('neon')} .wv-t b, ${L('neon')} .hm-h h2 { font-weight: 800; letter-spacing: -1px; } ${L('neon')} .wv-t b { letter-spacing: -4px; }
${L('neon')} .wv-t span { color: var(--ac2); text-shadow: 0 0 18px color-mix(in srgb, var(--ac2) 55%, transparent); }
${L('neon')} .wv-t b { color: #fff; text-shadow: 0 0 2px #fff, 0 0 26px var(--accent), 0 0 60px color-mix(in srgb, var(--accent) 60%, transparent); }
${scope(L('neon'), PN)} { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 34%, transparent), 0 0 34px -12px var(--accent) !important; }
${L('neon')} #main { background-image: linear-gradient(to bottom, color-mix(in srgb, var(--accent) 16%, transparent) 0, transparent 220px), radial-gradient(600px 260px at 85% 0, color-mix(in srgb, var(--ac2) 14%, transparent), transparent 70%) !important; }
${L('neon')} .play-btn { background: linear-gradient(135deg, var(--accent), var(--ac2)) !important; box-shadow: 0 0 22px -2px var(--accent); }
${L('neon')} .wv-play { background: linear-gradient(135deg, var(--accent), var(--ac2)); color: #14031a; box-shadow: 0 0 24px -4px var(--accent); }
${L('neon')} .hm-dmc, ${L('neon')} .hm-cover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent), 0 0 24px -8px var(--accent); }
${L('neon')} input[type=range]::-webkit-slider-runnable-track { background: linear-gradient(to right, var(--accent), var(--ac2) var(--fill, 0%), color-mix(in srgb, var(--text) 18%, transparent) var(--fill, 0%)); box-shadow: 0 0 10px -2px var(--accent); }
`;
  // ---- Édition : affiche suisse / brutaliste, papier clair, aplats d'encre et ombres franches ----
  css += `
`;
  // ---- Glyphe : matrice de caractères blancs et bleus sur noir (remplace Édition) ----
  css += `
${L('glyphe')} { --disp: "Bricolage Grotesque", sans-serif; --mixf: "Cascadia Mono", Consolas, monospace; --glyf: "Cascadia Mono", Consolas, monospace; }
${scope(L('glyphe'), PN)} { box-shadow: inset 0 0 0 1px rgba(255,255,255,.06) !important; }
${L('glyphe')} #main { background-image: radial-gradient(circle, rgba(255,255,255,.07) 1px, transparent 1.3px) !important; background-size: 14px 14px !important; }
${L('glyphe')} .wv-t span, ${L('glyphe')} .wv-t b, ${L('glyphe')} .hm-h h2 { font-weight: 800; }
${L('glyphe')} .wv-t span { color: var(--text); } ${L('glyphe')} .wv-t b { color: var(--text); letter-spacing: -4px; }
${L('glyphe')} .hm-h h2 .hl, ${L('glyphe')} .rs-h h2 .hl { color: var(--accent); }
${L('glyphe')} .wv-play { background: var(--accent); color: #fff; border-radius: 6px; } ${L('glyphe')} .wv-cfg, ${L('glyphe')} .wv-opts button { border-radius: 6px; }
${L('glyphe')} .hm-cover, ${L('glyphe')} .hm-dmc, ${L('glyphe')} .lib-cover { border-radius: 4px; box-shadow: 0 0 0 1px rgba(255,255,255,.08); }
${L('glyphe')} .hm-tracks { background: transparent !important; }
${L('glyphe')} .ph-cover, ${L('glyphe')} .plp-cover, ${L('glyphe')} .lv-cover.big:not(.round) { border-radius: 4px; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 24px 40px -18px #000; }
${L('glyphe')} .ph-kind, ${L('glyphe')} .lv-head .mut:first-child { font-family: var(--glyf); color: var(--accent); letter-spacing: 0; }
${L('glyphe')} .ph-kind::before, ${L('glyphe')} .lv-head .mut:first-child::before { content: '> '; }
${L('glyphe')} .ph-meta, ${L('glyphe')} .track .t-dur, ${L('glyphe')} .plp-track .t-dur, ${L('glyphe')} .lv-d, ${L('glyphe')} #t-cur, ${L('glyphe')} #t-dur { font-family: var(--glyf); font-size: 12.5px; font-variant-numeric: tabular-nums; }
${L('glyphe')} .track-head, ${L('glyphe')} .plp-hrow { font-family: var(--glyf); font-weight: 400 !important; }
${L('glyphe')} .play-btn { border-radius: 8px !important; }
${L('glyphe')} input[type=range]::-webkit-slider-runnable-track { height: 6px; border-radius: 0;
  background: linear-gradient(to right, var(--accent) var(--fill, 0%), rgba(255,255,255,.14) var(--fill, 0%)); }
${L('glyphe')} input[type=range]::-webkit-slider-thumb { border-radius: 0; width: 6px; height: 14px; margin-top: -4px; opacity: 1; background: #fff; }
${L('glyphe')} #np-art { border-radius: 4px; }
`;
  // ---- Pages de détail (playlist, titres aimés, mix, album) : hiérarchie commune à tous les styles ----
  // pochette 232 px, intitulé en minuscules (pas de petites capitales), titre dans la police d'affichage du style,
  // en-tête de liste lisible, titres aimés aux couleurs du style (plus de violet fixe)
  css += `
${SH} .page-head, ${SH} .plp-head, ${SH} .lv-head { gap: 28px; margin: 8px 0 22px; align-items: flex-end; }
${SH} .ph-cover, ${SH} .plp-cover, ${SH} .lv-cover.big { width: 232px; height: 232px; border-radius: calc(var(--lk-r) * .55); } ${SH} .lv-cover.big.round { border-radius: 50%; }
${SH} .lv-head h1 { font-family: var(--disp, var(--font)); font-size: clamp(40px, 4.6vw, 68px); letter-spacing: -1.5px; line-height: 1; margin: 6px 0 14px; } ${SH} .lv-head .mut:first-child { font-size: 13px; font-weight: 600; }
${SH} .ph-kind { text-transform: none; letter-spacing: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
${SH} .ph-info h1 { font-family: var(--disp, var(--font)); font-size: clamp(40px, 4.6vw, 68px); letter-spacing: -1.5px; line-height: 1; margin: 6px 0 14px; }
${SH} .plp-title { font-family: var(--disp, var(--font)); letter-spacing: -1.5px; line-height: 1.02; }
${SH} .ph-meta { font-size: 14px; }
${SH} .track-head, ${SH} .plp-hrow { text-transform: none !important; letter-spacing: 0 !important; font-size: 12.5px; font-weight: 600; }
${SH} .track, ${SH} .plp-track { border-radius: calc(var(--lk-r) * .4); }
${SH} .ph-cover.liked, ${SH} .lib-cover.liked, ${SH} .nav .pl-cover.liked {
  background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 30%, #000)) !important; color: var(--accent-text) !important; }
${SH} .ph-cover.liked svg, ${SH} .lib-cover.liked svg, ${SH} .nav .pl-cover.liked svg { fill: var(--accent-text) !important; stroke: var(--accent-text) !important; color: var(--accent-text) !important; }
${SH} .ph-cover.hm-dmc { width: 232px; height: 232px; } ${SH} .ph-cover.hm-dmc .hm-mixn { font-size: 50px; left: 16px; right: 16px; bottom: 12px; } ${SH} .ph-cover.hm-dmc .hm-lg { width: 26px; left: 16px; top: 15px; }
${L('wave')} .ph-info h1, ${L('wave')} .lv-head h1 { font-weight: 900; letter-spacing: -2.5px; }
${L('wave')} .ph-cover, ${L('wave')} .plp-cover, ${L('wave')} .lv-cover.big:not(.round) { border-radius: 14px; box-shadow: 0 24px 50px -18px rgba(0,0,0,.8); }
/* Pressage : la pochette est une pochette de disque, le vinyle dépasse sur la droite */
${L('pressage')} .page-head, ${L('pressage')} .plp-head, ${L('pressage')} .lv-head:has(.lv-cover.big:not(.round)) { position: relative; }
${L('pressage')} .page-head::before, ${L('pressage')} .plp-head::before, ${L('pressage')} .lv-head:has(.lv-cover.big:not(.round))::before { content: ''; position: absolute; left: 118px; bottom: 9px; width: 214px; height: 214px; border-radius: 50%; z-index: 0;
  background: radial-gradient(circle, #0a0e14 0 3%, var(--accent) 3.5% 25%, transparent 25.5%), repeating-radial-gradient(circle, #111 0 1.5px, #1b1b1b 1.5px 3px);
  box-shadow: 0 16px 34px -12px #000; transition: transform .6s cubic-bezier(.2,.7,.2,1); }
${L('pressage')} .page-head:hover::before, ${L('pressage')} .plp-head:hover::before, ${L('pressage')} .lv-head:hover::before { transform: translateX(26px) rotate(40deg); }
${L('pressage')} .ph-cover, ${L('pressage')} .plp-cover, ${L('pressage')} .lv-cover.big:not(.round) { position: relative; z-index: 1; background-color: #18212d; border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), 10px 0 24px -10px #000; }
${L('pressage')} .ph-info, ${L('pressage')} .plp-info, ${L('pressage')} .lv-head:has(.lv-cover.big:not(.round)) > div:last-child { position: relative; z-index: 1; margin-left: 118px; }
${L('pressage')} .ph-info h1, ${L('pressage')} .plp-title, ${L('pressage')} .lv-head h1 { font-weight: 400; letter-spacing: -1px; }
${L('pressage')} .ph-kind { font-family: var(--disp); font-size: 17px; color: var(--accent); }
/* Hi-Fi : pochette encadrée comme un écran, titre étroit, en-tête de liste en afficheur */
${L('hifi')} .ph-cover, ${L('hifi')} .plp-cover, ${L('hifi')} .lv-cover.big { border-radius: 4px; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 0 0 7px #0e0e0f, 0 0 0 8px rgba(255,255,255,.06), 0 20px 40px -16px #000; }
${L('hifi')} .ph-info h1, ${L('hifi')} .plp-title, ${L('hifi')} .lv-head h1 { font-stretch: 72%; font-variation-settings: "wdth" 72; font-weight: 700; letter-spacing: 0; }
${L('hifi')} .ph-meta, ${L('hifi')} .track .t-dur, ${L('hifi')} .plp-track .t-dur { font-variant-numeric: tabular-nums; color: var(--accent); }
/* Néon : pochette lumineuse, titre italique avec halo */
${L('neon')} .ph-cover, ${L('neon')} .plp-cover, ${L('neon')} .lv-cover.big { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent), 0 0 40px -6px var(--accent), 0 0 80px -30px var(--ac2); }
${L('neon')} .ph-info h1, ${L('neon')} .plp-title, ${L('neon')} .lv-head h1 { font-weight: 800; text-shadow: 0 0 22px color-mix(in srgb, var(--accent) 55%, transparent); }
${L('neon')} .ph-kind { color: var(--ac2); }
/* Édition : cadre noir et ombre franche, titre noir massif, lignes séparées par des filets */
`;
  // ---- Bibliothèque et lecteur : les mêmes règles que l'accueil, style par style ----
  css += `
${SH} .ph-cover.liked svg, ${SH} .lib-cover.liked svg { width: 32% !important; height: 32% !important; }
${SH} .lib-top h1 { font-family: var(--disp, var(--font)); letter-spacing: -1px; }
${L('wave')} .lib-cover { border-radius: 12px; } ${L('wave')} .lib-card:hover .lib-cover { box-shadow: 0 14px 30px -12px rgba(0,0,0,.8); }
${L('wave')} #player .play-btn { width: 50px; height: 50px; }
${L('pressage')} .lib-cover { border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07), 0 12px 22px -12px #000; }
${L('pressage')} .lib-top h1 { font-weight: 400; font-size: 34px; }
${L('pressage')} #np-art { border-radius: 50%; animation: lk-spin 6s linear infinite; animation-play-state: paused; box-shadow: 0 0 0 2px #0a0e14, 0 0 0 3px color-mix(in srgb, var(--accent) 60%, transparent); }
${L('pressage')} body.is-playing #np-art { animation-play-state: running; }
@keyframes lk-spin { to { transform: rotate(360deg); } }
${L('hifi')} .lib-cover { border-radius: 4px; box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 0 0 5px #0e0e0f; }
${L('hifi')} #t-cur, ${L('hifi')} #t-dur { font-variant-numeric: tabular-nums; color: var(--accent); font-family: var(--disp); font-size: 14px; font-weight: 600; }
${L('neon')} .lib-cover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent); } ${L('neon')} .lib-card:hover .lib-cover { box-shadow: 0 0 0 1px var(--accent), 0 0 26px -6px var(--accent); }
${L('neon')} #np-art { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent), 0 0 20px -6px var(--accent); }
@media (prefers-reduced-motion: reduce) { ${L('pressage')} #np-art { animation: none; } }
`;
  // ---- Réglages : cartes d'aperçu ----
  css += `
.lk-h { margin: 22px 2px 10px; font-size: 13px; font-weight: 700; color: var(--muted); }
.lk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.lk-c { display: flex; flex-direction: column; gap: 8px; text-align: left; border-radius: 14px; padding: 6px 6px 10px; border: 2px solid transparent; font-size: 13px; font-weight: 600; transition: border-color .15s, background .15s; }
.lk-c:hover { background: var(--hover); } .lk-c.on { border-color: var(--accent); }
.lk-c span { padding: 0 4px; }
.lk-p { position: relative; height: 92px; border-radius: 9px; overflow: hidden; display: grid; grid-template-columns: 20% 1fr; gap: 4px; padding: 5px; background: var(--b); }
.lk-p i { display: block; background: var(--pn); border-radius: var(--lr); }
.lk-p .mo { position: absolute; right: 12px; top: 12px; width: 34px; height: 34px; }
.lk-p .mo-dots { border-radius: 50%; background: radial-gradient(circle, var(--ac) 1.4px, transparent 1.6px) 0 0 / 5px 5px; -webkit-mask-image: radial-gradient(circle, #000 35%, transparent 72%); mask-image: radial-gradient(circle, #000 35%, transparent 72%); width: 44px; height: 44px; }
.lk-p .mo-disc { border-radius: 50%; background: repeating-radial-gradient(circle, #0003 0 1px, transparent 1px 3px), #1d2733; box-shadow: inset 0 0 0 1px #fff2; } .lk-p .mo-disc::after { content: ''; position: absolute; inset: 11px; border-radius: 50%; background: var(--ac); }
.lk-p .mo-bars { background: repeating-linear-gradient(90deg, var(--ac) 0 4px, transparent 4px 7px); -webkit-mask-image: linear-gradient(0deg, #000 30%, transparent 30% 38%, #000 38% 62%, transparent 62% 70%, #000 70%); height: 30px; width: 44px; }
.lk-p .mo-sun { border-radius: 50% 50% 0 0; height: 20px; top: 16px; background: linear-gradient(180deg, #ff3ea5, #ff9a3c); box-shadow: 0 8px 0 -6px #29e7ff, 0 16px 0 -7px #29e7ff55; }
.lk-p .mo-glyph { width: 46px; height: 30px; border-radius: 0; background: radial-gradient(circle, #ffffffb0 1.2px, transparent 1.5px) 0 0 / 6px 6px; -webkit-mask-image: radial-gradient(ellipse 50% 46% at 50% 50%, #000 70%, transparent 72%); mask-image: radial-gradient(ellipse 50% 46% at 50% 50%, #000 70%, transparent 72%); }
.lk-p .mo-glyph::after { content: ''; position: absolute; left: 17px; top: 9px; width: 12px; height: 12px; border-radius: 50%; background: var(--ac); }
.lk-p .mo-block { border-radius: 0; background: var(--ac); border: 2px solid #0a0a0c; box-shadow: 4px 4px 0 #0a0a0c; width: 28px; height: 28px; }
.lk-sw { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.lk-sw button { width: 30px; height: 30px; border-radius: 50%; background: var(--c); box-shadow: inset 0 0 0 2px #0003; } .lk-sw button.on { outline: 2px solid var(--text); outline-offset: 3px; }
.lk-sw button.def { background: conic-gradient(#ff5c5c, #f2c14e, #7ee2a8, #4cc9f0, #9d7cff, #ff7ac6, #ff5c5c); }
.lk-seg { display: inline-flex; gap: 6px; }
.lk-seg button { padding: 8px 16px; border-radius: 10px; font-weight: 600; font-size: 13px; background: color-mix(in srgb, var(--text) 9%, transparent); color: var(--muted); }
.lk-seg button.on { background: var(--text); color: var(--bg); }
`;
  const el = document.createElement('style'); el.id = 'looks-css'; el.textContent = css; document.head.appendChild(el);

  // ---------- application (style + accent) ----------
  const lum = (h) => { const n = parseInt(h.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const apply = () => {
    const root = document.documentElement, set = S.settings || {};
    if (set.look === 'edition') set.look = 'glyphe';
    root.dataset.look = byId(set.look || 'sonora').id;
    if (/^#[0-9a-f]{6}$/i.test(set.lookAccent || '')) { root.style.setProperty('--accent', set.lookAccent); root.style.setProperty('--accent-text', lum(set.lookAccent) > 0.45 ? '#0a0a0a' : '#ffffff'); }
    else { root.style.removeProperty('--accent'); root.style.removeProperty('--accent-text'); }
  };
  apply();
  try { const _as = applySettings; applySettings = function () { const r = _as.apply(this, arguments); apply(); return r; }; } catch (e) { /* ignoré */ }

  // ---------- partie « Style » des paramètres ----------
  const prev = (k) => {
    const d = k.d || { bg: '#0b0b10', pn: '#101016', ac: '#b5476f' };
    return `<div class="lk-p" style="--b:${d.bg};--pn:${d.pn};--ac:${d.ac};--lr:${Math.min(k.r === undefined ? 4 : k.r, 9)}px"><i></i><i></i><b class="mo mo-${k.mo}"></b></div>`;
  };
  function html() {
    const set = S.settings || {}, cur = set.look || 'sonora', dots = set.mixDots !== false, acc = set.lookAccent || '';
    return '<div class="lk-root"><div class="lk-h">Style</div><div class="lk-grid">' +
      LOOKS.map((k) => `<button class="lk-c ${k.id === cur ? 'on' : ''}" data-lk="${k.id}" aria-pressed="${k.id === cur}">${prev(k)}<span>${k.n}</span></button>`).join('') + '</div>' +
      '<div class="lk-h">Couleur d’accent</div><div class="lk-sw"><button class="def ' + (acc ? '' : 'on') + '" data-lkacc="" title="Celle du style"></button>' +
      SWATCH.map((c) => `<button class="${acc === c ? 'on' : ''}" style="--c:${c}" data-lkacc="${c}" title="${c}"></button>`).join('') + '</div>' +
      '<div class="lk-h">Pochettes des mixes</div><div class="lk-seg"><button class="' + (dots ? 'on' : '') + '" data-lkdots="1">Points</button><button class="' + (dots ? '' : 'on') + '" data-lkdots="0">Mosaïque</button></div></div>';
  }
  const save = () => { try { persist(); } catch (e) { /* ignoré */ } };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lk]'), d = e.target.closest('[data-lkdots]'), a = e.target.closest('[data-lkacc]');
    if (!b && !d && !a) return;
    if (b) { S.settings.look = b.dataset.lk; apply(); document.dispatchEvent(new Event('sonora:hist')); }   // pochettes redessinées dans le nouveau style
    else if (a) { S.settings.lookAccent = a.dataset.lkacc || null; apply(); document.dispatchEvent(new Event('sonora:hist')); }
    else { S.settings.mixDots = d.dataset.lkdots === '1'; document.dispatchEvent(new Event('sonora:hist')); }   // l'accueil se redessine
    save();
    const r = document.querySelector('.lk-root'); if (r) r.outerHTML = html();
  });
  window.sonoraLooks = { html, apply, LOOKS };
})();
