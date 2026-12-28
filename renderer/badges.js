// Sonora : rank (niveaux 1 à 50 selon le temps d'écoute) et badges (12 badges, 5 gemmes chacun).
// Tout est calculé sur cet ordinateur ; le profil partagé avec les amis reçoit le rank, la bio et les badges débloqués.
(() => {
  const GEMS = ['amethyste', 'emeraude', 'saphir', 'rubis', 'diamant'];
  const GEMN = ['Améthyste', 'Émeraude', 'Saphir', 'Rubis', 'Diamant'];
  const GEMC = ['#a970ff', '#2fd389', '#4d8dff', '#ff4d6d', '#bfe7ff'];
  const img = (id, t, locked) => `badges/${id}/${GEMS[Math.max(0, Math.min(4, t))]}${locked ? '-verrouille' : ''}.webp`;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ld = (k, d) => { try { return typeof load === 'function' ? load(k, d) : (JSON.parse(localStorage.getItem(k)) ?? d); } catch (e) { return d; } };
  const sv = (k, v) => { try { if (typeof store === 'function') store(k, v); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignoré */ } };
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const tkey = (t) => (String(t.title || '') + '|' + String(t.artist || '')).toLowerCase();
  const mainArtist = (a) => String(a || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\/)\s*/i)[0].trim();

  // ---------- mémoire des badges ----------
  const KEY = 'sonora.badges';
  const B = Object.assign({ early: {}, night: {}, slot: {}, mic: {}, micAcc: {}, shares: 0, genres: {}, digs: {}, conts: {}, seen: {}, q: [], done: {}, best: {}, lvl: 0, init: 0 }, ld(KEY, {}) || {});
  if (!Array.isArray(B.hr) || B.hr.length !== 24) B.hr = Array(24).fill(0);   // secondes écoutées par heure de la journée
  B.tg = B.tg || {};   // genres de chaque titre (pour le module « Genres »)
  let dirty = false; const save = () => { if (!dirty) return; dirty = false; sv(KEY, B); };
  setInterval(save, 15000); window.addEventListener('beforeunload', save);

  // ---------- suivi en direct (chaque seconde pendant la lecture) ----------
  let curK = '', acc = 0, queued = false;
  setInterval(() => {
    const t = typeof S !== 'undefined' && S.queue && S.queue[S.qi]; if (!t) return;
    let playing = false; try { playing = !isPaused(); } catch (e) { /* ignoré */ }
    const k = tkey(t); if (k !== curK) { curK = k; acc = 0; queued = false; }
    if (!playing) return;
    acc++;
    const h = new Date().getHours(), d = today();
    B.hr[h]++; dirty = true;
    // 5 minutes d'écoute dans le créneau suffisent pour compter le matin / la nuit
    const sl = h >= 5 && h < 7 ? 'e' : h < 5 ? 'n' : '';
    if (sl) { const sk = sl + d; B.slot[sk] = (B.slot[sk] || 0) + 1; if (B.slot[sk] >= 300) { (sl === 'e' ? B.early : B.night)[d] = 1; } dirty = true; }
    // paroles ouvertes en plein écran : 30 s sur un titre = 1 titre « chanté »
    const fs = document.getElementById('fs');
    if (fs && !fs.classList.contains('hidden') && !B.mic[k]) { B.micAcc[k] = (B.micAcc[k] || 0) + 1; if (B.micAcc[k] >= 30) { B.mic[k] = 1; delete B.micAcc[k]; } dirty = true; }
    // titre écouté 30 s : on ira chercher son genre, son artiste et son pays (une seule fois par titre)
    if (!queued && acc >= 30) { queued = true; if (!B.done[k] && !B.q.some((x) => x.k === k) && t.artist) { B.q.push({ k, a: mainArtist(t.artist), ti: t.title, dz: t.dzid || (/^dz:/.test(String(t.id)) ? String(t.id).slice(3) : '') }); if (B.q.length > 300) B.q.shift(); dirty = true; } }
  }, 1000);
  // nettoyage des vieux compteurs de créneaux
  { const lim = today() - 3; Object.keys(B.slot).forEach((sk) => { if (+sk.slice(1) < lim) delete B.slot[sk]; }); }

  // partager un titre, une playlist ou ton profil (menus « … lien / partager »)
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#menu button[data-mi], [data-pr="share"], [data-pr="fcopy"]'); if (!b) return;
    if (b.matches('[data-pr]') || /partag|lien/i.test(b.textContent || '')) { B.shares++; dirty = true; setTimeout(check, 500); }
  }, true);

  // ---------- infos en ligne : genre (Deezer), fans de l'artiste (Deezer), pays (MusicBrainz) ----------
  const CONT = {
    eu: 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA XK',
    af: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
    as: 'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE',
    na: 'AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI',
    sa: 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
    oc: 'AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS'
  };
  const contOf = (cc) => { cc = String(cc || '').toUpperCase(); for (const [c, l] of Object.entries(CONT)) if (l.split(' ').includes(cc)) return c; return ''; };
  const dz = (p) => window.api.fetchJson('https://api.deezer.com' + p);
  const A = (B.art = B.art || {});   // par artiste : { f: fans, c: continent }
  async function enrich(it) {
    let tr = null;
    if (it.dz) tr = await dz('/track/' + it.dz).catch(() => null);
    if (!tr || tr.error) { const s = await dz('/search?limit=1&q=' + encodeURIComponent(`artist:"${it.a}" track:"${it.ti}"`)).catch(() => null); const id = s && s.data && s.data[0] && s.data[0].id; tr = id ? await dz('/track/' + id).catch(() => null) : null; }
    if (tr && !tr.error) {
      if (tr.album && tr.album.id) { const al = await dz('/album/' + tr.album.id).catch(() => null); const gs = ((al && al.genres && al.genres.data) || []).map((g) => g && g.name).filter((n) => n && !/^tous$/i.test(n)); gs.forEach((n) => { B.genres[n] = 1; }); B.tg[it.k] = gs.slice(0, 3); }
      const ak = it.a.toLowerCase();
      if (tr.artist && tr.artist.id && (!A[ak] || A[ak].f == null)) { const ar = await dz('/artist/' + tr.artist.id).catch(() => null); if (ar && !ar.error) A[ak] = Object.assign(A[ak] || {}, { f: ar.nb_fan || 0 }); }
      if (A[ak] && A[ak].f != null && A[ak].f < 1000) B.digs[it.k] = 1;   // « pépite » : artiste de moins de 1000 fans
    }
    const ak = it.a.toLowerCase();
    if (!A[ak] || A[ak].c == null) {
      const mb = await window.api.fetchJson('https://musicbrainz.org/ws/2/artist/?fmt=json&limit=1&query=' + encodeURIComponent(`artist:"${it.a}"`));   // une erreur (503 : trop de demandes) = on réessaiera plus tard
      const x = mb && mb.artists && mb.artists[0];
      const cc = x && x.score >= 90 ? (x.country || (x.area && x.area['iso-3166-1-codes'] && x.area['iso-3166-1-codes'][0]) || '') : '';
      A[ak] = Object.assign(A[ak] || {}, { c: contOf(cc) });
    }
    if (A[ak] && A[ak].c) B.conts[A[ak].c] = 1;
  }
  let busy = false, pauseTil = 0;
  setInterval(async () => {
    if (busy || !B.q.length || !window.api || !window.api.fetchJson || !navigator.onLine || Date.now() < pauseTil) return;
    busy = true; const it = B.q[0];
    try { await enrich(it); B.done[it.k] = 1; B.q.shift(); }
    catch (e) { if (/HTTP (503|429)/.test(String(e && e.message))) pauseTil = Date.now() + 90000;   // le serveur demande de ralentir : pause d'1 min 30
      it.tries = (it.tries || 0) + 1; B.q.shift(); if (it.tries < 4) B.q.push(it); }
    dirty = true; busy = false; check();
  }, 3500);   // doucement : MusicBrainz demande au plus 1 requête par seconde

  // titres déjà analysés avant le module « Genres » : on va rechercher leur genre (les plus écoutés d'abord, une seule fois)
  if (!B.tgFill) {
    try {
      const PL = ld('sonora.plays', {}) || {}, sum = {};
      for (const [ek, v] of Object.entries(PL.ev || {})) { const i = ek.lastIndexOf('|'), t = (PL.tr || {})[ek.slice(0, i)]; if (t && t.artist) { const k = tkey(t); sum[k] = sum[k] || { t, s: 0 }; sum[k].s += (v && v[0]) || 0; } }
      Object.entries(sum).sort((a, b) => b[1].s - a[1].s).slice(0, 80).forEach(([k, x]) => { if (!B.tg[k] && !B.q.some((y) => y.k === k)) { delete B.done[k]; B.q.push({ k, a: mainArtist(x.t.artist), ti: x.t.title, dz: x.t.dzid || (/^dz:/.test(String(x.t.id)) ? String(x.t.id).slice(3) : '') }); } });
      B.tgFill = 1; dirty = true;
    } catch (e) { /* ignoré */ }
  }
  // ---------- pour les modules du profil : genres, continents, heures ----------
  const CONT_N = { eu: 'Europe', na: 'Amérique du Nord', sa: 'Amérique du Sud', af: 'Afrique', as: 'Asie', oc: 'Océanie' };
  function insights(days) {
    const PL = ld('sonora.plays', {}) || {}, lim = today() - (days || 30), g = {}, c = {}; let gs = 0, cs = 0;
    for (const [ek, v] of Object.entries(PL.ev || {})) {
      const i = ek.lastIndexOf('|'); if (+ek.slice(i + 1) <= lim) continue;
      const t = (PL.tr || {})[ek.slice(0, i)], sec = (v && v[0]) || 0; if (!t || !sec) continue;
      const tg = B.tg[tkey(t)]; if (tg && tg.length) { tg.forEach((n) => { g[n] = (g[n] || 0) + sec / tg.length; }); gs += sec; }
      const a = A[mainArtist(t.artist).toLowerCase()]; if (a && a.c) { c[a.c] = (c[a.c] || 0) + sec; cs += sec; }
    }
    return { genres: Object.entries(g).sort((a, b) => b[1] - a[1]), gTotal: gs, conts: c, cTotal: cs, hours: B.hr.slice() };
  }

  // ---------- calculs ----------
  function playStats() {
    const PL = ld('sonora.plays', {}) || {}, ev = PL.ev || {}, tr = PL.tr || {};
    let secs = 0; const days = {}, arts = {};
    for (const [ek, v] of Object.entries(ev)) {
      const i = ek.lastIndexOf('|'), d = +ek.slice(i + 1), s = (v && v[0]) || 0, n = (v && v[1]) || 0;
      secs += s; days[d] = (days[d] || 0) + s;
      const t = tr[ek.slice(0, i)]; const an = t && mainArtist(t.artist).toLowerCase(); if (an) arts[an] = (arts[an] || 0) + n;
    }
    const ds = Object.keys(days).filter((d) => days[d] >= 60).map(Number).sort((a, b) => a - b);
    let best = 0, run = 0, prev = null; ds.forEach((d) => { run = prev != null && d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; });
    return { secs, maxDay: Math.max(0, ...Object.values(days)), streak: best, topArt: Math.max(0, ...Object.values(arts)) };
  }
  const BADGES = [
    { id: 'cassettes', name: 'Collectionneur', what: 'titres aimés', th: [10, 25, 50, 100, 200], v: () => ((typeof S !== 'undefined' && S.liked) || []).length },
    { id: 'micro', name: 'Karaoké', what: 'titres écoutés avec les paroles', th: [5, 25, 50, 100, 250], v: () => Object.keys(B.mic).length },
    { id: 'note', name: 'Bâtisseur', what: 'playlists créées', th: [5, 10, 20, 50, 100], v: () => ((typeof S !== 'undefined' && S.playlists) || []).length },
    { id: 'couronne', name: 'Fan n°1', what: 'écoutes de ton artiste préféré', th: [20, 100, 250, 500, 1000], v: (p) => p.topArt },
    { id: 'eclair', name: 'Marathon', what: 'heures d’écoute en une journée', th: [1, 2, 4, 6, 8], v: (p) => Math.floor(p.maxDay / 3600) },
    { id: 'serie', name: 'Série en feu', what: 'jours d’écoute d’affilée', th: [7, 14, 30, 100, 365], v: (p) => p.streak },
    { id: 'explorateur', name: 'Explorateur', what: 'genres découverts', th: [3, 5, 10, 20, 40], v: () => Object.keys(B.genres).length },
    { id: 'digger', name: 'Digger de pépites', what: 'titres d’artistes à moins de 1000 fans', th: [1, 5, 10, 25, 50], v: () => Object.keys(B.digs).length },
    { id: 'vagabond', name: 'Vagabond du monde', what: 'continents écoutés', th: [2, 3, 4, 5, 6], v: () => Object.keys(B.conts).length },
    { id: 'levetot', name: 'Lève-tôt', what: 'matins d’écoute avant 7 h', th: [1, 5, 10, 25, 50], v: () => Object.keys(B.early).length },
    { id: 'hibou', name: 'Oiseau de nuit', what: 'nuits d’écoute entre minuit et 5 h', th: [1, 5, 10, 25, 50], v: () => Object.keys(B.night).length },
    { id: 'partage', name: 'Super partageur', what: 'partages', th: [5, 10, 25, 50, 100], v: () => B.shares }
  ];
  function compute() {
    const p = playStats();
    const list = BADGES.map((b) => { const v = b.v(p) || 0, t = b.th.filter((x) => v >= x).length; return { id: b.id, name: b.name, what: b.what, th: b.th, v, t }; });
    let lvl = Math.min(50, 1 + Math.floor(p.secs / 1800)), into = lvl >= 50 ? 1 : (p.secs % 1800) / 1800;
    // téléphone : on garde les badges et le niveau gagnés sur tes autres appareils (carte de ton compte)
    try {
      const sy = JSON.parse(localStorage.getItem('sonora.badgesSync') || 'null');
      if (sy) {
        (sy.badges || []).forEach((x) => { const b = list.find((y) => y.id === x.id); if (b && +x.t > b.t) { b.t = Math.min(b.th.length, +x.t); if (b.th[b.t - 1] > b.v) b.v = b.th[b.t - 1]; } });
        if (+sy.lvl > lvl) { lvl = Math.min(50, +sy.lvl); into = 0; }
      }
    } catch (e) { /* ignoré */ }
    return { lvl, gem: Math.floor((lvl - 1) / 10), into, secs: p.secs, list };
  }
  let last = null;
  function check() {
    const c = compute(); last = c;
    const first = !B.init;
    c.list.forEach((b) => { if (b.t > (B.best[b.id] || 0)) { if (!first && window.toast) toast(`Badge débloqué : ${b.name} · ${GEMN[b.t - 1]}`); B.best[b.id] = b.t; dirty = true; } });
    if (c.lvl > (B.lvl || 0)) { if (!first && window.toast) toast(c.gem > Math.floor(((B.lvl || 1) - 1) / 10) ? `Nouveau rank : ${GEMN[c.gem]} · niveau ${c.lvl}` : `Niveau ${c.lvl} atteint`); B.lvl = c.lvl; dirty = true; }
    if (first) { B.init = 1; dirty = true; }
    return c;
  }
  setTimeout(check, 4000); setInterval(check, 30000);

  // ---------- affichage ----------
  const BIO = 'sonora.bio';
  const getBio = () => { try { return localStorage.getItem(BIO) || ''; } catch (e) { return ''; } };
  const setBio = (s) => { try { localStorage.setItem(BIO, String(s || '').slice(0, 300)); } catch (e) { /* ignoré */ } };
  function rankHTML(r) {
    r = r || (last || compute()); const g = Math.min(4, r.gem != null ? r.gem : Math.floor((r.lvl - 1) / 10));
    return `<div class="bd-rank" style="--gc:${GEMC[g]}" title="${GEMN[g]} · niveau ${r.lvl} sur 50${r.into != null && r.lvl < 50 ? ' · ' + Math.round(r.into * 100) + ' % vers le suivant' : ''}"><i class="bd-gem"></i><b>${GEMN[g]}</b><em>Niv. ${r.lvl}</em>${r.into != null ? `<u class="bd-bar"><i style="width:${Math.round((r.lvl >= 50 ? 1 : r.into) * 100)}%"></i></u>` : ''}</div>`;
  }
  // chaque pierre a un cadre de taille différente : on agrandit les petites pour que toutes aient la même taille visible et le même espace entre elles
  const GEMK = [1.08, 1.22, 1.16, 1.09, 1];
  const chip = (b) => `<img class="bd-ic" style="--gk:${GEMK[b.t - 1] || 1}" data-bd="b" data-id="${b.id}" src="${img(b.id, b.t - 1)}" alt="${esc(b.name)} ${GEMN[b.t - 1]}" title="${esc(b.name)} · ${GEMN[b.t - 1]}" draggable="false">`;
  // badges en petite pile, à droite de la bio (un rond les sépare du texte)
  function bioCard(own, data, withText) {
    const c = data || (last || compute());
    const got = (c.list || []).filter((b) => b.t > 0).sort((x, y) => y.t - x.t);
    if (!got.length) return '';
    const show = got.slice(0, 6), more = got.length - show.length;
    return `${withText ? '<i class="bd-dot" aria-hidden="true"></i>' : ''}<span class="bd-inl"${own ? ' data-bd="all" role="button" tabindex="0" title="Tous les badges"' : ''}>${show.map(chip).join('')}${more > 0 ? `<em class="bd-more">+${more}</em>` : ''}</span>`;
  }
  // ---------- médaillon de rank (coin de la photo) ----------
  const GG = [['#efe3ff', '#a970ff', '#4c1d95'], ['#d4ffec', '#2fd389', '#06603c'], ['#d6e6ff', '#4d8dff', '#1235a8'], ['#ffd6df', '#ff4d6d', '#8f0f30'], ['#ffffff', '#c6ecff', '#4f9bd0']];
  const GEMF = ['amethyste', 'emeraude', 'saphir', 'rubis', 'diamant'];
  const gemSVG = (g) => `<img class="bd-gi" src="badges/rang/${GEMF[g]}.webp" alt="" draggable="false">`;
  const LOCK = '<svg class="bd-lock" viewBox="0 0 24 24" aria-label="Verrouillé"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  function medalHTML(lvl, own) {
    const c = lvl ? null : (last || compute()); const L = lvl || c.lvl, g = Math.min(4, Math.floor((L - 1) / 10));
    return `<button class="bd-med${g === 4 ? ' dia' : ''}"${own !== false ? ' data-bd="rank"' : ''} title="${GEMN[g]} · niveau ${L} sur 50" aria-label="Rank ${GEMN[g]}, niveau ${L}">${gemSVG(g, 'm')}<b>${L}</b></button>`;
  }
  // ---------- panneau à droite du profil : tous les badges, détail d'un badge, détail du rank ----------
  let side = null, view = 'list';
  const fmtH = (sec) => { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`; };
  const backBtn = `<button class="bs-back" data-bd="list" aria-label="Retour">‹</button>`;
  function listView(c) {
    const got = c.list.filter((b) => b.t).length, g = c.gem;
    return `<div class="bs-head"><h3>Badges</h3><span>${got}/12</span><button class="bs-x" data-bd="sclose" aria-label="Fermer">✕</button></div>` +
      `<button class="bs-rank" data-bd="rank"><span class="bs-rg">${gemSVG(g, 'l')}<b>${c.lvl}</b></span><span class="bs-rt"><b style="color:${GEMC[g]}">${GEMN[g]}</b><small>Niveau ${c.lvl} sur 50</small><i class="bd-p"><i style="width:${Math.round((c.lvl >= 50 ? 1 : c.into) * 100)}%;background:${GEMC[g]}"></i></i></span><em>›</em></button>` +
      `<div class="bs-grid">${c.list.map((b) => `<button class="bs-it${b.t ? '' : ' off'}" data-bd="b" data-id="${b.id}" title="${esc(b.name)}"><img src="${img(b.id, b.t ? b.t - 1 : 0, !b.t)}" alt="" draggable="false"><b>${esc(b.name)}</b><span>${b.t ? GEMN[b.t - 1] : 'Verrouillé'}</span><i class="bd-p"><i style="width:${b.t >= 5 ? 100 : Math.round(Math.min(1, b.v / b.th[b.t]) * 100)}%"></i></i></button>`).join('')}</div>`;
  }
  function badgeView(c, id) {
    const b = c.list.find((x) => x.id === id); if (!b) return listView(c);
    return `<div class="bs-head">${backBtn}<h3>${esc(b.name)}</h3><button class="bs-x" data-bd="sclose" aria-label="Fermer">✕</button></div>` +
      `<div class="bs-hero"><img src="${img(b.id, b.t ? b.t - 1 : 0, !b.t)}" alt="" draggable="false"><b>${b.t ? GEMN[b.t - 1] : 'Pas encore débloqué'}</b><span>${b.v} ${esc(b.what)}</span>${b.t < 5 ? `<small>Encore ${b.th[b.t] - b.v} pour ${GEMN[b.t]}</small>` : '<small>Niveau maximum atteint</small>'}</div>` +
      `<div class="bs-tiers">${b.th.map((t, i) => { const ok = b.t > i, cur = b.t === i, pct = ok ? 100 : cur ? Math.round(Math.min(1, b.v / t) * 100) : 0;
        return `<div class="bs-tier${ok ? ' ok' : cur ? ' cur' : ''}"><img src="${img(b.id, i, !ok)}" alt="" draggable="false"><div><b>${GEMN[i]}</b><small>${t} ${esc(b.what)}</small><i class="bd-p"><i style="width:${pct}%;background:${GEMC[i]}"></i></i></div><em>${ok ? '✓' : cur ? Math.min(b.v, t) + '/' + t : LOCK}</em></div>`; }).join('')}</div>`;
  }
  function rankView(c) {
    const g = c.gem, next = c.lvl >= 50 ? 0 : 1800 - (c.secs % 1800);
    return `<div class="bs-head">${backBtn}<h3>Rank</h3><button class="bs-x" data-bd="sclose" aria-label="Fermer">✕</button></div>` +
      `<div class="bs-hero"><span class="bs-big${g === 4 ? ' dia' : ''}">${gemSVG(g, 'h')}<b>${c.lvl}</b></span><b style="color:${GEMC[g]}">${GEMN[g]} · niveau ${c.lvl}</b><span>${fmtH(c.secs)} d’écoute au total</span>` +
      `<i class="bd-p big"><i style="width:${Math.round((c.lvl >= 50 ? 1 : c.into) * 100)}%;background:${GEMC[g]}"></i></i><small>${c.lvl >= 50 ? 'Niveau maximum : tu es au sommet' : `Encore ${fmtH(next)} pour le niveau ${c.lvl + 1}`}</small></div>` +
      `<div class="bs-tiers">${GEMN.map((n, i) => { const a = i * 10 + 1, z = i * 10 + 10, ok = c.lvl > z || (i === 4 && c.lvl >= 50), cur = !ok && c.lvl >= a;
        const pct = ok ? 100 : cur ? Math.round(((c.lvl - a) + (c.lvl >= 50 ? 1 : c.into)) / 10 * 100) : 0;
        return `<div class="bs-tier${ok ? ' ok' : cur ? ' cur' : ''}"><span class="bs-tg">${gemSVG(i, 't')}</span><div><b>${n}</b><small>Niveaux ${a} à ${z} · dès ${fmtH((a - 1) * 1800)}</small><i class="bd-p"><i style="width:${pct}%;background:${GEMC[i]}"></i></i></div><em>${ok ? '✓' : cur ? (c.lvl - a + 1) + '/10' : LOCK}</em></div>`; }).join('')}</div>`;
  }
  function placeSide() {
    const pr = document.getElementById('prof'); if (!pr || !side) return;
    pr.classList.add('pr-editing');
    // suit le profil pendant son animation pour rester pile à la même hauteur
    const t0 = performance.now(), step = () => { if (!side || !pr.isConnected) return; const r = pr.getBoundingClientRect(); side.style.left = Math.round(r.right + 12) + 'px'; side.style.top = Math.round(r.top) + 'px'; side.style.maxHeight = Math.round(Math.min(window.innerHeight - r.top - 20, Math.max(r.height, 560))) + 'px'; if (performance.now() - t0 < 700) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function paintSide() {
    if (!side) return; const c = check();
    side.innerHTML = view === 'rank' ? rankView(c) : view.startsWith('b:') ? badgeView(c, view.slice(2)) : listView(c);
    placeSide();
  }
  function openSide(v) {
    if (!document.getElementById('prof')) return;
    if (window.sonoraProfEdit) window.sonoraProfEdit.close(true);
    view = v || 'list';
    if (!side) { side = document.createElement('div'); side.id = 'prof-edit'; side.className = 'bd-side'; side.setAttribute('role', 'dialog'); side.setAttribute('aria-label', 'Badges et rank'); document.body.appendChild(side); window.addEventListener('resize', placeSide); }
    paintSide();
  }
  function closeSide() {
    if (!side) return; side.remove(); side = null; window.removeEventListener('resize', placeSide);
    const pr = document.getElementById('prof'); if (pr && !document.getElementById('prof-edit')) pr.classList.remove('pr-editing');
  }
  setInterval(() => { if (side && !document.getElementById('prof')) closeSide(); else if (side) paintSide(); }, 15000);
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-bd]'); if (!a) return;
    e.stopPropagation(); const k = a.dataset.bd;
    if (k === 'all' || k === 'list') openSide('list');
    else if (k === 'rank') openSide('rank');
    else if (k === 'b') openSide('b:' + a.dataset.id);
    else if (k === 'sclose') closeSide();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side) { e.stopPropagation(); if (view !== 'list') { view = 'list'; paintSide(); } else closeSide(); } }, true);

  const css = document.createElement('style'); css.textContent = `
.bd-rank,.pr-id .bd-rank{display:inline-flex !important;width:auto !important;align-items:center;gap:7px;height:28px;padding:0 12px 0 9px;margin:0;border-radius:999px;background:color-mix(in srgb,var(--gc) 16%,#121214);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gc) 45%,transparent);color:#fff;font:600 12.5px var(--disp,system-ui);vertical-align:middle;white-space:nowrap}
.pr-id .bd-rank{margin-top:8px !important}.bd-rank>*{margin:0 !important;padding:0 !important;font-size:12.5px !important;line-height:1 !important}.bd-rank b{color:var(--gc);font-weight:800}.bd-rank em{font-style:normal;color:rgba(255,255,255,.8)}
.bd-gem{width:12px;height:12px;background:var(--gc);transform:rotate(45deg);border-radius:2px;box-shadow:0 0 10px var(--gc)}
.bd-bar{display:block;text-decoration:none;width:46px;height:4px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}.bd-bar i{display:block;height:100%;background:var(--gc)}
.bd-card{display:flex;flex-direction:column;gap:12px;margin:0 0 14px}
.bd-bio{font:500 14px/1.45 var(--disp,system-ui);color:rgba(255,255,255,.88);white-space:pre-wrap;word-break:break-word;border-radius:10px;padding:4px 6px;margin:-4px -6px}
.bd-bio[data-bd]{cursor:text}.bd-bio[data-bd]:hover{background:rgba(255,255,255,.05)}.bd-bio.empty{color:rgba(255,255,255,.4)}
.bd-bio textarea{width:100%;min-height:58px;resize:vertical;background:rgba(255,255,255,.06);border:0;outline:none;border-radius:8px;color:#fff;font:inherit;padding:8px 10px}
.bd-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.bd-ic{width:46px;height:46px;object-fit:contain;filter:drop-shadow(0 4px 8px rgba(0,0,0,.45));transition:transform .15s}.bd-ic:hover{transform:translateY(-3px) scale(1.08)}
.bd-none{color:rgba(255,255,255,.45);font-size:13px}
.bd-all{margin-left:auto;height:32px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:#fff;font:600 13px var(--disp,system-ui);cursor:pointer}.bd-all:hover{background:rgba(255,255,255,.14)}.bd-all span{color:rgba(255,255,255,.5);margin-left:4px}
.bd-ov{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.6);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;animation:bdin .18s ease}
@keyframes bdin{from{opacity:0}to{opacity:1}}
.bd-win{width:min(880px,92vw);max-height:86vh;overflow:auto;background:#121214;border-radius:18px;padding:20px 22px;box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.06);scrollbar-width:none}
.bd-head{display:flex;align-items:center;gap:6px;margin-bottom:16px}.bd-head h2{margin:0;font:800 22px var(--disp,system-ui);color:#fff}
.bd-x{margin-left:auto;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;cursor:pointer}
.bd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.bd-it{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;padding:14px 10px;border-radius:14px;background:rgba(255,255,255,.04)}
.bd-it img{width:96px;height:96px;object-fit:contain;margin-bottom:4px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.5))}
.bd-it b{color:#fff;font:700 14px var(--disp,system-ui)}.bd-it span{color:rgba(255,255,255,.6);font-size:12px}.bd-it em{font-style:normal;color:rgba(255,255,255,.5);font-size:11.5px;min-height:28px}
.bd-it.off img{opacity:.75}
.bd-p{display:block;width:100%;height:4px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:4px}.bd-p i{display:block;height:100%;background:var(--accent,#a970ff)}`;
  css.textContent += `
.pr-av{position:relative}
.bd-med{position:absolute;right:-9px;bottom:-9px;width:36px;height:36px;padding:0;border:0;background:none;cursor:pointer;z-index:2;transition:transform .15s}
.bd-med:hover{transform:scale(1.1)}.pr-mini .bd-med{width:26px;height:26px;right:-7px;bottom:-7px;cursor:default}.pr-mini .bd-med b{font-size:10px}.bd-med .bd-gi{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 4px 8px rgba(0,0,0,.6))}
.bd-med b{position:absolute;inset:0;display:grid;place-items:center;font:900 14px var(--disp,system-ui);color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.7);padding-top:1px}
.bd-med.dia b,.bs-big.dia b,.bs-rg b{color:#fff}
.bd-ic{cursor:pointer}
.bd-dot{display:inline-block;width:5px;height:5px;border-radius:50%;background:rgba(255,255,255,.55);margin:0 10px 0 10px;vertical-align:middle;position:relative;top:-1px}
.bd-inl{display:inline-flex;align-items:center;vertical-align:middle;padding-left:6px;cursor:pointer;white-space:nowrap;position:relative;top:-1px}
/* superposés au repos ; au survol ils s'écartent, tous avec le même espace */
.bd-inl .bd-ic{position:relative;width:24px;height:24px;margin:0 0 0 -9px;object-fit:contain;transform:scale(var(--gk,1));filter:drop-shadow(0 2px 4px rgba(0,0,0,.55));transition:transform .18s,margin .22s cubic-bezier(.2,.8,.2,1)}
.bd-inl .bd-ic:first-child{margin-left:0}
.bd-inl:hover .bd-ic,.bd-inl:focus-visible .bd-ic{margin-left:6px}.bd-inl:hover .bd-ic:first-child,.bd-inl:focus-visible .bd-ic:first-child{margin-left:0}
.bd-inl .bd-ic:hover{transform:translateY(-3px) scale(calc(var(--gk,1) * 1.15));z-index:2}
.bd-inl:focus-visible{outline:2px solid #fff;outline-offset:3px;border-radius:8px}
.bd-more{font-style:normal;font:700 12px var(--disp,system-ui);color:rgba(255,255,255,.7);margin-left:6px}
.bd-side{gap:8px !important}
.bs-head{display:flex;align-items:center;gap:8px;padding:6px 6px 2px}
.bs-head h3{margin:0;font:800 19px var(--disp,system-ui);flex:1}.bs-head>span{color:rgba(255,255,255,.5);font-weight:700;font-size:13px}
.bs-x,.bs-back{width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:14px;flex:none}.bs-back{font-size:22px;line-height:1}
.bs-rank{display:flex;align-items:center;gap:12px;width:100%;border:0;text-align:left;color:#fff;background:rgba(255,255,255,.05);border-radius:14px;padding:10px 12px;cursor:pointer}
.bs-rank:hover{background:rgba(255,255,255,.09)}.bs-rank em{font-style:normal;font-size:20px;color:rgba(255,255,255,.5)}
.bs-rg{position:relative;width:38px;height:38px;flex:none}.bs-rg .bd-gi{position:absolute;inset:0;width:100%;height:100%}.bs-rg b{position:absolute;inset:0;display:grid;place-items:center;font:900 14px var(--disp,system-ui);text-shadow:0 1px 3px rgba(0,0,0,.5)}
.bs-rt{flex:1;min-width:0}.bs-rt b{display:block;font:800 15px var(--disp,system-ui)}.bs-rt small{color:rgba(255,255,255,.6);font-size:12px}
.bs-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.bs-it{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 6px 9px;border:0;border-radius:12px;background:rgba(255,255,255,.04);color:#fff;cursor:pointer;text-align:center}
.bs-it:hover{background:rgba(255,255,255,.09)}.bs-it img{width:62px;height:62px;object-fit:contain;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}
.bs-it b{font:700 12px var(--disp,system-ui);line-height:1.15;margin-top:2px}.bs-it span{color:rgba(255,255,255,.55);font-size:11px}.bs-it .bd-p{width:80%}
.bs-it.off img{opacity:.75}
.bs-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;background:rgba(255,255,255,.04);border-radius:14px;padding:16px 14px}
.bs-hero>img{width:120px;height:120px;object-fit:contain;filter:drop-shadow(0 8px 16px rgba(0,0,0,.5))}
.bs-hero>b{font:800 17px var(--disp,system-ui);margin-top:4px}.bs-hero>span{color:rgba(255,255,255,.7);font-size:13px}.bs-hero>small{color:rgba(255,255,255,.5);font-size:12px;margin-top:2px}
.bs-big{position:relative;width:92px;height:92px}.bs-big .bd-gi{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 8px 18px rgba(0,0,0,.5))}.bs-big b{position:absolute;inset:0;display:grid;place-items:center;font:900 32px var(--disp,system-ui);text-shadow:0 2px 6px rgba(0,0,0,.5)}
.bd-p.big{width:85%;height:7px;margin-top:8px}
.bs-tiers{display:flex;flex-direction:column;gap:6px}
.bs-tier{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.04)}
.bs-tier.cur{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.bs-tier>img{width:44px;height:44px;object-fit:contain}.bs-tg{width:34px;height:34px;flex:none;margin:0 5px}.bs-tg .bd-gi{width:100%;height:100%;object-fit:contain}
.bd-gi{object-fit:contain;pointer-events:none}.bs-tier:not(.ok):not(.cur) .bs-tg .bd-gi{filter:grayscale(.85) brightness(.6)}
.bd-lock{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;color:rgba(255,255,255,.4);vertical-align:middle}
.bs-tier>div{flex:1;min-width:0}.bs-tier b{display:block;font:700 13.5px var(--disp,system-ui)}.bs-tier small{color:rgba(255,255,255,.55);font-size:11.5px}
.bs-tier em{font-style:normal;font-weight:800;font-size:12.5px;color:rgba(255,255,255,.7)}.bs-tier.ok em{color:#46e08f}
.bs-tier:not(.ok):not(.cur){opacity:.6}`;
  document.head.appendChild(css);

  // pour le profil partagé
  function shareData() { const c = last || compute(); let bn = ''; try { bn = localStorage.getItem('sonora.bannerSm') || ''; } catch (e) { /* ignoré */ } const P = window.sonoraProfile && window.sonoraProfile.get && window.sonoraProfile.get();
    return { rank: { lvl: c.lvl }, bio: getBio(), banner: bn, display: (P && P.display) || '', fonts: window.sonoraPFonts ? window.sonoraPFonts.get() : undefined, badges: c.list.filter((b) => b.t > 0).map((b) => ({ id: b.id, t: b.t })) }; }
  function fromShared(card) {
    if (!card) return null;
    const list = (card.badges || []).map((x) => { const d = BADGES.find((b) => b.id === x.id); return d ? { id: d.id, name: d.name, t: Math.max(1, Math.min(5, +x.t || 1)) } : null; }).filter(Boolean);
    return { list, bio: card.bio || '', lvl: card.rank && card.rank.lvl };
  }
  window.sonoraBadges = { insights, CONT_N, compute: check, rankHTML, bioCard, shareData, fromShared, getBio, setBio, medalHTML, closeSide };
})();
