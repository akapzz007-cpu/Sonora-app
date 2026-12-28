// Sonora — panneau « profil » : s'ouvre avec la bulle de compte en bas à gauche.
// Écoutes récentes, artistes et titres les plus écoutés (semaine / mois / depuis toujours), temps d'écoute, playlists.
// Les statistiques sont calculées sur cet ordinateur : chaque titre écouté au moins 30 s (ou la moitié d'un titre court) compte pour une écoute.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;

  // ================= compteur d'écoutes =================
  const KEY = 'sonora.plays';
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const PL = Object.assign({ tr: {}, ev: {}, last: {} }, load(KEY, {}) || {});
  const keyOf = (t) => { try { return tkey(t); } catch (e) { return (t.title + '|' + t.artist).toLowerCase(); } };
  const snap = (t) => ({ id: t.id, title: t.title, artist: t.artist, album: t.album, image: t.image, duration: t.duration, src: t.src, videoId: t.videoId, source: t.source, path: t.path });
  // premier lancement : on part des titres déjà écoutés (une écoute chacun)
  if (!Object.keys(PL.ev).length && S.recent && S.recent.length) {
    const d = today(); S.recent.forEach((t) => { const k = keyOf(t); PL.tr[k] = snap(t); PL.ev[k + '|' + d] = [0, 1]; });
  }
  let dirty = false;
  const save = () => {
    if (!dirty) return; dirty = false;
    const keys = Object.keys(PL.ev);                                       // on garde un an d'historique au plus
    if (keys.length > 6000) { const lim = today() - 365; keys.forEach((k) => { if (+k.split('|').pop() < lim) delete PL.ev[k]; }); }
    try { store(KEY, PL); } catch (e) { /* ignoré */ }
  };
  let curK = '', acc = 0, counted = false, lastPos = 0;
  setInterval(() => {
    const t = S.queue && S.queue[S.qi]; if (!t) return;
    let playing = false; try { playing = !isPaused(); } catch (e) { /* ignoré */ }
    let pos = 0; try { pos = curTime(); } catch (e) { /* ignoré */ }
    const k = keyOf(t);
    if (k !== curK || pos < lastPos - 3) { curK = k; acc = 0; counted = false; }   // nouveau titre ou titre relancé depuis le début
    lastPos = pos;
    if (!playing) return;
    acc += 1;
    const ek = k + '|' + today(), e = PL.ev[ek] || (PL.ev[ek] = [0, 0]);
    e[0] += 1; PL.tr[k] = snap(t); PL.last[k] = Date.now(); dirty = true;
    const need = Math.min(30, Math.max(10, (t.duration || 60) / 2));
    if (!counted && acc >= need) { counted = true; e[1] += 1; }
  }, 1000);
  setInterval(save, 15000);
  window.addEventListener('beforeunload', save);

  // ================= calculs =================
  const PER = { week: ['Semaine', 7], month: ['Mois', 30], all: ['Toujours', 1e6] };
  let per = (S.settings && S.settings.profPer) || 'month', perOpen = false;
  const mainArtist = (a) => String(a || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\/)\s*/i)[0].trim();
  function stats(p) {
    const from = today() - PER[p][1] + 1, tracks = new Map(), artists = new Map(); let secs = 0, plays = 0;
    for (const [ek, [s, n]] of Object.entries(PL.ev)) {
      const i = ek.lastIndexOf('|'), k = ek.slice(0, i), d = +ek.slice(i + 1); if (d < from) continue;
      const t = PL.tr[k]; if (!t) continue;
      secs += s; plays += n;
      const x = tracks.get(k) || { t, n: 0, s: 0 }; x.n += n; x.s += s; tracks.set(k, x);
      const an = mainArtist(t.artist); if (!an) continue;
      const y = artists.get(an.toLowerCase()) || { name: an, n: 0, s: 0, img: t.image }; y.n += n; y.s += s; artists.set(an.toLowerCase(), y);
    }
    const by = (a, b) => b.n - a.n || b.s - a.s;
    return { secs, plays, tracks: [...tracks.values()].filter((x) => x.n || x.s > 20).sort(by), artists: [...artists.values()].filter((x) => x.n || x.s > 20).sort(by) };
  }
  const dur = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
  const ago = (ts) => {
    if (!ts) return ''; const m = Math.round((Date.now() - ts) / 60000);
    if (m < 2) return 'à l’instant'; if (m < 60) return `il y a ${m} min`; const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`;
    const d = Math.round(h / 24); return d === 1 ? 'hier' : `il y a ${d} j`;
  };

  // ================= panneau =================
  // ================= typos du profil (pseudo et bio, choisies séparément) =================
  // b: proposée aussi pour la bio (typos lisibles) ; g: police Google chargée en ligne (gardée ensuite en cache)
  const PF_LIST = [
    { id: '', label: 'Sonora', fam: '', w: 0, b: 1 },
    { id: 'orb', label: 'Orbitron', fam: "'Orbitron'", w: 800, ls: '0.02em', g: 'Orbitron:wght@500;800', b: 1, bw: 500 },
    { id: 'mic', label: 'Michroma', fam: "'Michroma'", w: 400, ls: '0', g: 'Michroma', b: 1 },
    { id: 'zen', label: 'Zen Dots', fam: "'Zen Dots'", w: 400, ls: '0', g: 'Zen+Dots' },
    { id: 'aud', label: 'Audiowide', fam: "'Audiowide'", w: 400, ls: '0', g: 'Audiowide', b: 1 },
    { id: 'unb', label: 'Unbounded', fam: "'Unbounded'", w: 800, ls: '-0.04em', b: 1, bw: 400 },
    { id: 'sil', label: 'Silkscreen', fam: "'Silkscreen'", w: 700, ls: '0', g: 'Silkscreen:wght@400;700', b: 1, bw: 400 },
    { id: 'p2p', label: 'Press Start', fam: "'Press Start 2P'", w: 400, ls: '0', g: 'Press+Start+2P' },
    { id: 'mmd', label: 'Major Mono', fam: "'Major Mono Display'", w: 400, ls: '0', g: 'Major+Mono+Display', b: 1 },
    { id: 'mono', label: 'Mono', fam: "'PF Anonymous'", w: 400, ls: '-0.02em', b: 1, bw: 400 },
    { id: 'mtn', label: 'Monoton', fam: "'Monoton'", w: 400, ls: '0.02em', g: 'Monoton' },
    { id: 'tlt', label: 'Tilt Prism', fam: "'Tilt Prism'", w: 400, ls: '0', g: 'Tilt+Prism' },
    { id: 'bng', label: 'Bungee', fam: "'Bungee'", w: 400, ls: '0', g: 'Bungee' },
    { id: 'rmo', label: 'Rubik Mono', fam: "'Rubik Mono One'", w: 400, ls: '-0.02em', g: 'Rubik+Mono+One' },
    { id: 'gli', label: 'Glitch', fam: "'Rubik Glitch'", w: 400, ls: '0', g: 'Rubik+Glitch' },
    { id: 'cli', label: 'Climate Crisis', fam: "'Climate Crisis'", w: 400, ls: '-0.02em', g: 'Climate+Crisis' },
    { id: 'dlg', label: 'Dela Gothic', fam: "'Dela Gothic One'", w: 400, ls: '0', g: 'Dela+Gothic+One' },
    { id: 'syn', label: 'Syne', fam: "'Syne'", w: 800, ls: '-0.03em', g: 'Syne:wght@500;800', b: 1, bw: 500 },
    { id: 'ant', label: 'Anton', fam: "'PF Anton'", w: 400, ls: '0.01em' },
    { id: 'bsd', label: 'Big Shoulders', fam: "'Big Shoulders Display'", w: 900, ls: '0' },
    { id: 'ins', label: 'Instrument Serif', fam: "'Instrument Serif'", w: 400, ls: '-0.01em', b: 1, bw: 400 },
    { id: 'pfd', label: 'Playfair Italic', fam: "'Playfair Display'", w: 900, ls: '-0.02em', st: 'italic', g: 'Playfair+Display:ital,wght@1,500;1,900', b: 1, bw: 500 },
    { id: 'abf', label: 'Abril Fatface', fam: "'Abril Fatface'", w: 400, ls: '0', g: 'Abril+Fatface' },
    { id: 'unf', label: 'Gothique', fam: "'UnifrakturMaguntia'", w: 400, ls: '0', g: 'UnifrakturMaguntia' },
    { id: 'shr', label: 'Shrikhand', fam: "'Shrikhand'", w: 400, ls: '0', g: 'Shrikhand' },
    { id: 'pac', label: 'Pacifico', fam: "'Pacifico'", w: 400, ls: '0', g: 'Pacifico', b: 1 },
    { id: 'mrk', label: 'Marqueur', fam: "'Permanent Marker'", w: 400, ls: '0', g: 'Permanent+Marker', b: 1 },
    { id: 'com', label: 'Comic', fam: "'PF Comic'", w: 700, ls: '-0.02em', b: 1, bw: 700 }
  ];
  // une seule feuille Google pour toutes ces typos : seuls les fichiers des typos vraiment affichées sont téléchargés
  const PF_GURL = 'https://fonts.googleapis.com/css2?' + PF_LIST.filter((f) => f.g).map((f) => 'family=' + f.g).join('&') + '&display=swap';
  function pfLoad() { if (document.getElementById('pf-gfonts')) return; const l = document.createElement('link'); l.id = 'pf-gfonts'; l.rel = 'stylesheet'; l.href = PF_GURL; document.head.appendChild(l); }
  const PF_FACES = [['PF Anton', 'anton', '400'], ['PF Archivo Black', 'archivoblack', '400'], ['PF Lora', 'lora', '400 700'], ['PF Montserrat', 'montserrat', '100 900'], ['PF Poppins', 'poppins-400', '400'], ['PF Poppins', 'poppins-700', '700'], ['PF DM Sans', 'dmsans', '100 1000'], ['PF Crimson', 'crimson', '400'], ['PF Anonymous', 'anonymous', '400'], ['PF Comic', 'comic', '700']]
    .map(([f, file, w]) => `@font-face{font-family:"${f}";src:url(fonts/pf-${file}.woff) format("woff");font-weight:${w};font-display:swap}`).join('\n') +
    '\n@font-face{font-family:"Unbounded";src:url(fonts/unbounded-latin.woff2) format("woff2");font-weight:200 900;font-display:swap}' +
    '\n@font-face{font-family:"Big Shoulders Display";src:url(fonts/big-shoulders-display-latin.woff2) format("woff2");font-weight:100 900;font-display:swap}' +
    '\n@font-face{font-family:"Bricolage Grotesque";src:url(fonts/bricolage-grotesque-latin.woff2) format("woff2");font-weight:200 800;font-display:swap}' +
    '\n@font-face{font-family:"Instrument Serif";src:url(fonts/instrument-serif-400-latin.woff2) format("woff2");font-weight:400;font-display:swap}';
  const PFS = {
    list: PF_LIST,
    get() { try { const v = JSON.parse(localStorage.getItem('sonora.pfont') || '{}'); return { n: v.n || '', b: v.b || '' }; } catch (e) { return { n: '', b: '' }; } },
    set(v) { try { localStorage.setItem('sonora.pfont', JSON.stringify({ n: v.n || '', b: v.b || '' })); } catch (e) { /* ignoré */ } },
    find(id) { return PF_LIST.find((f) => f.id === id) || PF_LIST[0]; },
    css(id, kind) { const f = PFS.find(id); if (!f.fam) return ''; if (f.g) pfLoad(); return kind === 'b' ? `font-family:${f.fam},var(--font,system-ui);font-weight:${f.bw || 400}${f.st ? ';font-style:' + f.st : ''}` : `font-family:${f.fam},var(--disp,system-ui);font-weight:${f.w};letter-spacing:${f.ls || 0}${f.st ? ';font-style:' + f.st : ''}`; },
    load: pfLoad,
    // kind : 'n' (pseudo) ou 'b' (bio) ; src : typos d'un ami, sinon les miennes (ou l'aperçu en cours)
    style(kind, src) { const v = src || PFS.preview || PFS.get(), c = PFS.css(v[kind], kind); return c ? ` style="${c}"` : ''; },
    preview: null
  };
  window.sonoraPFonts = PFS;

  const CSS = PF_FACES + `
#prof { position: fixed; inset: 0; margin: auto; height: fit-content; z-index: 5000; width: min(920px, calc(100vw - 120px)); max-height: calc(100vh - 80px); overflow: auto;
  padding: 22px; border-radius: 24px; background: rgba(27, 27, 29, .84); border: 1px solid rgba(255, 255, 255, .1);
  -webkit-backdrop-filter: blur(26px) saturate(1.2); backdrop-filter: blur(26px) saturate(1.2); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, .75); color: var(--text);
  transform-origin: 50% 60%; animation: prIn .26s cubic-bezier(.16, 1, .3, 1); }
#prof.out { animation: prOut .16s ease-in forwards; }
@keyframes prIn { from { opacity: 0; transform: translateY(10px) scale(.97); } }
@keyframes prOut { to { opacity: 0; transform: translateY(8px) scale(.98); } }
.pr-top { display: flex; align-items: center; gap: 18px; margin-bottom: 18px; }
.pr-banner { height: 250px; margin: -22px -22px 0; border-radius: 24px 24px 0 0; background: #222 center/cover; position: relative; }
.pr-banner { -webkit-mask-image: linear-gradient(180deg, #000 30%, rgba(0,0,0,.55) 62%, transparent 100%); mask-image: linear-gradient(180deg, #000 30%, rgba(0,0,0,.55) 62%, transparent 100%); }
.pr-banner.sub { -webkit-mask-image: none; mask-image: none; }
.pr-banner + .pr-x + .pr-top, .pr-banner ~ .pr-top { margin-top: -140px; position: relative; }
.pr-banner.sub { margin: 0 0 14px; border-radius: 16px; height: 130px; }
.pr-bio { margin: -8px 0 16px; font-size: 14.5px; line-height: 1.45; color: rgba(255,255,255,.88); white-space: pre-wrap; word-break: break-word; max-width: 640px; }
.pr-bio.empty { display: none; }
.pr-av .pf-av, .pr-av .pr-ini { width: 84px; height: 84px; border-radius: 20px; font-size: 34px; display: grid; place-items: center; background-size: cover; background-position: center; font-weight: 800; }
.pr-ini { background: linear-gradient(135deg, var(--accent), #c03f8f); color: #fff; }
.pr-id { min-width: 0; flex: 1; }
.pr-id h2 { margin: 0; font-family: var(--disp); font-size: 38px; font-weight: 900; letter-spacing: -1.2px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-id span { display: block; margin-top: 8px; color: #d3d3d5; font-size: 15.5px; font-weight: 700; }
.pr-act { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
.pr-seg { display: inline-flex; padding: 3px; border-radius: 12px; background: rgba(255, 255, 255, .07); }
.pr-seg button { padding: 8px 14px; border-radius: 9px; font-size: 13.5px; font-weight: 800; color: var(--muted); }
.pr-seg button.on { background: rgba(255, 255, 255, .14); color: #fff; }
.pr-btns { display: flex; gap: 8px; }
.pr-ib { height: 40px; min-width: 40px; padding: 0 14px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 800;
  background: rgba(255, 255, 255, .08); color: var(--text); }
.pr-ib:hover { background: rgba(255, 255, 255, .14); } .pr-ib svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.pr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: stretch; }
.pr-mods { columns: 2; column-gap: 14px; }
.pr-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; align-items: start; }
.pr-cols > .pr-col { columns: auto; display: flex; flex-direction: column; min-width: 0; min-height: 90px; }
.pr-cols > .pr-col:empty { border-radius: 18px; border: 1.5px dashed rgba(255,255,255,.08); margin-bottom: 14px; }
.pr-mod { break-inside: avoid; margin-bottom: 14px; cursor: grab; touch-action: none; user-select: none; }
.pr-mod.lift { position: fixed !important; z-index: 9500; margin: 0; pointer-events: none; cursor: grabbing; transform: scale(1.03) rotate(-.6deg); box-shadow: 0 28px 60px -12px rgba(0,0,0,.75), 0 0 0 1px rgba(255,255,255,.12); background: rgba(38,38,42,.96) !important; transition: transform .18s cubic-bezier(.2,.8,.2,1), box-shadow .18s; }
.pr-mod.lift.land { transform: none; box-shadow: 0 6px 18px -8px rgba(0,0,0,.5); }
.pr-ph { break-inside: avoid; margin-bottom: 14px; border-radius: 18px; background: rgba(255,255,255,.035); border: 1.5px dashed rgba(255,255,255,.14); }
#prof.dragging .pr-mod:not(.lift) { will-change: transform; }
.pr-hidz:has([data-list="hide"] .pr-mod) .pr-hide-empty, .pr-hidz:has([data-list="hide"] .pr-ph) .pr-hide-empty { display: none; }
[data-list="hide"]:empty { display: none; }
.pr-mod .pr-scroll { max-height: 282px; }
.pr-m-art { min-height: 238px; } .pr-m-art .pr-artw { padding-top: 4px; }
.pr-hidz { margin-top: 4px; border: 1.5px dashed rgba(255,255,255,.14); border-radius: 18px; padding: 12px 12px 0; transition: background .15s, border-color .15s; }
.pr-hidz.dz { background: rgba(255,255,255,.04); border-color: rgba(255,255,255,.35); }
.pr-hidh { display: flex; align-items: center; justify-content: space-between; margin: 0 4px 12px; } .pr-hidh span { display: inline-flex; align-items: center; gap: 8px; font-family: var(--disp); font-weight: 800; font-size: 17px; } .pr-hidh small { color: var(--muted); font-size: 12.5px; }
.pr-hidh svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.pr-hide-empty { text-align: center; color: var(--muted); font-size: 13px; padding: 10px 0 22px; }
.pr-mod.hid { opacity: .55; } .pr-mod.hid:hover { opacity: .8; }
.pr-pin { margin-left: auto; height: 28px; padding: 0 12px; border-radius: 999px; background: rgba(255,255,255,.08); color: #fff; font: 700 12.5px var(--font); letter-spacing: 0; } .pr-pin:hover { background: rgba(255,255,255,.15); }
.pr-now { display: flex; align-items: center; gap: 12px; } .pr-now > i { width: 56px; height: 56px; border-radius: 10px; background: #303032 center / cover; flex: none; }
.pr-now > div { flex: 1; min-width: 0; } .pr-now b { display: block; font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pr-now span { display: block; font-size: 12.5px; color: var(--muted); }
.pr-now small { align-self: flex-start; font-size: 12px; color: var(--muted); }
.pr-nbar { display: flex; align-items: center; gap: 8px; margin-top: 8px; } .pr-nbar em { font-style: normal; font-size: 11.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
.pr-nbar u { flex: 1; height: 4px; border-radius: 3px; background: rgba(255,255,255,.12); overflow: hidden; } .pr-nbar u i { display: block; height: 100%; background: #fff; border-radius: 3px; }
.pr-card.hl .pr-bub { opacity: .28; filter: grayscale(.5); } .pr-card.hl .pr-bub.on { opacity: 1; filter: none; transform: scale(1.12); z-index: 5 !important; }
.pr-bub { transition: transform .3s, opacity .25s, filter .25s; }
.pr-pinov { position: fixed; inset: 0; z-index: 9000; background: rgba(0,0,0,.55); display: grid; place-items: center; }
.pr-pinw { width: min(420px, 92vw); max-height: 80vh; display: flex; flex-direction: column; background: #1b1b1d; border-radius: 18px; padding: 16px; box-shadow: 0 30px 80px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.07); }
.pr-pinh { display: flex; justify-content: space-between; align-items: center; } .pr-pinh b { font: 800 18px var(--disp); } .pr-pinh span { font-size: 12.5px; color: var(--muted); background: rgba(255,255,255,.08); padding: 3px 9px; border-radius: 999px; }
.pr-pinw > small { color: var(--muted); font-size: 12.5px; margin: 4px 0 12px; }
.pr-pinl { overflow: auto; display: flex; flex-direction: column; gap: 4px; min-height: 120px; }
.pr-pini { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; text-align: left; color: #fff; } .pr-pini:hover { background: rgba(255,255,255,.06); } .pr-pini.on { background: rgba(255,255,255,.09); }
.pr-pini i { width: 44px; height: 44px; border-radius: 8px; background: #303032 center / cover; flex: none; } .pr-pini div { flex: 1; min-width: 0; } .pr-pini b { display: block; font-weight: 800; font-size: 14px; } .pr-pini span { font-size: 12px; color: var(--muted); }
.pr-pini em { width: 24px; height: 24px; border-radius: 50%; border: 2px solid rgba(255,255,255,.3); display: grid; place-items: center; font: 800 12px var(--font); font-style: normal; } .pr-pini.on em { background: var(--accent); border-color: var(--accent); color: var(--on-acc, #fff); }
.pr-pinf { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; } .pr-pinf button { height: 42px; border-radius: 12px; background: rgba(255,255,255,.09); color: #fff; font-weight: 800; } .pr-pinf .go { background: var(--accent); color: var(--on-acc, #fff); } .pr-pinf .go:disabled { opacity: .45; }
@media (max-width: 860px) { .pr-mods { columns: 1; } .pr-cols { grid-template-columns: 1fr; } }
.pr-fx .pr-card { break-inside: avoid; margin-bottom: 14px; } .pr-col > .pr-card { margin-bottom: 14px; }
.pr-x.pr-back { right: auto; left: 16px; }
#prof .pr-ftop .pr-unf:hover { background: rgba(255, 70, 90, .45) !important; }
#prof > .pr-back + .pr-x + .pr-top .pr-right { margin-right: 44px; }
#prof .pr-banner ~ .pr-back + .pr-x + .pr-top .pr-right { margin-right: 0; }
#prof > .pr-back:first-child ~ .pr-top { padding-top: 34px; }
.pr-gen { display: grid; gap: 11px; }
.pr-g span { display: flex; justify-content: space-between; font-size: 13.5px; margin-bottom: 5px; } .pr-g b { font-weight: 700; } .pr-g em { font-style: normal; color: var(--muted); font-variant-numeric: tabular-nums; }
.pr-g u { display: block; height: 6px; border-radius: 4px; background: rgba(255,255,255,.08); overflow: hidden; } .pr-g u i { display: block; height: 100%; border-radius: 4px; background: #fff; }
.pr-wm { display: block; width: 100%; height: auto; margin: 2px 0 10px; }
.pr-wm g.on { filter: drop-shadow(0 0 1.2px rgba(255,255,255,.6)); }
.pr-wl { display: flex; flex-wrap: wrap; gap: 6px; } .pr-wl span { display: inline-flex; gap: 7px; align-items: center; height: 28px; padding: 0 11px; border-radius: 999px; background: rgba(255,255,255,.07); font-size: 12.5px; } .pr-wl b { font-weight: 700; } .pr-wl em { font-style: normal; color: var(--muted); }
.pr-hrs { position: relative; width: 230px; margin: 0 auto; } .pr-hrs svg { display: block; width: 100%; } .pr-hrs text { fill: rgba(255,255,255,.45); font: 700 9px var(--font, system-ui); text-anchor: middle; }
.pr-hc { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; } .pr-hc b { font: 900 22px var(--disp, system-ui); letter-spacing: -.5px; } .pr-hc small { font-size: 11px; color: var(--muted); }
.pr-hl { text-align: center; margin-top: 6px; font-size: 13.5px; font-weight: 700; color: rgba(255,255,255,.85); }
.pr-hot { display: flex; gap: 14px; align-items: center; width: 100%; padding: 0; border: 0; background: none; color: #fff; text-align: left; cursor: pointer; }
.pr-hot > i { position: relative; width: 96px; height: 96px; flex: none; border-radius: 14px; background: #303032 center / cover; box-shadow: 0 12px 30px -10px rgba(0,0,0,.7); overflow: hidden; }
.pr-hp { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.35); opacity: 0; transition: opacity .15s; } .pr-hp svg { width: 30px; height: 30px; fill: #fff; } .pr-hot:hover .pr-hp { opacity: 1; }
.pr-hot b { display: block; font: 800 19px var(--disp, system-ui); letter-spacing: -.3px; line-height: 1.15; } .pr-hot span { display: block; color: var(--muted); font-size: 13.5px; margin-top: 3px; } .pr-hot em { display: inline-block; margin-top: 10px; font-style: normal; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,.08); }
.pr-q { margin: 2px 0 0; font-size: 20px; line-height: 1.35; font-weight: 600; letter-spacing: -.2px; white-space: pre-wrap; word-break: break-word; }
.pr-qby { margin-top: 10px; color: var(--muted); font-size: 13px; font-weight: 600; } .pr-qby b { color: #fff; font-weight: 800; }
.pr-qt { display: flex; gap: 16px; align-items: flex-start; } .pr-qb { min-width: 0; flex: 1; }
.pr-qc { position: relative; width: 84px; height: 84px; flex: none; padding: 0; border: 0; border-radius: 12px; overflow: hidden; cursor: pointer; background: #303032; box-shadow: 0 12px 26px -10px rgba(0,0,0,.7); }
.pr-qc > i { position: absolute; inset: 0; background: center / cover; } .pr-qc:hover .pr-hp { opacity: 1; }
.pr-qc em { position: absolute; left: 6px; bottom: 6px; font-style: normal; font: 800 11px var(--font, system-ui); padding: 3px 7px; border-radius: 999px; background: rgba(0,0,0,.65); color: #fff; -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
.pr-qt .pr-q { font-size: 18px; }
.pr-cmp { display: flex; align-items: center; gap: 18px; margin-bottom: 14px; }
.pr-ring { position: relative; width: 78px; height: 78px; flex: none; } .pr-ring svg { width: 100%; height: 100%; } .pr-ring circle { fill: none; stroke-width: 7; stroke-linecap: round; } .pr-ring b { position: absolute; inset: 0; display: grid; place-items: center; font: 900 16px var(--disp, system-ui); letter-spacing: -.5px; }
.pr-cmt h3 { margin: 0 0 2px; } .pr-cmt > span { font-weight: 700; color: rgba(255,255,255,.85); font-size: 14px; } .pr-cmt small { display: block; margin-top: 6px; color: var(--muted); font-size: 12.5px; }
.pr-cma { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; } .pr-cma i { font-style: normal; font-size: 12.5px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,.08); }
.pr-scroll { max-height: 282px; overflow-y: auto; margin-right: -8px; padding-right: 4px; scrollbar-width: thin; scrollbar-color: rgba(212, 212, 214, .35) transparent; }
.pr-scroll::-webkit-scrollbar { width: 6px; } .pr-scroll::-webkit-scrollbar-thumb { background: rgba(212, 212, 214, .3); border-radius: 6px; }
.pr-artc { min-height: 238px; } .pr-artc .pr-artw { padding-top: 4px; }
.pr-trc { position: relative; min-height: 238px; } .pr-trc .pr-scroll { position: absolute; left: 16px; right: 12px; top: 56px; bottom: 10px; max-height: none; }
.pr-card { position: relative; border-radius: 18px; padding: 16px; background: rgba(255, 255, 255, .055); border: 1px solid rgba(255, 255, 255, .07); overflow: hidden; }
.pr-card h3 { position: relative; z-index: 6; margin: 0 0 12px; display: flex; align-items: baseline; gap: 8px; font-family: var(--disp); font-size: 21px; font-weight: 800; letter-spacing: -.4px; }
.pr-card h3 small { font-family: var(--font); font-size: 12.5px; font-weight: 600; color: var(--muted); letter-spacing: 0; }
.pr-card h3 .pr-tot { margin-left: auto; font-size: 22px; color: #e0e0e2; }
.pr-row { display: grid; grid-template-columns: 44px 1fr auto; align-items: center; gap: 12px; width: 100%; padding: 6px; border-radius: 10px; text-align: left; }
.pr-row.n { grid-template-columns: 18px 44px 1fr auto; }
.pr-row:hover { background: rgba(255, 255, 255, .07); }
.pr-row i { width: 44px; height: 44px; border-radius: 8px; background: #303032 center / cover; }
.pr-row b { display: block; font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-row span { display: block; font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-row em { font-style: normal; font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
.pr-row .rk { font-family: var(--disp); font-weight: 800; font-size: 15px; color: var(--muted); text-align: center; }
.pr-art { display: flex; flex-direction: column; gap: 8px; position: relative; z-index: 6; align-items: flex-start; }
.pr-arow { display: flex; gap: 8px; }
.pr-chip { display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px 5px 8px; border-radius: 12px; background: rgba(25, 25, 27, .78); border: 1px solid rgba(255, 255, 255, .08); font-size: 14px; font-weight: 800; -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
.pr-chip b { max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-chip:hover { background: rgba(255, 255, 255, .16); }
.pr-chip .rk { font-family: var(--disp); font-weight: 900; font-size: 16px; width: 18px; text-align: center; }
.pr-chip i { width: 28px; height: 28px; border-radius: 50%; background: #303032 center / cover; }
.pr-bub { position: absolute; border-radius: 50%; background: #303032 center / cover; box-shadow: 0 10px 26px -8px rgba(0, 0, 0, .8); transition: transform .3s; }
.pr-card:hover .pr-bub { transform: scale(1.04); }
.pr-pls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pr-pl { position: relative; aspect-ratio: 1.15; border-radius: 14px; overflow: hidden; background: #303032 center / cover; text-align: left; }
.pr-pl .m { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; } .pr-pl .m i { background: center / cover; }
.pr-pl::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 40%, rgba(17, 17, 19, .92)); }
.pr-pl div { position: absolute; left: 12px; right: 10px; bottom: 10px; z-index: 1; }
.pr-pl b { display: block; font-family: var(--disp); font-weight: 800; font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-pl span { font-size: 12.5px; color: rgba(255, 255, 255, .75); }
.pr-pl:hover { filter: brightness(1.08); }
.pr-pl[role="button"] { cursor: pointer; }
.pr-fpls { max-height: 318px; overflow-y: auto; padding-right: 4px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--accent) 55%, transparent) transparent; }
.pr-fadd { position: absolute; top: 8px; right: 8px; z-index: 2; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: rgba(14, 7, 30, .55); color: #fff; opacity: 0; transition: opacity .15s, background .15s; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.pr-pl:hover .pr-fadd, .pr-pl:focus-within .pr-fadd { opacity: 1; } .pr-fadd:hover { background: rgba(255, 255, 255, .25); }
.pr-fadd svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
@media (hover: none) { .pr-fadd { opacity: 1; } }
.pr-pl.lk { background: linear-gradient(135deg, #6b34c9, #c03f8f); } .pr-pl.lk svg { position: absolute; left: 50%; top: 42%; width: 40px; height: 40px; transform: translate(-50%, -50%); fill: #fff; }
.pr-empty { padding: 14px 6px; color: var(--muted); font-size: 13.5px; line-height: 1.45; }
@media (max-width: 860px) { .pr-grid { grid-template-columns: 1fr; } }
html.mobile #prof { width: calc(100vw - 16px); }
/* ---- téléphone : profil plein écran, en-tête sur plusieurs lignes, modules en une colonne, réglés au doigt ---- */
html.mobile #prof { inset: 0; width: 100vw; height: 100dvh; max-height: none; margin: 0; border-radius: 0; border: 0; box-shadow: none;
  background: #0b0b10; -webkit-backdrop-filter: none; backdrop-filter: none; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;
  padding: calc(var(--sat, 0px) + 14px) 16px calc(var(--sab, 0px) + 28px); scrollbar-width: none; animation: prInM .28s cubic-bezier(.16, 1, .3, 1); }
html.mobile #prof::-webkit-scrollbar { display: none; }
@keyframes prInM { from { opacity: 0; transform: translateY(24px); } }
html.mobile #prof-veil { display: none; }
html.mobile #prof > .pr-x { position: fixed; top: calc(var(--sat, 0px) + 12px); right: 14px; width: 40px; height: 40px; z-index: 20; }
html.mobile #prof > .pr-x.pr-back { left: 14px; right: auto; }
html.mobile #prof .pr-banner { margin: calc(-14px - var(--sat, 0px)) -16px 0; border-radius: 0; }
html.mobile #prof .pr-top { display: grid !important; grid-template-columns: 88px minmax(0, 1fr); align-items: center; column-gap: 14px; row-gap: 14px; margin: 46px 0 16px; }
html.mobile #prof .pr-banner ~ .pr-top { margin-top: -44px; }
html.mobile #prof .pr-top .pr-av { width: 88px; height: 88px; }
html.mobile #prof .pr-top .pr-av .pf-av { width: 88px !important; height: 88px !important; }
html.mobile #prof .pr-id { min-width: 0; width: auto !important; padding: 0 !important; margin: 0 !important; align-self: end; }
html.mobile #prof .pr-id h2 { font-size: 26px; line-height: 1.1; margin: 0 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 4px 0 !important; }
html.mobile #prof .pr-id span { display: block; white-space: normal; font-size: 13px; line-height: 1.35; opacity: .75; }
html.mobile #prof .pr-right { grid-column: 1 / -1; display: flex !important; flex-direction: column; align-items: stretch; gap: 10px; margin: 0 !important; width: auto !important; }
html.mobile #prof .pr-soc { margin: 0 !important; display: flex; }
html.mobile #prof .pr-soc .pr-fr { width: 100%; justify-content: space-between; height: 44px; }
html.mobile #prof .pr-btns { display: flex !important; gap: 8px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 !important; }
html.mobile #prof .pr-btns::-webkit-scrollbar { display: none; }
html.mobile #prof .pr-btns > * { flex: 0 0 auto; }
html.mobile #prof .pr-btns .pr-dc { flex: 1 1 auto; height: 44px; }
html.mobile #prof .pr-btns .pr-ib { width: 44px; height: 44px; }
html.mobile #prof .pr-bio { margin: 0 0 14px; }
html.mobile #prof .pr-cols { display: block !important; }
html.mobile #prof .pr-col { width: auto !important; }
html.mobile #prof .pr-mod { touch-action: pan-y; cursor: default; -webkit-user-select: none; -webkit-touch-callout: none; transition: transform .2s, box-shadow .2s; }
html.mobile #prof .pr-mod.pr-armed { transform: scale(1.03); box-shadow: 0 18px 40px -10px rgba(0, 0, 0, .7); }
html.mobile #prof-edit { position: fixed !important; left: 0 !important; top: 0 !important; right: 0 !important; bottom: 0 !important; width: 100vw !important; height: 100dvh !important; max-height: none !important; margin: 0 !important; transform: none !important;
  border-radius: 0 !important; border: 0 !important; z-index: 5600 !important; background: #0b0b10 !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
  padding: calc(var(--sat, 0px) + 8px) 16px 0 !important; box-sizing: border-box; overflow-y: auto !important; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: none; display: flex; flex-direction: column; }
html.mobile #prof-edit::-webkit-scrollbar { display: none; }
html.mobile #prof-edit .pe-top { position: sticky; top: 0; z-index: 5; background: #0b0b10; padding: 8px 0 10px; display: flex; align-items: center; gap: 12px; }
html.mobile #prof-edit .pe-x { width: 40px !important; height: 40px !important; flex: none; }
html.mobile #prof-edit .pe-card { margin: 0 0 12px !important; border-radius: 18px !important; }
html.mobile #prof-edit input, html.mobile #prof-edit textarea { font-size: 16px !important; }   /* évite le zoom automatique de l'iPhone */
html.mobile #prof-edit .pe-fonts { grid-template-columns: 1fr 1fr !important; }
html.mobile #prof-edit .pe-font { min-height: 64px; }
html.mobile #prof-edit .pe-foot { position: sticky; bottom: 0; z-index: 5; margin: auto -16px 0 !important; padding: 12px 16px calc(var(--sab, 0px) + 12px) !important; background: linear-gradient(180deg, rgba(11,11,16,0), #0b0b10 30%); display: flex; gap: 10px; }
html.mobile #prof-edit .pe-foot button { flex: 1; height: 52px; border-radius: 16px; font-size: 16px; }
html.mobile .crp { z-index: 6000 !important; }
html.mobile #prof .pr-banner { height: calc(var(--sat, 0px) + 150px) !important; }
html.mobile #prof .pr-banner ~ .pr-top { margin-top: -52px !important; }
html.mobile #prof .pr-right { flex-direction: row !important; flex-wrap: nowrap; align-items: center !important; gap: 8px !important; }
html.mobile #prof .pr-soc { flex: 0 1 auto; min-width: 0; }
html.mobile #prof .pr-soc .pr-fr { width: auto !important; height: 42px !important; padding: 0 6px 0 14px !important; gap: 8px; font-size: 14px !important; white-space: nowrap; }
html.mobile #prof .pr-btns { flex: 0 0 auto; margin-left: auto !important; }
html.mobile #prof .pr-btns .pr-dc { flex: 0 0 42px !important; width: 42px !important; height: 42px !important; padding: 0 !important; border-radius: 50% !important; font-size: 0 !important; gap: 0 !important; display: grid !important; place-items: center; }
html.mobile #prof .pr-btns .pr-dc svg { width: 20px !important; height: 20px !important; margin: 0 !important; }
html.mobile #prof .pr-btns .pr-dc[title="Compte Discord lié"] { background: #5865f2 !important; border-color: #5865f2 !important; }
html.mobile #prof .pr-btns .pr-ib { width: 42px !important; height: 42px !important; }
html.mobile #prof .pr-artw { overflow: hidden; display: flex !important; flex-direction: column; gap: 8px; min-height: 0 !important; position: static !important; }
html.mobile #prof .pr-m-art, html.mobile #prof .pr-artc { min-height: 0 !important; }
html.mobile #prof .pr-bub { display: none !important; }
html.mobile #prof .m-bubs { display: block; position: relative !important; height: 150px; margin: 2px 0 6px; pointer-events: none; }
html.mobile #prof .m-bubs i { position: absolute; display: block; border-radius: 50%; background-size: cover !important; background-position: center !important; box-shadow: 0 10px 26px -8px rgba(0,0,0,.8), 0 0 0 3px #16161b; }
html.mobile #prof .m-bubs i:nth-child(1) { width: 118px; height: 118px; left: calc(50% - 59px); top: 14px; z-index: 5; }
html.mobile #prof .m-bubs i:nth-child(2) { width: 88px; height: 88px; left: calc(50% - 150px); top: 34px; z-index: 4; }
html.mobile #prof .m-bubs i:nth-child(3) { width: 88px; height: 88px; left: calc(50% + 62px); top: 34px; z-index: 4; }
html.mobile #prof .m-bubs i:nth-child(4) { width: 62px; height: 62px; left: calc(50% - 168px); top: 2px; z-index: 3; opacity: .85; }
html.mobile #prof .m-bubs i:nth-child(5) { width: 62px; height: 62px; left: calc(50% + 106px); top: 0; z-index: 3; opacity: .85; }
html.mobile #prof .pr-btns { gap: 8px !important; }
html.mobile #prof .pr-right { gap: 10px !important; }
html.mobile #prof .pr-soc .pr-fr { max-width: 46vw; overflow: hidden; }
html.mobile #prof .pr-soc .pr-fr .pr-avs, html.mobile #prof .pr-soc .pr-fr [class*=av] { flex-shrink: 1; min-width: 0; overflow: hidden; }
html.mobile #prof .pr-artw > div, html.mobile #prof .pr-arow { display: flex !important; flex-direction: column; gap: 8px; width: 100%; position: static !important; margin: 0 !important; }
html.mobile #prof .pr-art { display: flex !important; flex-direction: column; gap: 8px; }
html.mobile #prof .pr-artw .pr-chip { position: static !important; transform: none !important; display: flex; width: 100%; box-sizing: border-box; padding: 8px 12px 8px 10px; border-radius: 14px; background: rgba(255, 255, 255, .05); }
html.mobile #prof .pr-artw .pr-chip i { width: 40px; height: 40px; }
html.mobile #prof .pr-artw .pr-chip b { max-width: none; flex: 1; text-align: left; }
#prof-veil { position: fixed; inset: 0; z-index: 4999; background: rgba(8, 3, 20, .45); animation: prV .2s ease; } @keyframes prV { from { opacity: 0; } }`;
  const st = document.createElement('style'); st.id = 'prof-css'; st.textContent = CSS; document.head.appendChild(st);

  const ICO = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.7 4.5c2 0 3.6 1.1 5.3 3 1.7-1.9 3.3-3 5.3-3 3.7 0 5.8 3.7 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    share: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M13.5 4.5v4C6.8 9.3 3.6 13.8 2.5 19.5c2.4-3.2 5.8-4.7 11-4.7v4.2l8-7.25-8-7.25z"/></svg>',
    pen: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7L3 17.3zM20.7 7a1 1 0 000-1.4l-2.3-2.3a1 1 0 00-1.4 0l-1.8 1.8 3.7 3.7L20.7 7z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    cal: '<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    disc: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M20.3 4.4A19.6 19.6 0 0015.4 3l-.6 1.3a18.2 18.2 0 00-5.6 0L8.6 3a19.5 19.5 0 00-4.9 1.4C.6 9 0 13.6.3 18.1a19.8 19.8 0 006 3l1.3-2.1-2-1 .5-.4a14 14 0 0011.8 0l.5.4-2 1 1.3 2.1a19.7 19.7 0 006-3c.4-5.2-.8-9.8-3.5-13.7zM8.5 15.4c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z"/></svg>'
  };
  const SOCSS = `
.pr-right { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
.pr-soc { display: flex; align-items: center; gap: 10px; }
.pr-fr { display: inline-flex; align-items: center; gap: 8px; padding: 5px 6px 5px 14px; border-radius: 999px; font-size: 14.5px; font-weight: 800; color: var(--text); background: rgba(255, 255, 255, .07); }
.pr-fr:hover { background: rgba(255, 255, 255, .1); }
.pr-stack { display: inline-flex; } .pr-stack .pr-mini { width: 28px; height: 28px; margin-left: -11px; border: 2px solid #1d1d20; box-shadow: 0 2px 6px rgba(0,0,0,.4); } .pr-stack .pr-mini:first-child { margin-left: 0; }
.pr-mini { width: 26px; height: 26px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 11px; font-weight: 800; color: #fff; background: var(--accent) center / cover; flex: none; }
.pr-req { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; font-size: 14px; font-weight: 800; color: #ff8fa3; background: rgba(255, 70, 110, .16); }
.pr-req::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: #ff4d6d; }
.pr-req:hover { background: rgba(255, 70, 110, .28); }
.pr-dc { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 16px; border-radius: 999px; font-size: 14px; font-weight: 800; background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 255, 255, .08); color: #fff; }
.pr-dc:hover { background: rgba(255, 255, 255, .14); } .pr-dc svg { width: 19px; height: 19px; }
.pr-ib.dk { width: 38px; height: 38px; background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 255, 255, .08); } .pr-ib.dk:hover { background: rgba(255, 255, 255, .14); } .pr-ib.dk svg { width: 18px; height: 18px; }
.pr-ib.round { width: 40px; padding: 0; border-radius: 50%; }
.pr-bar { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin: -4px 0 14px; position: relative; }
.pr-x { position: absolute; top: 16px; right: 16px; z-index: 8; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .08); color: var(--text); }
.pr-x:hover { background: rgba(255, 90, 120, .35); } .pr-x svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
.pr-top { padding-right: 0; } .pr-soc { margin-right: 0; }
#prof > .pr-x:first-child + .pr-top .pr-soc { margin-right: 44px; }   /* sans bannière : la croix est sur la même ligne */   /* la croix au-dessus du bouton période, alignés */
.pr-top { margin-bottom: 22px; }
.pr-perw { position: relative; display: inline-flex; }
.pr-ib.dk.on { background: rgba(255, 255, 255, .2); }
.pr-perpop { position: absolute; right: 0; top: calc(100% + 8px); z-index: 9; display: flex; flex-direction: column; min-width: 150px; padding: 6px; border-radius: 16px;
  background: rgba(14, 7, 30, .55); border: 1px solid rgba(255, 255, 255, .12); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); box-shadow: 0 20px 50px -12px rgba(13, 13, 15, .75); animation: prIn .16s ease-out; }
.pr-perpop button { text-align: left; padding: 9px 12px; border-radius: 10px; font-size: 14px; font-weight: 800; color: var(--muted); }
.pr-perpop button:hover { background: rgba(255, 255, 255, .1); color: #fff; } .pr-perpop button.on { color: #fff; background: rgba(255, 255, 255, .14); }   /* la croix est alignée sur la ligne « amis », avec un vrai espace entre les deux */

/* sur une bannière claire : boutons en verre sombre, textes avec une ombre douce */
#prof .pr-top .pr-fr, #prof .pr-top .pr-req, #prof .pr-top .pr-dc, #prof .pr-top .pr-ib.dk, #prof > .pr-x { background: rgba(16, 16, 18, .58) !important; border: 1px solid rgba(255, 255, 255, .12) !important; -webkit-backdrop-filter: blur(14px) saturate(1.3); backdrop-filter: blur(14px) saturate(1.3); color: #fff; }
#prof .pr-top .pr-fr:hover, #prof .pr-top .pr-dc:hover, #prof .pr-top .pr-ib.dk:hover, #prof > .pr-x:hover { background: rgba(40, 40, 44, .72) !important; }
#prof .pr-top .pr-ib.dk.on { background: rgba(60, 60, 66, .8) !important; }
/* l'ombre du pseudo a de la place tout autour : elle n'est plus coupée par le bord */
#prof .pr-id h2 { text-shadow: 0 2px 12px rgba(0, 0, 0, .5); padding: 14px 18px; margin: -14px -18px; }
#prof .pr-id span, #prof .pr-bio { text-shadow: 0 1px 8px rgba(0, 0, 0, .6); }
#prof .pr-id span { color: #ececee; }
/* pas de barre de défilement visible dans le profil (on peut toujours défiler) */
#prof, #prof *, #prof-edit, #prof-edit * { scrollbar-width: none !important; }
#prof::-webkit-scrollbar, #prof *::-webkit-scrollbar, #prof-edit::-webkit-scrollbar, #prof-edit *::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
#prof::-webkit-scrollbar { width: 10px; } #prof::-webkit-scrollbar-track { background: transparent; margin: 18px 0; }
#prof::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--accent) 50%, transparent); border-radius: 10px; border: 3px solid transparent; background-clip: padding-box; }
#prof::-webkit-scrollbar-thumb:hover { background-color: rgba(202, 202, 204, .75); }
.pr-pop { position: absolute; left: 22px; top: 172px; z-index: 3; width: 290px; padding: 10px; border-radius: 16px; background: rgba(34, 34, 36, .98); border: 1px solid rgba(255, 255, 255, .12); box-shadow: 0 20px 50px -14px rgba(0, 0, 0, .8); }
.pr-pop h4 { margin: 4px 6px 8px; font-size: 13px; color: var(--muted); font-weight: 700; }
.pr-tg { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 8px; border-radius: 10px; font-size: 14px; font-weight: 600; text-align: left; color: var(--text); }
.pr-tg:hover { background: rgba(255, 255, 255, .07); }
.pr-tg i { width: 36px; height: 21px; border-radius: 999px; background: rgba(255, 255, 255, .18); position: relative; flex: none; transition: background .15s; }
.pr-tg i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 15px; height: 15px; border-radius: 50%; background: #fff; transition: transform .15s; }
.pr-tg.on i { background: var(--accent); } .pr-tg.on i::after { transform: translateX(15px); }
.pr-sub { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.pr-sub h2 { margin: 0; font-family: var(--disp); font-size: 30px; font-weight: 900; letter-spacing: -.8px; }
.pr-add { position: relative; display: flex; gap: 8px; margin-bottom: 10px; }
.pr-sic { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); width: 17px; height: 17px; color: var(--muted); pointer-events: none; } .pr-sic svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.pr-add input { padding-left: 40px !important; }
#pr-fres { margin-bottom: 14px; display: grid; gap: 4px; } #pr-fres:empty { display: none; }
.pr-fres-i { display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: 14px; background: rgba(255,255,255,.05); }
.pr-fres-i .pr-mini { width: 40px; height: 40px; font-size: 16px; } .pr-fres-i > div { flex: 1; min-width: 0; } .pr-fres-i b { display: block; font-weight: 800; font-size: 14.5px; } .pr-fres-i span:not(.pr-mini) { font-size: 12.5px; color: var(--muted); }
.pr-fst { font-size: 12.5px; font-weight: 700; color: var(--muted); padding: 0 6px; }
.pr-fr-msg { padding: 12px 14px; border-radius: 14px; background: rgba(255,255,255,.04); color: var(--muted); font-size: 13.5px; }
.pr-add input { flex: 1; height: 42px; padding: 0 14px; border-radius: 12px; border: 1px solid rgba(255, 255, 255, .12); background: rgba(0, 0, 0, .25); color: var(--text); font-size: 14px; outline: none; }
.pr-add input:focus { border-color: color-mix(in srgb, var(--accent) 60%, transparent); }
.pr-cta { height: 42px; padding: 0 18px; border-radius: 12px; font-weight: 800; font-size: 14px; background: #fff; color: #19191b; }
.pr-cta.ghost { background: rgba(255, 255, 255, .1); color: var(--text); } .pr-cta.small { height: 32px; padding: 0 12px; font-size: 12.5px; border-radius: 10px; }
.pr-person { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; width: 100%; text-align: left; }
.pr-person:hover { background: rgba(255, 255, 255, .06); }
.pr-person .pr-mini { width: 42px; height: 42px; font-size: 16px; display: inline-grid; color: #fff; overflow: visible; }
.pr-person > div { flex: 1; min-width: 0; } .pr-person b { display: block; font-size: 14.5px; } .pr-person span { display: block; font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-person .acts { display: flex; gap: 6px; flex: none; }
.pr-msg { padding: 10px 6px; font-size: 13.5px; color: var(--muted); line-height: 1.5; }
.pr-plrow { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 12px; }
.pr-plrow:hover { background: rgba(255, 255, 255, .06); }
.pr-plrow .im { width: 52px; height: 52px; border-radius: 10px; display: grid; grid-template-columns: 1fr 1fr; overflow: hidden; background: #303032; flex: none; } .pr-plrow .im i { background: center / cover; }
.pr-plrow > div { flex: 1; min-width: 0; } .pr-plrow b { display: block; font-size: 14.5px; } .pr-plrow span { font-size: 12.5px; color: var(--muted); }`;
  const st2 = document.createElement('style'); st2.textContent = SOCSS; document.head.appendChild(st2);

  const bg = (u) => u ? ` style="background-image:url('${esc(u)}')"` : '';
  const ART = new Map();
  let el = null, veil = null, view = { tracks: [], artists: [] }, mode = 'main', visOpen = false, friendCard = null;

  // ================= amis (serveur de comptes Sonora) =================
  const token = () => { try { return (JSON.parse(localStorage.getItem('sonora.auth')) || {}).token || ''; } catch (e) { return ''; } };
  const SOC = { friends: [], incoming: [], outgoing: [], loaded: false, err: '' };
  const AV = new Map();                                                   // photos des amis
  const soc = async (op, extra) => {
    const t = token(); if (!t || !(window.api || {}).acct) throw new Error('no_account');
    const r = await window.api.acct('social', 'POST', Object.assign({ op }, extra || {}), t);
    if (r.status !== 200) { const e = new Error((r.body && r.body.error) || ('http_' + r.status)); e.status = r.status; throw e; }
    return r.body;
  };
  // ---------- notification en haut à droite : nouvelle demande d'ami, demande acceptée ----------
  function notifySoc() {
    let seen; try { seen = JSON.parse(localStorage.getItem('sonora.socSeen') || 'null'); } catch (e) { seen = null; }
    const inc = SOC.incoming.map((u) => u.id), fr = SOC.friends.map((u) => u.id);
    if (!seen) seen = { inc: [], fr, out: [] };   // 1re fois : on signale les demandes en attente, sans rien d'autre
    if (window.sonoraNotify) {
      SOC.incoming.filter((u) => !seen.inc.includes(u.id)).slice(0, 3).forEach((u) => {
        const pic = AV.get(u.id);
        window.sonoraNotify(u.name + ' veut être ton ami', { kind: '', pic: pic || '', ini: pic ? '' : String(u.name || '?').slice(0, 1).toUpperCase(), color: u.color, sub: 'Demande d’ami', time: 15000, actions: [
          { label: 'Accepter', main: true, fn: async () => { try { await soc('accept', { id: u.id }); toast('Vous êtes maintenant amis avec ' + u.name + '\u00a0!'); refreshSoc(); } catch (e) { toast(errMsg(e)); } } },
          { label: 'Voir', fn: () => { if (!el) open(); mode = 'friends'; paint(); } }] });
        if (u.hasAv && !pic) soc('pavatar', { id: u.id }).then((x) => { if (x.avatar) AV.set(u.id, x.avatar); }).catch(() => {});
      });
      SOC.friends.filter((u) => !seen.fr.includes(u.id) && (seen.out || []).includes(u.id)).slice(0, 3).forEach((u) => {
        const pic = AV.get(u.id);
        window.sonoraNotify(u.name + ' a accepté ta demande', { kind: 'ok', pic: pic || '', ini: pic ? '' : String(u.name || '?').slice(0, 1).toUpperCase(), color: u.color, sub: 'Vous êtes maintenant amis', time: 8000, actions: [{ label: 'Voir son profil', main: true, fn: () => { if (!el) open(); openFriend(u.id); } }] });
      });
    }
    try { localStorage.setItem('sonora.socSeen', JSON.stringify({ inc, fr, out: SOC.outgoing.map((u) => u.id) })); } catch (e) { /* ignoré */ }
  }
  async function refreshSoc() {
    if (!token()) return;
    try { const r = await soc('list'); Object.assign(SOC, r, { loaded: true, err: '' }); notifySoc(); } catch (e) { SOC.err = e.status === 404 || e.message === 'bad_route' ? 'old' : 'net'; SOC.loaded = true; }
    [...SOC.friends, ...SOC.incoming].forEach((f) => { if (f.hasAv && !AV.has(f.id) && SOC.friends.some((x) => x.id === f.id)) { AV.set(f.id, ''); soc('avatar', { id: f.id }).then((r) => { if (r.avatar) { AV.set(f.id, r.avatar); paint(); } }).catch(() => {}); } });
    paint();
  }
  const mini = (u) => { const a = AV.get(u.id); return `<span class="pr-mini"${a ? bg(a) : ` style="background:${esc(u.color || 'var(--accent)')}"`}>${a ? '' : esc(String(u.name || '?').slice(0, 1).toUpperCase())}</span>`; };
  try { Object.assign(DEFAULTS, { visTops: true, visRecent: true, visPlaylists: true, visDiscord: true }); } catch (e) { /* ignoré */ }
  const VIS = () => { const g = (k) => !(S.settings && S.settings[k] === false); return { tops: g('visTops'), recent: g('visRecent'), playlists: g('visPlaylists'), discord: g('visDiscord') }; };
  let visSig = ''; setInterval(() => { const v = JSON.stringify(VIS()); if (v !== visSig) { if (visSig) publish(); visSig = v; } }, 3000);   // réglé dans Paramètres › Mon compte
  const discordName = () => { const R = window.sonoraRpc || {}; let m = ''; try { m = localStorage.getItem('sonora.dcName') || ''; } catch (e) { /* ignoré */ } return (R.auth && (R.auth.username || R.auth.name)) || m; };
  // téléphone : connexion Discord officielle (s'ouvre dans le navigateur, puis on revient dans Sonora)
  async function dcRefresh() { if (!token()) return; try { const r = await soc('dcget'); const n = (r && r.discord && r.discord.username) || ''; const old = localStorage.getItem('sonora.dcName') || ''; if (n !== old) { localStorage.setItem('sonora.dcName', n); if (el && mode === 'main' && !document.getElementById('prof-edit')) paint(); publish(); } } catch (e) { /* ignoré */ } }
  async function dcConnect() {
    if (!token()) { toast('Connecte-toi d’abord à ton compte Sonora'); return; }
    if (discordName()) {
      if (window.confirm('Délier ton compte Discord @' + discordName() + ' ?')) { try { await soc('dcunlink'); localStorage.removeItem('sonora.dcName'); paint(); publish(); toast('Discord délié'); } catch (e) { toast('Impossible pour le moment'); } }
      return;
    }
    let r; try { r = await soc('dcstart'); } catch (e) { toast(e && e.message === 'discord_not_configured' ? 'Discord n’est pas encore activé sur le serveur' : 'Connexion Discord impossible pour le moment'); return; }
    if (!r || !r.url) return;
    toast('Connecte-toi à Discord, puis reviens dans Sonora');
    try { window.location.assign(r.url); } catch (e) { window.open(r.url, '_blank'); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.documentElement.classList.contains('mobile')) dcRefresh(); });
  const okImg = (u) => typeof u === 'string' && /^https?:\/\/(?!localhost)/.test(u) ? u : '';   // les pochettes locales (PC, téléphone) ne sont pas partagées
  const shareT = (t) => { const o = { id: t.id, title: t.title, artist: t.artist, album: t.album, image: okImg(t.image), duration: t.duration, videoId: t.videoId, source: t.source }; if (t.lazy || (t.source === 'youtube' && !t.videoId)) o.lazy = true; if (typeof t.src === 'string' && /^https?:\/\/(?!localhost)/.test(t.src)) o.src = t.src; return o; };
  let pubT = 0;
  // ---------- profil identique sur tous tes appareils : la modification la plus récente gagne ----------
  const LS = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, LW = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } };
  const profNow = () => ({ bio: LS('sonora.bio'), banner: LS('sonora.bannerSm'), fonts: PFS.get(), quote: getQuote(), mods: (S.settings && S.settings.prMods) || null });
  const profSig = (o) => { const t = JSON.stringify(o); let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + ':' + h; };
  const profStamp = () => { const sg = profSig(profNow()); if (!LS('sonora.profSig2')) { LW('sonora.profSig2', sg); LW('sonora.profAt2', '0'); return 0; } if (sg !== LS('sonora.profSig2')) { LW('sonora.profSig2', sg); LW('sonora.profAt2', String(Date.now())); } return +LS('sonora.profAt2') || 0; };   // 1re fois sur un appareil : 0, pour que la carte du compte gagne
  // ---------- téléphone : reprendre ton profil du compte (bio, bannière, typos, phrase, modules, badges) ----------
  let MINE = null, mineAt = 0;
  async function pullMine(force) {
    if (document.getElementById('prof-edit')) return MINE;
    if (!token()) return null;
    const isMob = document.documentElement.classList.contains('mobile');
    if (!force && MINE && Date.now() - mineAt < 10 * 60 * 1000) return MINE;
    let r = null; try { r = await soc('mine'); } catch (e) { return MINE; }
    const c = r && r.card; if (!c) return MINE; MINE = c; mineAt = Date.now();
    const localAt = profStamp(), dirty = profSig(profNow()) !== LS('sonora.profSig2');
    const remoteAt = +c.profAt || 0;
    // la carte du compte est plus récente (modifiée sur ton autre appareil) : on la reprend telle quelle
    // (et sur un téléphone tout neuf, on reprend tout ce qui manque)
    const take = (remoteAt > localAt && !dirty), fill = (k) => take || !LS(k);
    if (fill('sonora.bio') && c.bio !== undefined && (take || c.bio)) LW('sonora.bio', c.bio || '');
    if (fill('sonora.bannerSm') && c.banner !== undefined && (take || c.banner)) { LW('sonora.bannerSm', c.banner || ''); LW('sonora.banner', c.banner || ''); }
    if (c.fonts && (take || (!PFS.get().n && !PFS.get().b))) PFS.set(c.fonts);
    if (fill('sonora.quote') && c.quote !== undefined && (take || c.quote)) LW('sonora.quote', JSON.stringify(c.quote || null));
    try { if (c.mods && (take || !(S.settings && S.settings.prMods))) { S.settings.prMods = c.mods; persist(); } } catch (e) { /* ignoré */ }
    if (take || !localAt) { LW('sonora.profSig2', profSig(profNow())); LW('sonora.profAt2', String(remoteAt)); }
    if (isMob) LW('sonora.badgesSync', JSON.stringify({ badges: c.badges || [], lvl: c.rank && c.rank.lvl }));
    try { if (window.sonoraBadges && window.sonoraBadges.compute) window.sonoraBadges.compute(); } catch (e) { /* ignoré */ }
    if (take) { try { window.dispatchEvent(new Event('sonora:profile')); if (typeof render === 'function') render(); } catch (e) { /* ignoré */ } }
    if (isMob) dcRefresh();
    if (el && mode === 'main') paint();
    return c;
  }
  window.sonoraPullMine = pullMine;
  setTimeout(() => pullMine(), 4000);
  setInterval(() => { if (!document.hidden) pullMine(true); }, 20 * 1000);   // l'autre appareil a pu changer ton profil (quasi instantané)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pullMine(true); });
  function publish() {
    if (!token()) return; clearTimeout(pubT);
    pubT = setTimeout(() => {
      const v = VIS(), m = stats('month');
      const card = {
        vis: v, discord: discordName() ? '@' + discordName() : null, updated: Date.now(), ...(window.sonoraBadges ? window.sonoraBadges.shareData() : {}),
        stats: { plays: m.plays, secs: m.secs },
        mods: mods(), profAt: profStamp(),
        ...(() => { const I = window.sonoraBadges && window.sonoraBadges.insights ? window.sonoraBadges.insights(30) : null, w = stats('week').tracks[0];
          return { quote: getQuote(), hot: w ? Object.assign(shareT(w.t), { n: w.n }) : null, ins: I ? { g: I.genres.slice(0, 5).map(([n, v]) => [n, Math.round(v)]), gt: Math.round(I.gTotal), c: I.conts, ct: Math.round(I.cTotal), h: I.hours } : null }; })(),
        artists: m.artists.slice(0, 5).map((a) => ({ name: a.name, img: okImg(ART.get(a.name.toLowerCase()) || a.img) })),
        tracks: m.tracks.slice(0, 10).map((x) => Object.assign(shareT(x.t), { n: x.n })),
        recent: (S.recent || []).slice(0, 5).map(shareT),
        playlists: (S.playlists || []).slice(0, 12).map((p) => ({ name: p.name, n: (p.tracks || []).length, cover: okImg(p.cover) || (typeof p.cover === 'string' && p.cover.startsWith('data:image/') && p.cover.length < 90000 ? p.cover : ''), imgs: (typeof mosaicImgs === 'function' ? mosaicImgs(p.tracks) : []).map(okImg).filter(Boolean), tracks: (p.tracks || []).slice(0, 150).map(shareT) }))
      };
      { const h = mods().hidden; ['quote', 'hot'].forEach((k) => { if (h.includes(k)) card[k] = null; }); if (card.ins) { if (h.includes('gen')) card.ins.g = null; if (h.includes('map')) card.ins.c = null; if (h.includes('hrs')) card.ins.h = null; }
        if (h.includes('art')) card.artists = null; if (h.includes('tr')) card.tracks = null; if (h.includes('rec')) card.recent = null; if (h.includes('pls')) card.playlists = null;
        const pn = pinned(); if (card.playlists && pn.length) card.playlists.sort((a, b) => { const ia = pn.findIndex((p) => p.name === a.name), ib = pn.findIndex((p) => p.name === b.name); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }); }
      if (document.documentElement.classList.contains('mobile') && MINE) {
        const keep = ['stats', 'artists', 'tracks', 'recent', 'playlists', 'hot', 'ins', 'badges', 'rank'];
        const mp = (MINE.stats && MINE.stats.plays) || 0, pp = (card.stats && card.stats.plays) || 0;
        if (pp < mp) keep.forEach((k) => { if (MINE[k] !== undefined && card[k] !== null) card[k] = MINE[k]; });
      }
      let s = JSON.stringify(card); while (s.length > 560000 && card.playlists.length) { card.playlists.pop(); s = JSON.stringify(card); }
      // rien n'a changé depuis le dernier envoi : on n'écrit pas sur le serveur (économise ses écritures)
      const sig = s.length + ':' + s.replace(/"(updated|at)":\d+,?/g, '').split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
      let last = {}; try { last = JSON.parse(localStorage.getItem('sonora.pubSig') || '{}'); } catch (e) { /* ignoré */ }
      if (last.sig === sig && Date.now() - (last.at || 0) < 12 * 3600 * 1000) return;
      soc('publish', { card }).then(() => { try { localStorage.setItem('sonora.pubSig', JSON.stringify({ sig, at: Date.now() })); } catch (e) { /* ignoré */ } }).catch(() => {});
    }, 800);
  }
  // pseudos et photos de tes amis tenus à jour pendant que le profil est ouvert (un ami qui change de pseudo apparaît sous son nouveau nom)
  setInterval(() => { if (el && !DG && !document.getElementById('prof-edit') && (mode === 'friends' || mode === 'main')) refreshSoc(); }, 45000);
  setInterval(publish, 30 * 60 * 1000); setTimeout(publish, 8000);   // toutes les 30 min, et seulement si quelque chose a changé
  window.sonoraPublish = publish;   // (avant, cette ligne était cachée dans le commentaire : « Enregistrer » n'envoyait rien)

  // ================= rendu =================
  function header(P, name, handle, av, s) {
    const fr = SOC.friends, inc = SOC.incoming.length, dc = discordName();
    const friendsBtn = token()
      ? `<button class="pr-fr" data-pr="friends">${fr.length} ami${fr.length > 1 ? 's' : ''}<span class="pr-stack">${fr.slice(0, 5).map(mini).join('')}</span></button>${inc ? `<button class="pr-req" data-pr="friends">${inc} demande${inc > 1 ? 's' : ''}</button>` : ''}`
      : `<button class="pr-fr" data-pr="friends" style="padding-right:12px">Ajouter des amis</button>`;
    return `<button class="pr-x" data-pr="close" title="Fermer" aria-label="Fermer">${ICO.x}</button><div class="pr-top"><div class="pr-av">${av}${window.sonoraBadges ? window.sonoraBadges.medalHTML() : ''}</div><div class="pr-id"><h2${PFS.style('n')}>${esc(name)}</h2><span>${esc(handle)} · ${s.plays} écoute${s.plays > 1 ? 's' : ''} · ${dur(s.secs)} d’écoute</span></div>` +
      `<div class="pr-right"><div class="pr-soc">${friendsBtn}</div><div class="pr-btns">` +
      `<button class="pr-dc" data-pr="discord" title="${dc ? 'Compte Discord lié' : 'Lier ton compte Discord'}">${ICO.disc}${dc ? '@' + esc(dc) : 'Lier Discord'}</button>` +
      `<button class="pr-ib round dk" data-pr="share" title="Partager ton profil" aria-label="Partager ton profil">${ICO.share}</button>` +
      `<button class="pr-ib round dk" data-pr="edit" title="Modifier ton compte" aria-label="Modifier ton compte">${ICO.pen}</button>` +
      `<span class="pr-perw"><button class="pr-ib round dk${perOpen ? ' on' : ''}" data-pr="permenu" title="Période : ${PER[per][0]}" aria-label="Choisir la période (${PER[per][0]})" aria-expanded="${perOpen}">${ICO.cal}</button>` +
      (perOpen ? `<div class="pr-perpop" role="menu">${Object.entries(PER).map(([k, [n]]) => `<button class="${k === per ? 'on' : ''}" data-pr="per" data-p="${k}" role="menuitemradio" aria-checked="${k === per}">${n}</button>`).join('')}</div>` : '') +
      `</span></div></div></div>` +
      '';
  }
  function visPop() {
    const v = VIS(), row = (k, n) => `<button class="pr-tg ${v[k] ? 'on' : ''}" data-pr="vt" data-k="${k}" aria-pressed="${!!v[k]}">${n}<i></i></button>`;
    return `<div class="pr-pop"><h4>Ce que tes amis voient</h4>${row('tops', 'Mes tops (artistes et titres)')}${row('recent', 'Mes écoutes récentes')}${row('playlists', 'Mes playlists')}${row('discord', 'Mon pseudo Discord')}</div>`;
  }
  const seg = () => `<div class="pr-seg" role="tablist">${Object.entries(PER).map(([k, [n]]) => `<button class="${k === per ? 'on' : ''}" data-pr="per" data-p="${k}" role="tab" aria-selected="${k === per}">${n}</button>`).join('')}</div>`;
  const rowT = (t, i, act, right) => `<button class="pr-row" data-pr="${act}" data-i="${i}"><i${bg(t.image)}></i><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}</span></div><em>${right || ''}</em></button>`;
  const rankT = (t, i, act, n) => `<button class="pr-row n" data-pr="${act}" data-i="${i}"><span class="rk">${i + 1}</span><i${bg(t.image)}></i><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}</span></div><em>${n ? n + ' écoute' + (n > 1 ? 's' : '') : ''}</em></button>`;
  function artistsBlock(arts, act) {
    if (!arts.length) return '';
    const im = (a) => ART.get(a.name.toLowerCase()) || a.img;
    const chip = (a, i) => `<button class="pr-chip" data-pr="${act}" data-i="${i}"><span class="rk">${i + 1}</span><i data-an="${esc(a.name)}"${bg(im(a))}></i><b>${esc(a.name)}</b></button>`;
    const rows = [[0], [1, 2], [3, 4]].map((r) => r.filter((i) => arts[i])).filter((r) => r.length);
    const BUB = [[100, 160, -6], [108, 58, -10], [90, -34, -14], [108, 108, 86], [124, -24, 82]];   // taille, droite, haut : grosses bulles derrière les noms, coupées par le bord de la carte (comme le modèle)
    return `<div class="pr-art">${rows.map((r) => `<div class="pr-arow">${r.map((i) => chip(arts[i], i)).join('')}</div>`).join('')}</div>` +
      arts.slice(0, 5).map((a, i) => { const [z, r, t] = BUB[i]; return `<i class="pr-bub" data-an="${esc(a.name)}" style="width:${z}px;height:${z}px;right:${r}px;top:${t}px;z-index:${1 + i};${im(a) ? `background-image:url('${esc(im(a))}')` : ''}"></i>`; }).join('');
  }
  // ---------- modules du profil : on les range par glisser-déposer, ou on les masque (toi seul les vois) ----------
  const MOD_N = { tr: 'Top titres', art: 'Top artistes', rec: 'Récents', pls: 'Playlists', now: 'En écoute', hot: 'Le son du moment', gen: 'Genres', map: 'Carte du monde', hrs: 'Heures d’écoute', quote: 'Phrase épinglée' };
  // ---------- nouveaux modules ----------
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
  const getQuote = () => { try { const q = JSON.parse(localStorage.getItem('sonora.quote') || 'null'); return q && q.t ? { t: String(q.t).slice(0, 200), by: String(q.by || '').slice(0, 60), track: q.track && q.track.title ? q.track : null, at: typeof q.at === 'number' ? q.at : null } : null; } catch (e) { return null; } };
  window.sonoraQuote = { get: getQuote, set(q) { try { localStorage.setItem('sonora.quote', JSON.stringify(q && q.t ? q : null)); } catch (e) { /* ignoré */ } } };
  function genHTML(g, total) {
    if (!g || !g.length) return '<div class="pr-empty">Tes genres apparaissent après quelques écoutes (Sonora les retrouve en arrière-plan).</div>';
    const top = g.slice(0, 5), max = top[0][1];
    return `<div class="pr-gen">${top.map(([n, v], i) => `<div class="pr-g"><span><b>${esc(n)}</b><em>${pct(v, total)} %</em></span><u><i style="width:${Math.max(6, v / max * 100)}%;opacity:${1 - i * .14}"></i></u></div>`).join('')}</div>`;
  }
  const WMAP = '........................................nnnnnnnnnnnnnnnn|......................................nnnnnnnnnnnnnnnnnnnn|..........................................nnnnnnnnnnnnnnnn.........................................aaaaaaaa|.....................nnnnnn...nnnn.........nnnnnnnnnnnnnnn.................................aaaaaaaaaaaaaaaaaaaaaaa|...nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.......nnnnnnnnnnnnnn...............eeeeee.........eaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.....nnnnnnnnnnnn.................eeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.....nnnnnnnn....eeee.............eeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn....nnnnnn.......................eeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|....nnn.....nnnnnnnnnnnnnnnnnnnnnnnnnnnnnn................................eeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|..............nnnnnnnnnnnnnnnnnnnnnnnnnnnn.....................e....e....eeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa......aaa|...............nnnnnnnnnnnnnnnnnnnnnnnnnnnn..................eeee...eeeeeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.......aa|................nnnnnnnnnnnnnnnnnnnnnnnnnnn....................ee.eeeeeeeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.................nnnnnnnnnnnnnnnnnnnnnnnnn......................eeeeeeeeeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.................nnnnnnnnnnnnnnnnnnnnnnn........................eeeeeeeeeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|.................nnnnnnnnnnnnnnnnnnnnnn........................eeeee.e.eeeeeeeeeeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa..a|.................nnnnnnnnnnnnnnnnnnnnn........................eeee.......eeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|..................nnnnnnnnnnnnnnnnnn.........................eeee.....e..e..aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa..aa...aa|...................nnnnnnnnnnnnnnnnn...........................ffffff..........aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa...a...a|...................nnnnnnnnnnnnnnnn...........................fffffff.........aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa....aa|.....................nnnnnnnnnnnnn...........................fffffffffffffffffaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa|......................nnnnnnn....n..........................ffffffffffffffffff.aaaaa.aaaaaaaaaaaaaaaaaaaaaaaaaaa|.......................nnnnn................................ffffffffffffffffff.aaaaaaa..aaaaaaaaaaaaaaaaaaaaaaa|.......................nnnnn...............................ffffffffffffffffffff.aaaaaaaa...aaaaaaaaaaaaaaaaaaa|.........................nnnn..n...........................ffffffffffffffffffff.aaaaaaa.....aaaaaa...aaaaaa|...........................nnnn............................fffffffffffffffffffff.aaaaa.......aaaa....aaaaa.....a|.............................nnn...........................ffffffffffffffffffffffaaa.........aaa.......aaa.....a|...........................................................fffffffffffffffffffffff............aa.......aaaa....aa|...................................sssssss..................ffffffffffffffffffffffff.....................a......a|...................................sssssssss................ffffffffffffffffffffffff............a...............aa|...................................ssssssssss.................f.....fffffffffffffff..........................a|...................................sssssssssss.......................fffffffffffff......................a...aaa|..................................sssssssssssss......................ffffffffffff......................a...aaaa|..................................sssssssssssssss....................ffffffffffff.......................a...aa.......oo|..................................sssssssssssssssss...................fffffffffff.....................................ooo|...................................ssssssssssssssss...................fffffffffff......................................ooo|...................................ssssssssssssssss...................fffffffffff|....................................ssssssssssssss....................fffffffffff..f..............................oooo|.....................................sssssssssssss....................ffffffffff..ff.............................oooooooo|......................................ssssssssssss....................ffffffffff..ff...........................oooooooooo|......................................ssssssssssss....................fffffffff...ff.........................ooooooooooooo|......................................ssssssssss.......................fffffff....f..........................ooooooooooooooo|......................................sssssssss........................fffffff...............................ooooooooooooooo|......................................ssssssss.........................ffffff................................ooooooooooooooo|......................................sssssss...........................ffff.................................oooooooooooooo|.....................................ssssssss...........................ff....................................o......oooooo|.....................................ssssss...........................................................................ooooo........oo|.....................................sssss.........................................................................................oo|.....................................sss|....................................ssss|....................................ssss|.....................................ss||';
  let wmDots = null;
  function mapHTML(c, total) {
    const CN = (window.sonoraBadges && window.sonoraBadges.CONT_N) || {}, K = { e: 'eu', a: 'as', f: 'af', n: 'na', s: 'sa', o: 'oc' };
    const max = Math.max(1, ...Object.values(c || {}));
    if (!wmDots) { wmDots = []; WMAP.split('|').forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') wmDots.push([x, y, K[r[x]]]); }); }
    const W = 138, H = 53, dot = (k) => { const v = (c && c[k]) || 0; return v ? (.32 + .68 * v / max).toFixed(2) : '.13'; };
    const op = {}; Object.values(K).forEach((k) => { op[k] = dot(k); });
    const svg = `<svg class="pr-wm" viewBox="-0.5 -0.5 ${W} ${H}" aria-hidden="true">${Object.values(K).map((k) => `<g fill="#fff" fill-opacity="${op[k]}"${(c && c[k]) ? ' class="on"' : ''}>${wmDots.filter((d) => d[2] === k).map((d) => `<circle cx="${d[0]}" cy="${d[1]}" r=".36"/>`).join('')}</g>`).join('')}</svg>`;
    const list = Object.entries(c || {}).sort((a, b) => b[1] - a[1]);
    return svg + (list.length ? `<div class="pr-wl">${list.slice(0, 4).map(([k, v]) => `<span><b>${esc(CN[k] || k)}</b><em>${pct(v, total)} %</em></span>`).join('')}</div>` : '<div class="pr-empty" style="margin-top:8px">Les pays de tes artistes apparaissent après quelques écoutes.</div>');
  }
  function hrsHTML(h) {
    const tot = (h || []).reduce((a, b) => a + b, 0);
    if (tot < 600) return '<div class="pr-empty">Sonora apprend tes habitudes : reviens après quelques heures d’écoute.</div>';
    const max = Math.max(...h), peak = h.indexOf(max), R0 = 46, R1 = 80;
    const bars = h.map((v, i) => { const a = (i / 24) * Math.PI * 2 - Math.PI / 2 + Math.PI / 24, r = R0 + 4 + (R1 - R0 - 4) * (v / max), w = .2;
      const p = (rr, aa) => `${(90 + rr * Math.cos(aa)).toFixed(1)},${(90 + rr * Math.sin(aa)).toFixed(1)}`;
      return `<path d="M${p(R0, a - w)} L${p(r, a - w)} A${r} ${r} 0 0 1 ${p(r, a + w)} L${p(R0, a + w)} Z" fill="#fff" fill-opacity="${i === peak ? 1 : (.2 + .55 * v / max).toFixed(2)}"/>`; }).join('');
    const tick = (i, t) => { const a = (i / 24) * Math.PI * 2 - Math.PI / 2; return `<text x="${(90 + 90 * Math.cos(a)).toFixed(1)}" y="${(90 + 90 * Math.sin(a) + 3).toFixed(1)}">${t}</text>`; };
    const sl = (a, b) => h.slice(a, b).reduce((x, y) => x + y, 0), part = [[sl(5, 12), 'Plutôt le matin'], [sl(12, 18), 'Plutôt l’après-midi'], [sl(18, 23), 'Plutôt le soir'], [sl(23, 24) + sl(0, 5), 'Oiseau de nuit']].sort((a, b) => b[0] - a[0])[0][1];
    return `<div class="pr-hrs"><svg viewBox="-16 -8 212 196" aria-hidden="true"><circle cx="90" cy="90" r="43" fill="none" stroke="rgba(255,255,255,.08)"/>${bars}${tick(0, '0 h')}${tick(6, '6 h')}${tick(12, '12 h')}${tick(18, '18 h')}</svg><div class="pr-hc"><b>${peak} h</b><small>pic d’écoute</small></div></div><div class="pr-hl">${part}</div>`;
  }
  function hotHTML(x) {
    if (!x) return '<div class="pr-empty">Écoute un peu cette semaine : ton son du moment apparaîtra ici.</div>';
    const t = x.t;
    return `<button class="pr-hot" data-pr="hot"><i${bg(t.image)}><span class="pr-hp">${ICO.play}</span></i><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}</span><em>${x.n} écoute${x.n > 1 ? 's' : ''} cette semaine</em></div></button>`;
  }
  function quoteHTML(q, own, fonts) {
    if (!q) return own ? `<div class="pr-empty">Dans les paroles en plein écran, passe la souris sur une phrase et clique sur l’épingle. Tu peux aussi l’écrire toi-même.</div><button class="pr-pin" style="margin:10px 0 0" data-pr="edit">Ajouter une phrase</button>` : '<div class="pr-empty">Rien d’épinglé.</div>';
    const tm = (x) => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
    if (q.track) { const t = q.track;
      return `<div class="pr-qt"><button class="pr-qc" data-pr="${own ? 'qplay' : 'fqplay'}" title="Écouter « ${esc(t.title)} »"><i${bg(t.image)}></i><span class="pr-hp">${ICO.play}</span>${q.at != null ? `<em>${tm(q.at)}</em>` : ''}</button>` +
        `<div class="pr-qb"><blockquote class="pr-q"${PFS.style('b', fonts)}>“${esc(q.t)}”</blockquote><div class="pr-qby"><b>${esc(t.title)}</b> · ${esc(t.artist || '')}${q.at != null ? ` · à ${tm(q.at)}${t.duration ? ' sur ' + tm(t.duration) : ''}` : ''}</div></div></div>`; }
    return `<blockquote class="pr-q"${PFS.style('b', fonts)}>“${esc(q.t)}”</blockquote>${q.by ? `<div class="pr-qby">— ${esc(q.by)}</div>` : ''}`;
  }
  // compatibilité musicale avec un ami (ses tops partagés comparés aux miens)
  function compatHTML(c) {
    if (!c || (!c.artists && !c.tracks)) return '';
    const mine = stats('month'), ma = new Set(mine.artists.slice(0, 40).map((a) => a.name.toLowerCase())), mt = new Set(mine.tracks.slice(0, 80).map((x) => (x.t.title + '|' + x.t.artist).toLowerCase()));
    const fa = (c.artists || []).map((a) => a.name), ft = c.tracks || [];
    const ta = [...new Set([...fa, ...ft.map((t) => String(t.artist || '').split(/\s*(?:,|&|feat\.?|ft\.?)\s*/i)[0])].filter(Boolean))];
    const sharedA = ta.filter((n) => ma.has(n.toLowerCase())), sharedT = ft.filter((t) => mt.has((t.title + '|' + t.artist).toLowerCase()));
    if (!ta.length) return '';
    const score = Math.min(100, Math.round((sharedA.length / Math.min(ta.length, 8)) * 75 + (ft.length ? sharedT.length / ft.length * 25 : 0)));
    const word = score >= 75 ? 'Âmes sœurs musicales' : score >= 50 ? 'Très compatibles' : score >= 25 ? 'Quelques points communs' : 'Goûts bien différents';
    const C = 2 * Math.PI * 30;
    return `<section class="pr-card pr-cmp"><div class="pr-ring"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" stroke="rgba(255,255,255,.1)"/><circle cx="36" cy="36" r="30" stroke="#fff" stroke-dasharray="${(C * score / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/></svg><b>${score}%</b></div><div class="pr-cmt"><h3>Compatibilité</h3><span>${word}</span>${sharedA.length ? `<div class="pr-cma">${sharedA.slice(0, 5).map((n) => `<i>${esc(n)}</i>`).join('')}</div>` : '<small>Aucun artiste en commun dans vos tops pour l’instant.</small>'}</div></section>`;
  }
  const EYE = '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A10.4 10.4 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3 4.2M6.2 6.6C4.1 8 2.6 10 2 12c1 2.5 5 7 10 7a9.8 9.8 0 0 0 4.2-.9"/></svg>';
  function mods() {
    const m = (S.settings && S.settings.prMods) || {}, all = Object.keys(MOD_N);
    const hidden = (m.hidden || []).filter((k) => MOD_N[k]), order = (m.order || all).filter((k) => MOD_N[k] && !hidden.includes(k));
    all.forEach((k) => { if (!order.includes(k) && !hidden.includes(k)) order.push(k); });
    // colonne de chaque module (0 = gauche, 1 = droite) : la même mise en page chez tes amis
    const cols = Object.assign({}, m.cols || {}), half = Math.ceil(order.length / 2); let n = [0, 0];
    order.forEach((k, i) => { if (cols[k] !== 0 && cols[k] !== 1) cols[k] = !m.cols ? (i < half ? 0 : 1) : n[0] <= n[1] ? 0 : 1; n[cols[k]]++; });   // sans réglage : même répartition qu'avant (première moitié à gauche)
    return { order, hidden, cols };
  }
  // deux vraies colonnes, dans l'ordre choisi
  const colsHTML = (order, cols, sec, attrs) => [0, 1].map((ci) => `<div class="pr-mods pr-col"${attrs ? ` data-list="show" data-col="${ci}"` : ''}>${order.filter((k) => (cols[k] || 0) === ci).map(sec).join('')}</div>`).join('');
  function setMods(m) { try { S.settings.prMods = m; persist(); } catch (e) { /* ignoré */ } publish(); }
  const pinned = () => ((S.settings && S.settings.prPins) || []).map((id) => (S.playlists || []).find((p) => p.id === id)).filter(Boolean);
  function nowHTML() {
    const t = S.queue && S.queue[S.qi]; if (!t) return '<div class="pr-empty">Rien en lecture.</div>';
    let pos = 0, playing = false; try { pos = curTime(); playing = !isPaused(); } catch (e) { /* ignoré */ }
    const d = t.duration || 0, f = (x) => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
    return `<div class="pr-now"><i${bg(t.image)}></i><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}</span><div class="pr-nbar"><em data-now="t">${f(pos)}</em><u><i data-now="b" style="width:${d ? Math.min(100, pos / d * 100) : 0}%"></i></u><em>${d ? f(d) : '–'}</em></div></div><small>${playing ? 'En lecture' : 'En pause'}</small></div>`;
  }
  function modsHTML(H) {
    const m = mods(), sec = (k, hid) => `<section class="pr-card pr-mod pr-m-${k}${hid ? ' hid' : ''}" data-mod="${k}">${H[k]}</section>`;
    return `<div class="pr-cols">${colsHTML(m.order, m.cols, (k) => sec(k), true)}</div>` +
      `<div class="pr-hidz"><div class="pr-hidh"><span>${EYE}Masqués</span><small>Toi seul les vois</small></div>` +
      `<div class="pr-mods" data-list="hide">${m.hidden.map((k) => sec(k, true)).join('')}</div><div class="pr-hide-empty">Tous les modules sont sur ton profil</div></div>`;
  }
  // ---------- glisser un module : il suit la souris, les autres se poussent en douceur ----------
  let DG = null;
  const flip = (fn) => {
    const ms = [...el.querySelectorAll('.pr-mod:not(.lift), .pr-ph, .pr-hide-empty')], before = new Map(ms.map((m) => [m, m.getBoundingClientRect()]));
    fn();
    ms.forEach((m) => { const a = before.get(m), b = m.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
      m.style.transition = 'none'; m.style.transform = `translate(${dx}px,${dy}px)`; m.getBoundingClientRect();
      m.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)'; m.style.transform = ''; });
  };
  document.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('#prof .pr-mod')) e.preventDefault(); });
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !el || DG) return; const m = e.target.closest && e.target.closest('#prof .pr-mod'); if (!m) return;
    if (e.target.closest('button, a, input, textarea, .pr-scroll [data-pr], [data-play]')) { /* on laisse le clic normal */ }
    DG = { m, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
    // au doigt : on garde le défilement normal ; un appui long (sans bouger) attrape le module
    if (e.pointerType === 'touch' || document.documentElement.classList.contains('mobile')) {
      const g = DG; g.touch = true; g.armed = false;
      g.tm = setTimeout(() => { if (DG === g && !g.on) { g.armed = true; m.classList.add('pr-armed'); try { navigator.vibrate && navigator.vibrate(12); } catch (x) { /* ignoré */ } } }, 380);
    }
  });
  // module attrapé au doigt : la page ne défile plus pendant qu'on le déplace
  document.addEventListener('touchmove', (e) => { if (DG && DG.touch && DG.armed) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointermove', (e) => {
    if (!DG) return;
    if (DG.touch && !DG.armed) {                       // le doigt bouge avant l'appui long : c'est un défilement
      if (Math.hypot(e.clientX - DG.x, e.clientY - DG.y) > 8) { clearTimeout(DG.tm); DG = null; }
      return;
    }
    if (!DG.on) {
      if (!DG.touch && Math.hypot(e.clientX - DG.x, e.clientY - DG.y) < 6) return;
      DG.m.classList.remove('pr-armed');
      const m = DG.m, r = m.getBoundingClientRect();
      DG.on = true; DG.dx = e.clientX - r.left; DG.dy = e.clientY - r.top;
      const ph = document.createElement('div'); ph.className = 'pr-ph'; ph.style.height = r.height + 'px'; DG.ph = ph;
      m.parentNode.insertBefore(ph, m);
      m.classList.add('lift'); m.style.width = r.width + 'px'; m.style.height = r.height + 'px'; m.style.left = r.left + 'px'; m.style.top = r.top + 'px';
      document.body.appendChild(m); el.classList.add('dragging'); document.body.style.cursor = 'grabbing';
    }
    e.preventDefault();
    const m = DG.m; m.style.left = (e.clientX - DG.dx) + 'px'; m.style.top = (e.clientY - DG.dy) + 'px';
    // le profil défile tout seul quand on approche des bords
    const pr = el.getBoundingClientRect(); if (e.clientY < pr.top + 60) el.scrollTop -= 14; else if (e.clientY > pr.bottom - 60) el.scrollTop += 14;
    const under = document.elementFromPoint(e.clientX, e.clientY); if (!under) return;
    const t = under.closest('#prof .pr-mod'), z = under.closest('#prof [data-list]'), hz = under.closest('#prof .pr-hidz');
    if (t && t !== DG.ph) {
      const r = t.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2, ref = after ? t.nextSibling : t;
      if (ref !== DG.ph && (after ? t.nextSibling !== DG.ph : t.previousSibling !== DG.ph)) flip(() => t.parentNode.insertBefore(DG.ph, ref));
    } else if (!t && (z || hz)) {
      const list = z || hz.querySelector('[data-list]');
      if (list && DG.ph.parentNode !== list) flip(() => list.appendChild(DG.ph));
      else if (list && list.lastElementChild !== DG.ph) { const last = list.lastElementChild; if (last && e.clientY > last.getBoundingClientRect().bottom) flip(() => list.appendChild(DG.ph)); }
    }
    const hzl = el.querySelector('.pr-hidz'); if (hzl) hzl.classList.toggle('dz', !!(DG.ph.closest('.pr-hidz')));
  }, { passive: false });
  const endDrag = () => {
    if (!DG) return; const g = DG; DG = null;
    clearTimeout(g.tm); g.m.classList.remove('pr-armed');
    if (!g.on) { if (g.armed) DG_SUPPRESS = Date.now(); return; }
    document.body.style.cursor = ''; const m = g.m, r = g.ph.getBoundingClientRect();
    m.style.transition = 'left .24s cubic-bezier(.2,.8,.2,1), top .24s cubic-bezier(.2,.8,.2,1), transform .24s, box-shadow .24s';
    m.style.left = r.left + 'px'; m.style.top = r.top + 'px'; m.classList.add('land');
    setTimeout(() => {
      if (!el) { m.remove(); return; }
      const hidden = !!g.ph.closest('.pr-hidz'); g.ph.replaceWith(m);
      m.classList.remove('lift', 'land'); m.classList.toggle('hid', hidden); m.removeAttribute('style'); el.classList.remove('dragging');
      const hz = el.querySelector('.pr-hidz'); if (hz) hz.classList.remove('dz');
      const ord = [], cols = {}; el.querySelectorAll('[data-list="show"]').forEach((l) => l.querySelectorAll('.pr-mod').forEach((n) => { ord.push(n.dataset.mod); cols[n.dataset.mod] = +l.dataset.col || 0; }));
      const hid = [...el.querySelectorAll('[data-list="hide"] .pr-mod')].map((n) => n.dataset.mod);
      setMods({ order: ord, hidden: hid, cols });
      g.moved = true; DG_SUPPRESS = Date.now();
    }, 250);
  };
  let DG_SUPPRESS = 0;
  document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
  // pas de clic parasite juste après avoir lâché un module
  document.addEventListener('click', (e) => { if (Date.now() - DG_SUPPRESS < 350 && e.target.closest && e.target.closest('#prof')) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('mouseover', (e) => {
    const card = e.target.closest && e.target.closest('#prof .pr-card'); if (!card) return;
    const c = e.target.closest('.pr-chip'), n = c && c.querySelector('[data-an]'), an = n ? n.dataset.an : '';
    card.classList.toggle('hl', !!an); card.querySelectorAll('.pr-bub').forEach((b) => b.classList.toggle('on', !!an && b.dataset.an === an));
  });
  setInterval(() => {
    if (!el) return; const b = el.querySelector('[data-now="b"]'), tt = el.querySelector('[data-now="t"]'); if (!b) return;
    const t = S.queue && S.queue[S.qi]; let pos = 0; try { pos = curTime(); } catch (e) { /* ignoré */ }
    if (t && t.duration) b.style.width = Math.min(100, pos / t.duration * 100) + '%'; if (tt) tt.textContent = Math.floor(pos / 60) + ':' + String(Math.floor(pos % 60)).padStart(2, '0');
  }, 1000);
  function pinPicker() {
    let sel = ((S.settings && S.settings.prPins) || []).filter((id) => (S.playlists || []).some((p) => p.id === id));
    const ov = document.createElement('div'); ov.className = 'pe-crop pr-pinov';
    const draw = () => {
      const ok = sel.length === 2 || sel.length === 4 || sel.length === 0;
      ov.innerHTML = `<div class="pr-pinw" role="dialog" aria-label="Épingler des playlists"><div class="pr-pinh"><b>Épingler des playlists</b><span>${sel.length}/4</span></div><small>2 ou 4 playlists, dans l’ordre où tu les choisis</small><div class="pr-pinl">` +
        ((S.playlists || []).map((p) => { const n = sel.indexOf(p.id) + 1, im = typeof mosaicImgs === 'function' ? mosaicImgs(p.tracks) : [], cv = p.cover || im[0] || '';
          return `<button class="pr-pini${n ? ' on' : ''}" data-pid="${esc(p.id)}"><i${bg(cv)}></i><div><b>${esc(p.name)}</b><span>${(p.tracks || []).length} titres</span></div><em>${n || ''}</em></button>`; }).join('') || '<div class="pr-empty">Crée d’abord une playlist.</div>') +
        `</div><div class="pr-pinf"><button data-pin="no">Annuler</button><button data-pin="ok" class="go"${ok ? '' : ' disabled'}>${sel.length ? 'Épingler' : 'Retirer les épingles'}</button></div></div>`;
    };
    ov.addEventListener('click', (e) => {
      e.stopPropagation(); const it = e.target.closest('[data-pid]'), bt = e.target.closest('[data-pin]');
      if (it) { const id = it.dataset.pid; sel = sel.includes(id) ? sel.filter((x) => x !== id) : sel.length < 4 ? [...sel, id] : sel; draw(); return; }
      if (bt && bt.dataset.pin === 'ok') { try { S.settings.prPins = sel; persist(); } catch (er) { /* ignoré */ } publish(); ov.remove(); paint(); return; }
      if ((bt && bt.dataset.pin === 'no') || e.target === ov) ov.remove();
    });
    if (window.sonoraOnAccent) window.sonoraOnAccent(); draw(); document.body.appendChild(ov);
  }
  function mainHTML() {
    const P = window.sonoraProfile && window.sonoraProfile.get ? window.sonoraProfile.get() : null;
    const name = (P && P.name) || 'Toi', handle = P ? '@' + String(P.name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '') : 'Profil local';
    const av = P && window.sonoraProfile.avatar ? window.sonoraProfile.avatar(P) : `<span class="pr-ini">${esc(name.slice(0, 1).toUpperCase())}</span>`;
    const s = stats(per); view = s;
    // téléphone : si ton compte (PC) a plus d'écoutes, on montre exactement les mêmes modules que sur le PC
    const RM = document.documentElement.classList.contains('mobile') && MINE && MINE.stats && (MINE.stats.plays || 0) > (stats('month').plays || 0) ? MINE : null;
    const INS = window.sonoraBadges && window.sonoraBadges.insights ? window.sonoraBadges.insights(PER[per][1]) : null, HW = stats('week'), HOT = HW.tracks[0] || null; view.hot = HOT;
    const rec = (S.recent && S.recent.length ? S.recent : Object.entries(PL.last).sort((a, b) => b[1] - a[1]).map(([k]) => PL.tr[k]).filter(Boolean)).slice(0, 5);
    const recHTML = rec.length ? rec.map((t, i) => rowT(t, i, 'rec', ago(PL.last[keyOf(t)]))).join('') : '<div class="pr-empty">Rien écouté pour l’instant.</div>';
    const artHTML = artistsBlock(s.artists.slice(0, 5), 'art') || '<div class="pr-empty">Écoute quelques titres : tes artistes préférés apparaîtront ici.</div>';
    const tr = s.tracks.slice(0, 10);
    const trHTML = tr.length ? tr.map((x, i) => rankT(x.t, i, 'top', x.n)).join('') : '<div class="pr-empty">Pas encore assez d’écoutes sur cette période.</div>';
    const pins = pinned(), pls = pins.length ? pins : (S.playlists || []).slice().sort((a, b) => (b.tracks || []).length - (a.tracks || []).length).slice(0, 3);
    const plHTML = (pins.length ? '' : `<button class="pr-pl lk" data-pr="liked">${ICO.heart}<div><b>Titres aimés</b><span>${(S.liked || []).length} titres</span></div></button>`) +
      pls.map((p) => { const im = typeof mosaicImgs === 'function' ? mosaicImgs(p.tracks) : []; const cover = p.cover ? `<span class="m" style="grid-template-columns:1fr"><i${bg(p.cover)}></i></span>` : im.length >= 4 ? `<span class="m">${im.map((u) => `<i${bg(u)}></i>`).join('')}</span>` : im[0] ? `<span class="m" style="grid-template-columns:1fr"><i${bg(im[0])}></i></span>` : '';
        return `<button class="pr-pl" data-pr="pl" data-id="${esc(p.id)}">${cover}<div><b>${esc(p.name)}</b><span>${(p.tracks || []).length} titres</span></div></button>`; }).join('');
    const myBio = window.sonoraBadges ? window.sonoraBadges.getBio() : '', ban = (() => { try { return localStorage.getItem('sonora.banner') || ''; } catch (e) { return ''; } })();
    return (ban ? `<div class="pr-banner" style="background-image:url('${ban}')"></div>` : '') + header(P, (P && P.display) || name, handle, av, RM ? Object.assign({}, s, { plays: RM.stats.plays || 0, secs: RM.stats.secs || 0 }) : s) + (() => { const bd = window.sonoraBadges ? window.sonoraBadges.bioCard(true, null, !!myBio) : ''; return `<div class="pr-bio${myBio || bd ? '' : ' empty'}"${PFS.style('b')}>${myBio ? esc(myBio) : ''}${bd}</div>`; })() +
      modsHTML({
        tr: `<h3>Top titres <small>${PER[per][0]}</small><span class="pr-tot">${dur(s.secs)}</span></h3><div class="pr-scroll">${trHTML}</div>`,
        art: `<h3>Top artistes <small>${PER[per][0]}</small></h3><div class="pr-artw">${artHTML}</div>`,
        rec: `<h3>Récents</h3>${recHTML}`,
        pls: `<h3>Playlists <small>${pins.length ? 'épinglées' : ''}</small><button class="pr-pin" data-pr="pinpick">${pins.length ? 'Modifier' : 'Épingler'}</button></h3><div class="pr-pls">${plHTML}</div>`,
        now: `<h3>En écoute</h3>${nowHTML()}`,
        hot: `<h3>Le son du moment</h3>${hotHTML(HOT)}`,
        gen: `<h3>Genres <small>${PER[per][0]}</small></h3>${genHTML(INS && INS.genres, INS && INS.gTotal)}`,
        map: `<h3>Carte du monde <small>${PER[per][0]}</small></h3>${mapHTML(INS && INS.conts, INS && INS.cTotal)}`,
        hrs: `<h3>Heures d’écoute</h3>${hrsHTML(INS && INS.hours)}`,
        quote: `<h3>Phrase épinglée</h3>${quoteHTML(getQuote(), true)}`,
        ...(RM ? (() => {
          const I = RM.ins || {}, o = {};
          if (RM.tracks && RM.tracks.length) o.tr = `<h3>Top titres <small>Mois</small><span class="pr-tot">${dur((RM.stats && RM.stats.secs) || 0)}</span></h3><div class="pr-scroll">${RM.tracks.map((t, i) => rankT(t, i, 'mtop', t.n)).join('')}</div>`;
          if (RM.artists && RM.artists.length) o.art = `<h3>Top artistes <small>Mois</small></h3><div class="pr-artw">${artistsBlock(RM.artists, 'mart')}</div>`;
          if (RM.recent && RM.recent.length) o.rec = `<h3>Récents</h3>${RM.recent.map((t, i) => rowT(t, i, 'mrec')).join('')}`;
          if (RM.hot) o.hot = `<h3>Le son du moment</h3>${hotHTML({ t: RM.hot, n: RM.hot.n || 0 }).replace('data-pr="hot"', 'data-pr="mhot"')}`;
          if (I.g && I.g.length) o.gen = `<h3>Genres <small>Mois</small></h3>${genHTML(I.g, I.gt)}`;
          if (I.c && Object.keys(I.c).length) o.map = `<h3>Carte du monde <small>Mois</small></h3>${mapHTML(I.c, I.ct)}`;
          if (I.h) o.hrs = `<h3>Heures d’écoute</h3>${hrsHTML(I.h)}`;
          return o;
        })() : {})
      });
  }
  function friendsHTML() {
    const top = `<div class="pr-sub"><button class="pr-ib round" data-pr="home" title="Retour" aria-label="Retour">${ICO.back}</button><h2>Amis</h2><span style="flex:1"></span><button class="pr-ib round" data-pr="close" title="Fermer" aria-label="Fermer">${ICO.x}</button></div>`;
    if (!token()) return top + `<section class="pr-card"><div class="pr-msg">Pour ajouter des amis et partager vos playlists, il te faut un compte Sonora (gratuit).</div><button class="pr-cta" data-pr="signup">Créer un compte ou se connecter</button></section>`;
    if (SOC.err === 'old') return top + `<section class="pr-card"><div class="pr-msg">Le serveur Sonora n’a pas encore la fonction « amis ». Il faut redéployer le relais (voir relay/README.md).</div></section>`;
    const person = (u, acts, sub) => `<div class="pr-person" ${acts ? '' : `data-pr="fview" data-id="${esc(u.id)}" role="button" tabindex="0"`}>${mini(u)}<div><b>${esc(u.name)}</b><span>${sub || ''}</span></div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
    const inc = SOC.incoming.map((u) => person(u, `<button class="pr-cta small" data-pr="acc" data-id="${esc(u.id)}">Accepter</button><button class="pr-cta small ghost" data-pr="dec" data-id="${esc(u.id)}">Refuser</button>`, 'veut être ton ami')).join('');
    const out = SOC.outgoing.map((u) => person(u, `<button class="pr-cta small ghost" data-pr="can" data-id="${esc(u.id)}">Annuler</button>`, 'demande envoyée')).join('');
    const fr = SOC.friends.map((u) => person(u, '', [u.discord, u.listening ? 'a écouté ' + u.listening.title + ' – ' + (u.listening.artist || '') : ''].filter(Boolean).join(' · ') || 'Voir son profil')).join('');
    return top + `<div class="pr-add"><span class="pr-sic">${ICO.search}</span><input id="pr-fname" placeholder="Cherche le pseudo Sonora de ton ami" maxlength="24" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="${!!FS.q}" aria-controls="pr-fres"></div><div id="pr-fres" role="listbox">${fresHTML()}</div>` +
      (SOC.err === 'net' ? '<div class="pr-msg">Serveur injoignable pour le moment.</div>' : '') +
      `<div class="pr-grid"><section class="pr-card"><h3>Tes amis <small>${SOC.friends.length}</small></h3>${fr || '<div class="pr-empty">Ajoute un ami avec son pseudo Sonora. Il recevra une demande.</div>'}</section>` +
      `<section class="pr-card"><h3>Demandes</h3>${inc || out ? inc + out : '<div class="pr-empty">Aucune demande en attente.</div>'}</section></div>`;
  }
  function friendHTML() {
    const f = friendCard; const u = (f && f.user) || {}, c = (f && f.card) || null;
    const fonts = (c && c.fonts) || {}, dname = (c && c.display) || u.name || '…', avu = AV.get(u.id);
    const handle = '@' + String(u.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
    const av = avu ? `<span class="pr-ini" style="background:center / cover url('${esc(avu)}')"></span>` : `<span class="pr-ini" style="background:${esc(u.color || 'var(--accent)')}">${esc(String(u.name || '?').slice(0, 1).toUpperCase())}</span>`;
    const medal = c && c.rank && c.rank.lvl && window.sonoraBadges ? window.sonoraBadges.medalHTML(c.rank.lvl, false) : '';
    const st = c && c.stats ? ` · ${c.stats.plays} écoute${c.stats.plays > 1 ? 's' : ''} · ${dur(c.stats.secs)} d’écoute ce mois-ci` : '';
    // même en-tête que ton profil : bannière avec fondu, grande photo + rank, nom dans sa typo
    const head = (c && c.banner ? `<div class="pr-banner" style="background-image:url('${esc(c.banner)}')"></div>` : '') +
      `<button class="pr-x pr-back" data-pr="friends" title="Retour à tes amis" aria-label="Retour à tes amis">${ICO.back}</button>` +
      `<button class="pr-x" data-pr="close" title="Fermer" aria-label="Fermer">${ICO.x}</button>` +
      `<div class="pr-top pr-ftop"><div class="pr-av">${av}${medal}</div><div class="pr-id"><h2${PFS.style('n', fonts)}>${esc(dname)}</h2><span>${esc(handle)}${st}</span></div>` +
      `<div class="pr-right"><div class="pr-btns">${c && c.discord ? `<span class="pr-dc" style="cursor:default">${ICO.disc}${esc(c.discord)}</span>` : ''}` +
      `<button class="pr-fr pr-unf" data-pr="unf" data-id="${esc(u.id || '')}" title="Retirer des amis">Retirer des amis</button></div></div></div>`;
    if (!f) return head + '<div class="pr-msg">Chargement…</div>';
    if (!c) return head + '<div class="pr-msg">Ton ami n’a encore rien partagé. Ses infos apparaîtront dès qu’il ouvrira Sonora.</div>';
    const hid = (w) => `<div class="pr-empty">${esc(u.name)} a choisi de ne pas montrer ${w}.</div>`;
    const arts = c.artists ? (artistsBlock(c.artists, 'fart') || '<div class="pr-empty">Rien pour l’instant.</div>') : hid('ses tops');
    const trs = c.tracks ? (c.tracks.map((t, i) => rankT(t, i, 'ftop', t.n)).join('') || '<div class="pr-empty">Rien pour l’instant.</div>') : hid('ses tops');
    const rec = c.recent ? (c.recent.map((t, i) => rowT(t, i, 'frec')).join('') || '<div class="pr-empty">Rien pour l’instant.</div>') : hid('ses écoutes récentes');
    const plCov = (p) => { const im = p.imgs || []; return im.length >= 4 ? `<span class="m">${im.slice(0, 4).map((x) => `<i${bg(x)}></i>`).join('')}</span>` : im[0] ? `<span class="m" style="grid-template-columns:1fr"><i${bg(im[0])}></i></span>` : ''; };
    // mêmes cartes que sur ton profil ; on fait défiler pour voir les autres
    const pls = c.playlists ? (c.playlists.length ? `<div class="pr-pls pr-fpls">${c.playlists.map((p, i) => `<div class="pr-pl" role="button" tabindex="0" data-pr="fplay" data-i="${i}" title="Écouter « ${esc(p.name)} »">${plCov(p)}<button class="pr-fadd" data-pr="fcopy" data-i="${i}" title="Ajouter à mes playlists" aria-label="Ajouter « ${esc(p.name)} » à mes playlists">${ICO.plus}</button><div><b>${esc(p.name)}</b><span>${p.n} titres</span></div></div>`).join('')}</div>` : '<div class="pr-empty">Aucune playlist.</div>') : hid('ses playlists');
    const fb = window.sonoraBadges && window.sonoraBadges.fromShared(c);
    const bd = fb && fb.list.length ? window.sonoraBadges.bioCard(false, fb, !!c.bio) : '';
    const bio = c.bio || bd ? `<div class="pr-bio"${PFS.style('b', fonts)}>${c.bio ? esc(c.bio) : ''}${bd}</div>` : '';
    // ses modules, dans son ordre à lui (ceux qu'il a masqués ne sont pas partagés)
    const I = c.ins || {}, hidden = (c.mods && c.mods.hidden) || [];
    const ex = {
      tr: `<h3>Top titres <small>Mois</small></h3><div class="pr-scroll">${trs}</div>`,
      art: `<h3>Top artistes <small>Mois</small></h3><div class="pr-artw">${arts}</div>`,
      rec: `<h3>Récents</h3>${rec}`,
      pls: `<h3>Playlists</h3>${pls}`,
      hot: c.hot ? `<h3>Le son du moment</h3>${hotHTML({ t: c.hot, n: c.hot.n || 0 }).replace('data-pr="hot"', 'data-pr="fhot"')}` : '',
      gen: I.g && I.g.length ? `<h3>Genres <small>Mois</small></h3>${genHTML(I.g, I.gt)}` : '',
      map: I.c && Object.keys(I.c).length ? `<h3>Carte du monde <small>Mois</small></h3>${mapHTML(I.c, I.ct)}` : '',
      hrs: I.h ? `<h3>Heures d’écoute</h3>${hrsHTML(I.h)}` : '',
      quote: c.quote ? `<h3>Phrase épinglée</h3>${quoteHTML(c.quote, false, fonts)}` : ''
    };
    const order = (c.mods && Array.isArray(c.mods.order) ? c.mods.order : ['hot', 'quote', 'tr', 'art', 'rec', 'pls', 'gen', 'map', 'hrs']).filter((k) => ex[k] && !hidden.includes(k));
    Object.keys(ex).forEach((k) => { if (ex[k] && !order.includes(k) && !hidden.includes(k) && !(c.mods && c.mods.order)) order.push(k); });
    // même mise en page que chez lui : ses deux colonnes, dans son ordre
    const fc = Object.assign({}, (c.mods && c.mods.cols) || {}); { const n = [0, 0]; order.forEach((k) => { if (fc[k] !== 0 && fc[k] !== 1) fc[k] = n[0] <= n[1] ? 0 : 1; n[fc[k]]++; }); }
    return head + bio + compatHTML(c) + `<div class="pr-cols pr-fx">${colsHTML(order, fc, (k) => `<section class="pr-card pr-m-${k}">${ex[k]}</section>`)}</div>`;
  }
  function pics() {
    if (!el || !window.dzArtistInfo) return;
    view.artists.slice(0, 5).forEach((a) => {
      const k = a.name.toLowerCase(); if (ART.has(k)) return; ART.set(k, a.img || '');
      window.dzArtistInfo(a.name).then((r) => { if (!r || !r.pic) return; ART.set(k, r.pic); if (el) el.querySelectorAll('[data-an]').forEach((n) => { if (n.dataset.an.toLowerCase() === k) n.style.backgroundImage = `url('${r.pic}')`; }); }).catch(() => {});
    });
  }
  function paint() {
    if (!el) return;
    const inp = document.getElementById('pr-fname'), keep = inp ? inp.value : '', foc = inp && document.activeElement === inp;
    if (mode !== 'friends') { FS.q = ''; FS.users = []; }
    el.innerHTML = mode === 'friends' ? friendsHTML() : mode === 'friend' ? friendHTML() : mainHTML(); pics();
    // téléphone : les ronds des artistes en haut du module (pour le style, on ne clique pas dessus), les noms restent cliquables
    if (document.documentElement.classList.contains('mobile')) el.querySelectorAll('.pr-artw').forEach((w) => {
      const ims = [...w.querySelectorAll('.pr-chip i')].map((i) => i.getAttribute('style') || '').slice(0, 5); if (!ims.length) return;
      const r = document.createElement('span'); r.className = 'm-bubs'; r.setAttribute('aria-hidden', 'true');
      r.innerHTML = ims.map((st, k) => `<i style="${st.replace(/"/g, '&quot;')};--k:${k}"></i>`).join(''); w.prepend(r);
    });
    const n = document.getElementById('pr-fname'); if (n) { n.value = keep; if (foc) n.focus(); }
  }
  function open() {
    pullMine(true);
    if (el) return close();
    save(); mode = 'main'; visOpen = false;
    veil = document.createElement('div'); veil.id = 'prof-veil'; document.body.appendChild(veil);
    el = document.createElement('div'); el.id = 'prof'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ton profil');
    document.body.appendChild(el); paint(); refreshSoc(); publish();
  }
  function close() { if (window.sonoraProfEdit) window.sonoraProfEdit.close(true); if (window.sonoraBadges && window.sonoraBadges.closeSide) window.sonoraBadges.closeSide(); if (!el) return; const e = el, v = veil; el = null; veil = null; e.classList.add('out'); if (v) v.remove(); setTimeout(() => e.remove(), 170); }
  const errMsg = (e) => ({ not_found: 'Aucun compte Sonora avec ce pseudo.', self: 'C’est ton propre pseudo 🙂', too_many: 'Tu as atteint le nombre maximum d’amis.', no_account: 'Connecte-toi à ton compte Sonora d’abord.', bad_route: 'Le serveur Sonora doit être mis à jour (relay).' }[e.message] || 'Impossible pour le moment, réessaie.');
  // ---------- recherche d'amis : seulement des comptes qui existent, avec leur vraie photo ----------
  const FS = { q: '', users: [], busy: false, err: '', t: 0, seq: 0 };
  function fresHTML() {
    if (!FS.q) return '';
    if (FS.err === 'old') return '<div class="pr-fr-msg">Le serveur Sonora doit être mis à jour pour la recherche d’amis (relay/worker.js).</div>';
    if (FS.err) return '<div class="pr-fr-msg">Recherche impossible pour le moment.</div>';
    if (FS.busy && !FS.users.length) return '<div class="pr-fr-msg">Recherche…</div>';
    if (!FS.users.length) return `<div class="pr-fr-msg">Aucun compte Sonora « ${esc(FS.q)} ».</div>`;
    return FS.users.map((u, i) => { const a = AV.get(u.id);
      const btn = u.state === 'friends' ? '<span class="pr-fst">Ami</span>' : u.state === 'sent' ? '<span class="pr-fst">Demande envoyée</span>' : u.state === 'incoming' ? `<button class="pr-cta small" data-pr="acc" data-id="${esc(u.id)}">Accepter</button>` : `<button class="pr-cta small" data-pr="addid" data-id="${esc(u.id)}" data-n="${esc(u.name)}">Ajouter</button>`;
      return `<div class="pr-fres-i${i === 0 ? ' first' : ''}" role="option"><span class="pr-mini"${a ? bg(a) : ` style="background:${esc(u.color || 'var(--accent)')}"`}>${a ? '' : esc(String(u.name || '?').slice(0, 1).toUpperCase())}</span><div><b>${esc(u.name)}</b><span>@${esc(String(u.name).toLowerCase())}</span></div>${btn}</div>`; }).join('');
  }
  const drawRes = () => { const r = document.getElementById('pr-fres'); if (r) r.innerHTML = fresHTML(); const i = document.getElementById('pr-fname'); if (i) i.setAttribute('aria-expanded', !!FS.q); };
  function searchFriends(q) {
    FS.q = q.trim(); clearTimeout(FS.t); FS.err = '';
    if (FS.q.length < 2) { FS.users = []; FS.busy = false; if (!FS.q) FS.q = ''; drawRes(); return; }
    FS.busy = true; drawRes();
    FS.t = setTimeout(async () => {
      const my = ++FS.seq;
      try {
        const r = await soc('search', { q: FS.q }); if (my !== FS.seq) return;
        FS.users = r.users || []; FS.busy = false; drawRes();
        FS.users.forEach((u) => { if (u.hasAv && !AV.has(u.id)) { AV.set(u.id, ''); soc(SOC.friends.some((f) => f.id === u.id) ? 'avatar' : 'pavatar', { id: u.id }).then((x) => { if (x.avatar) { AV.set(u.id, x.avatar); drawRes(); } }).catch(() => {}); } });
      } catch (e) { if (my !== FS.seq) return; FS.busy = false; FS.users = []; FS.err = e.message === 'bad_op' || e.status === 400 ? 'old' : 'net'; drawRes(); }
    }, 280);
  }
  async function addFriend(id, n) {
    // Entrée : seulement si le pseudo tapé correspond exactement à un compte trouvé
    if (!id) { const u = FS.users.find((x) => x.name.toLowerCase() === FS.q.toLowerCase()) || (FS.users.length === 1 ? FS.users[0] : null); if (!u) { toast(FS.q.length >= 2 ? 'Choisis un compte dans la liste : aucun compte Sonora ne s’appelle « ' + FS.q + ' ».' : 'Tape au moins 2 lettres.'); return; } if (u.state !== 'none') return; id = u.id; n = u.name; }
    try { const r = await soc('request', { id }); toast(r.state === 'friends' ? 'Vous êtes maintenant amis avec ' + n + '\u00a0!' : 'Demande envoyée à ' + n); const u = FS.users.find((x) => x.id === id); if (u) u.state = r.state === 'friends' ? 'friends' : 'sent'; drawRes(); refreshSoc(); }
    catch (e) { toast(errMsg(e)); }
  }
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'pr-fname') searchFriends(e.target.value); });
  async function openFriend(id) {
    mode = 'friend'; friendCard = null; paint();
    try { friendCard = await soc('view', { id }); if (!AV.has(id) && friendCard.user && friendCard.user.hasAv) soc('avatar', { id }).then((r) => { if (r.avatar) { AV.set(id, r.avatar); paint(); } }).catch(() => {}); }
    catch (e) { toast(errMsg(e)); mode = 'friends'; }
    paint();
  }
  const openArtist = (an) => {
    if (!an || !window.dzArtistInfo) return; close();
    window.dzArtistInfo(an).then((r) => { if (!r || !r.id) { toast('Artiste introuvable'); return; } const t = document.createElement('div'); t.dataset.lv = 'artist'; t.dataset.id = r.id; t.hidden = true; document.getElementById('main').appendChild(t); t.click(); t.remove(); });
  };
  let bypass = false;
  document.addEventListener('click', async (e) => {
    const dock = e.target.closest('#acct-dock [data-d="menu"]');
    if (dock && !bypass) { e.stopImmediatePropagation(); e.preventDefault(); open(); return; }
    if (!el) return;
    if (e.target.closest('#prof-edit, .pe-crop, .crp, [data-bd]')) return;   // panneau « Modifier le profil »
    const b = e.target.closest('[data-pr]');
    if (!b) { if (e.target.closest('#prof')) { if ((visOpen && !e.target.closest('.pr-pop')) || perOpen) { visOpen = false; perOpen = false; paint(); } return; } close(); return; }
    const a = b.dataset.pr, i = +b.dataset.i, id = b.dataset.id;
    const C = friendCard && friendCard.card;
    switch (a) {
      case 'permenu': perOpen = !perOpen; paint(); return;
      case 'per': perOpen = false; per = b.dataset.p; try { S.settings.profPer = per; persist(); } catch (err) { /* ignoré */ } paint(); return;
      case 'close': close(); return;
      case 'edit': if (window.sonoraProfEdit) { window.sonoraProfEdit.open(); return; } break;
      case 'discord': if (document.documentElement.classList.contains('mobile')) { dcConnect(); return; } break;
      case 'pinpick': pinPicker(); return;
      case 'home': mode = 'main'; paint(); return;
      case 'friends': mode = 'friends'; visOpen = false; paint(); refreshSoc(); return;
      case 'vis': visOpen = !visOpen; paint(); return;
      case 'vt': { const v = VIS(); v[b.dataset.k] = !v[b.dataset.k]; S.settings.profVis = v; try { persist(); } catch (err) { /* ignoré */ } paint(); publish(); return; }
      case 'share': {
        const P = window.sonoraProfile && window.sonoraProfile.get && window.sonoraProfile.get();
        if (!token() || !P) { toast('Crée un compte Sonora pour partager ton profil'); return; }
        const txt = `Ajoute-moi sur Sonora ! Mon pseudo : ${P.name}`;
        try { await navigator.clipboard.writeText(txt); toast('Copié : envoie-le à tes potes'); } catch (err) { toast(txt); }
        return;
      }
      case 'addf': addFriend(); return;
      case 'addid': addFriend(b.dataset.id, b.dataset.n); return;
      case 'acc': case 'dec': case 'can': case 'unf':
        if (a === 'unf' && !confirm('Retirer cette personne de tes amis ?')) return;
        try { await soc({ acc: 'accept', dec: 'decline', can: 'cancel', unf: 'remove' }[a], { id }); toast({ acc: 'Ami ajouté', dec: 'Demande refusée', can: 'Demande annulée', unf: 'Ami retiré' }[a]); if (a === 'unf') mode = 'friends'; refreshSoc(); }
        catch (err) { toast(errMsg(err)); }
        return;
      case 'fview': openFriend(id); return;
      case 'rec': { const l = S.recent && S.recent.length ? S.recent : Object.entries(PL.last).sort((x, y) => y[1] - x[1]).map(([k]) => PL.tr[k]).filter(Boolean); playFrom(l, i, 'Écoutés récemment'); return; }
      case 'qplay': { const q = getQuote(); if (q && q.track) playFrom([q.track], 0, 'Phrase épinglée'); return; }
      case 'fqplay': if (C && C.quote && C.quote.track) playFrom([C.quote.track], 0, 'Phrase épinglée de ' + friendCard.user.name); return;
      case 'hot': if (view.hot) playFrom([view.hot.t], 0, 'Le son du moment'); return;
      case 'top': playFrom(view.tracks.slice(0, 50).map((x) => x.t), i, 'Tes titres les plus écoutés'); return;
      case 'fhot': if (C && C.hot) playFrom([C.hot], 0, 'Son du moment de ' + friendCard.user.name); return;
      case 'ftop': if (C && C.tracks) playFrom(C.tracks, i, 'Top de ' + friendCard.user.name); return;
      case 'frec': if (C && C.recent) playFrom(C.recent, i, 'Écoutes de ' + friendCard.user.name); return;
      case 'fplay': if (C && C.playlists && C.playlists[i]) playFrom(C.playlists[i].tracks || [], 0, C.playlists[i].name); return;
      case 'fcopy': {
        const p = C && C.playlists && C.playlists[i]; if (!p) return;
        const fix = (t) => { const o = Object.assign({}, t); delete o.n; if (o.source === 'youtube' && !o.videoId && !o.src) o.lazy = true; return o; };   // la vidéo YouTube sera cherchée à la lecture
        const np = { id: uid(), name: p.name + ' (' + friendCard.user.name + ')', tracks: (p.tracks || []).filter((t) => t && typeof t === 'object').map(fix), createdAt: Date.now() };
        if (p.cover) np.cover = p.cover;
        S.playlists.push(np);
        try { persist(); renderPlaylists(); } catch (err) { /* ignoré */ }
        toast('Playlist ajoutée à ta bibliothèque'); return;
      }
      case 'art': openArtist(view.artists[i] && view.artists[i].name); return;
      case 'mtop': if (MINE && MINE.tracks) playFrom(MINE.tracks, i, 'Ton top du mois'); return;
      case 'mrec': if (MINE && MINE.recent) playFrom(MINE.recent, i, 'Tes écoutes récentes'); return;
      case 'mhot': if (MINE && MINE.hot) playFrom([MINE.hot], 0, 'Le son du moment'); return;
      case 'mart': openArtist(MINE && MINE.artists && MINE.artists[i] && MINE.artists[i].name); return;
      case 'fart': openArtist(C && C.artists && C.artists[i] && C.artists[i].name); return;
    }
    close();
    const st = window.sonoraSettings;
    if (a === 'liked') go('liked');
    else if (a === 'pl') go('playlist', id);
    else if (a === 'edit') { if (st && st.open) st.open('compte'); }
    else if (a === 'signup') { if (window.sonoraProfile && window.sonoraProfile.open) window.sonoraProfile.open(); }
    else if (a === 'menu' || a === 'discord') { const d = document.querySelector('#acct-dock [data-d="menu"]'); if (d) { bypass = true; setTimeout(() => { d.click(); bypass = false; }, 180); } }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (!el) return;
    if (e.key === 'Escape') { if (visOpen) { visOpen = false; paint(); } else close(); }
    if (e.key === 'Enter' && e.target && e.target.id === 'pr-fname') addFriend();
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('.pr-pl[role="button"]')) { e.preventDefault(); e.target.click(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.dataset && e.target.dataset.pr === 'fview') { e.preventDefault(); openFriend(e.target.dataset.id); }
  });
  setInterval(() => { if (token() && !el && !document.hidden) refreshSoc(); }, 60 * 1000);   // demandes reçues : vérifiées chaque minute (notification en haut à droite)
  window.sonoraStats = { open, close, stats, repaint: () => paint() };
  // pour la recherche (filtre « Utilisateurs ») : liste des amis, photos, ouverture d'une fiche, demande d'ami par pseudo
  window.sonoraFriends = {
    has: () => !!token(), list: () => (SOC.friends || []).slice(), av: (id) => AV.get(id) || '',
    open: (id) => { open(); openFriend(id); },
    add: async (n) => { n = String(n || '').trim(); if (!n) return; try { const r = await soc('request', { name: n }); toast(r.state === 'friends' ? 'Vous êtes maintenant amis\u00a0!' : 'Demande envoyée à ' + n); refreshSoc(); } catch (e) { toast(errMsg(e)); } },
  };
  if (token()) setTimeout(() => { if (!SOC.loaded) refreshSoc(); }, 4000);
})();
