// Sonora : recherche en direct (au fil de la frappe) avec vraies pochettes, singles, albums, artistes certifiés.
// Source : API Deezer (gratuite, sans clé), appelée via le processus principal (main.js).
// La lecture reste faite par YouTube : on cherche la vidéo seulement quand on lance un titre.
(() => {
  'use strict';
  if (typeof S === 'undefined' || !window.api || !window.api.fetchJson) return;

  const TYPE = { single: 'Single', ep: 'EP', album: 'Album', compile: 'Compilation' };
  // Deezer n'expose pas de « compte vérifié » : le badge est attribué aux artistes ayant au moins ce nombre de fans.
  const VERIFIED_MIN_FANS = 25000;
  const VER = new Map();
  // badge « artiste officiel » : rosette avec une note de musique (à la place de l'ancien rond bleu)
  const BADGE = '<svg class="vf" viewBox="0 0 24 24" role="img"><title>Artiste officiel</title><defs><mask id="vf-m"><rect width="24" height="24" fill="#fff"/><path d="M13.1 7.4v6.3" stroke="#000" stroke-width="1.9" stroke-linecap="round"/><circle cx="11.2" cy="14.4" r="2.3" fill="#000"/><path d="M13.1 7.4l2.6 1" stroke="#000" stroke-width="1.9" stroke-linecap="round"/></mask></defs><g mask="url(#vf-m)" fill="currentColor"><circle cx="12" cy="12" r="8.2"/><circle cx="18.47" cy="14.68" r="3.9"/><circle cx="14.68" cy="18.47" r="3.9"/><circle cx="9.32" cy="18.47" r="3.9"/><circle cx="5.53" cy="14.68" r="3.9"/><circle cx="5.53" cy="9.32" r="3.9"/><circle cx="9.32" cy="5.53" r="3.9"/><circle cx="14.68" cy="5.53" r="3.9"/><circle cx="18.47" cy="9.32" r="3.9"/></g></svg>';
  const isVer = (a) => !!a && (a.nb_fan || 0) >= VERIFIED_MIN_FANS;
  const setVer = (a) => { if (a && a.id != null) VER.set(String(a.id), isVer(a)); };
  const nameB = (name, id) => esc(name) + (id != null && VER.get(String(id)) ? BADGE : '');

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
  const cleanT = (s) => (s || '').replace(/[\(\[][^\)\]]*[\)\]]/g, ' ').replace(/\b(official|officiel)\b.*$/i, ' ').replace(/\s+/g, ' ').trim();
  const cleanA = (s) => (s || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  const fmtN = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' k' : String(n);
  const bg = (u) => (u ? `style="background-image:url('${esc(u)}')"` : '');

  // ---------- API Deezer (cache mémoire) ----------
  const cache = new Map();
  const errText = (e) => {
    const m = String((e && e.message) || e);
    if (/TIMEOUT/.test(m)) return 'Deezer ne répond pas (délai dépassé).';
    if (/quota|limit/i.test(m)) return 'Deezer limite les requêtes, réessaie dans quelques secondes.';
    return 'Deezer est injoignable (' + m.replace(/^Error: /, '').slice(0, 80) + ').';
  };
  async function dz(path) {
    if (cache.has(path)) return cache.get(path);
    const d = await Promise.race([
      window.api.fetchJson('https://api.deezer.com' + path),
      new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), 12000))     // plus jamais de « Chargement… » sans fin
    ]);
    if (!d || d.error) throw new Error(d && d.error ? 'Deezer : ' + (d.error.message || d.error.type || 'erreur') : 'Deezer');
    cache.set(path, d);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return d;
  }
  // même requête déjà en route : on attend la même réponse au lieu d'en relancer une
  const INFL = new Map();
  function dzP(path) {
    if (cache.has(path)) return Promise.resolve(cache.get(path));
    if (INFL.has(path)) return INFL.get(path);
    const pr = dz(path).finally(() => INFL.delete(path)); INFL.set(path, pr); return pr;
  }
  // mémoire des pages d'artistes déjà vues (nom, photo, pochettes) : la page s'affiche tout de suite, puis se met à jour
  const AK = 'sonora.aart';
  const aGet = (id) => { try { const m = JSON.parse(localStorage.getItem(AK) || '{}'), e = m[id]; return e && Date.now() - e.at < 14 * 864e5 ? e : null; } catch (e) { return null; } };
  const aPut = (id, patch) => {
    try {
      const m = JSON.parse(localStorage.getItem(AK) || '{}'); m[id] = Object.assign(m[id] || {}, patch, { at: Date.now() });
      const ks = Object.keys(m); if (ks.length > 150) ks.sort((x, y) => m[x].at - m[y].at).slice(0, ks.length - 150).forEach((k) => delete m[k]);
      localStorage.setItem(AK, JSON.stringify(m));
    } catch (e) { /* ignoré */ }
  };
  const albCovs = (all) => all.map((x) => x.cover_big || x.cover_medium).filter(Boolean).slice(0, 30);
  // préchargement dès que la souris passe sur un artiste : au clic, tout est déjà là
  const PRE = new Set();
  function prefetchArtist(id) {
    id = String(id || ''); if (!/^\d+$/.test(id) || PRE.has(id)) return; PRE.add(id);
    dzP('/artist/' + id).then((a) => { aPut(id, { a: { id: a.id, name: a.name, picture_xl: a.picture_xl, picture_big: a.picture_big, nb_fan: a.nb_fan } }); ytChannel(a.name).catch(() => {}); }).catch(() => PRE.delete(id));
    dzP('/artist/' + id + '/albums?limit=100').then((albs) => {
      const covs = albCovs(albs.data || []); aPut(id, { covs });
      covs.slice(0, 16).forEach((u) => { const im = new Image(); im.src = u; });   // les images sont déjà dans le cache du navigateur
    }).catch(() => {});
    dzP('/artist/' + id + '/top?limit=10').catch(() => {});
  }
  let preT = 0;
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest && e.target.closest('[data-lv="artist"][data-id], [data-aopen]'); if (!el) return;
    const id = el.dataset.aopen || el.dataset.id; clearTimeout(preT); preT = setTimeout(() => prefetchArtist(id), 120);
  });
  window.sonoraPrefetchArtist = prefetchArtist;
  const mk = (r, alb) => {
    const a = alb || r.album || {};
    return { id: 'dz:' + r.id, title: r.title_short || r.title, artist: (r.artist && r.artist.name) || '', artistId: r.artist && r.artist.id,
      image: a.cover_big || a.cover_medium, duration: r.duration, source: 'youtube', lazy: true, hq: true, album: a.title, preview: r.preview, dzid: r.id };
  };
  // on vérifie les artistes des titres/albums trouvés (4 requêtes max par recherche)
  async function resolveVer(ids) {
    const todo = [...new Set(ids.filter((x) => x != null).map(String))].filter((id) => !VER.has(id)).slice(0, 4);
    if (!todo.length) return;
    await Promise.all(todo.map((id) => dz('/artist/' + id).then(setVer).catch(() => {})));
    refresh();
  }

  // ---------- état de la recherche ----------
  // recherches récentes (propres à chaque compte) : le dernier élément cliqué passe en tête
  const HK = 'sonora.sh';
  let HIST = ((typeof load === 'function' ? load(HK, []) : []) || []).filter((h) => h && h.kind !== 'q');   // les recherches tapées ne vont plus dans l'historique : seulement ce sur quoi on a cliqué
  const saveHist = () => { if (typeof store === 'function') store(HK, HIST); try { document.dispatchEvent(new Event('sonora:hist')); } catch (e) { /* ignoré */ } };
  const addHist = (it) => { try { const T = window.sonoraTaste; if (T) { if (it.kind === 'artist') T.search(it.title, 3); else if (it.kind === 'track') T.search(it.track && it.track.artist, 2); else if (it.kind === 'album') T.search(String(it.sub || '').split('•')[1], 2); else if (it.kind === 'q') T.search(it.title, 1, true); } } catch (e) { /* ignoré */ } HIST = [it, ...HIST.filter((h) => !(h.kind === it.kind && String(h.id) === String(it.id)))].slice(0, 12); saveHist(); };

  const LV = { q: '', tok: 0, artists: null, tracks: null, albums: null, loading: false, page: null, prev: null, play: [], t: 0, filter: 'all' };

  const row = (kind, id, img, title, sub, o = {}) =>
    `<div class="lv-row" data-lv="${kind}"${id != null ? ` data-id="${id}"` : ''}><div class="lv-img${o.round ? ' round' : ''}" ${bg(img)}></div>` +
    `<div class="lv-tx"><div class="lv-t">${title}</div><div class="lv-s">${sub}</div></div></div>`;
  const artistRow = (a) => row('artist', a.id, a.picture_big || a.picture_medium, nameB(a.name, a.id),
    (VER.get(String(a.id)) ? 'Artiste certifié' : 'Artiste') + (a.nb_fan ? ' · ' + fmtN(a.nb_fan) + ' fans' : ''), { round: true });
  const albumRow = (al) => row('album', al.id, al.cover_big || al.cover_medium, esc(al.title),
    (TYPE[al.record_type] || 'Album') + (al.release_date ? ' · ' + al.release_date.slice(0, 4) : '') + (al.artist ? ' · ' + nameB(al.artist.name, al.artist.id) : ''));
  // le titre d'une ligne (liste de la page album / artiste, ou des résultats de recherche)
  const lvTrack = (el) => { const row = el.closest('.lv-row'); if (!row) return null; return (row.closest('#lv-page') ? LV.pplay : LV.play)[+row.dataset.i] || null; };
  window.sonoraLVTrack = lvTrack;
  function rows(list, num) {
    if (num) LV.pplay = list; else LV.play = list;            // liste du menu de recherche / liste de la page artiste ou album
    return '<div class="lv-rows">' + list.map((t, i) =>
      `<div class="lv-row${onNow(t) ? ' playing' : ''}" data-lv="track" data-i="${i}">${num ? `<span class="lv-n">${i + 1}</span>` : ''}<div class="lv-img" ${bg(t.image)}>${onNow(t) ? EQB : ''}</div>` +
      `<div class="lv-tx"><div class="lv-t">${esc(t.title)}</div><div class="lv-s">${nameB(t.artist, t.artistId)}${t.album && !num ? ' · ' + esc(t.album) : ''}</div></div>` +
      `<button class="lv-b t-add" data-lv="tadd" data-i="${i}" title="Ajouter à une playlist" aria-label="Ajouter à une playlist"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>` +
      `<div class="lv-d">${t.duration ? fmt(t.duration) : ''}</div>` +
      `<button class="lv-b lv-like${isLiked(t) ? ' on' : ''}" data-lv="tlike" data-i="${i}" title="${isLiked(t) ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés'}" aria-pressed="${isLiked(t)}">${isLiked(t) ? I.heartFill : I.heart}</button>` +
      `<button class="lv-b" data-lv="tmore" data-keepmenu="1" data-i="${i}" title="Plus" aria-label="Plus d’options">${I.more}</button></div>`).join('') + '</div>';
  }
  const card = (kind, id, img, title, sub) =>
    `<div class="lv-card" data-lv="${kind}" data-id="${id}"><div class="lv-cover" ${bg(img)}></div><div class="lv-ct">${esc(title)}</div><div class="lv-cs">${sub}</div></div>`;
  const albumCard = (al) => card('album', al.id, al.cover_big || al.cover_medium, al.title, (TYPE[al.record_type] || 'Album') + (al.release_date ? ' · ' + al.release_date.slice(0, 4) : ''));
  const grid = (items) => '<div class="lv-grid">' + items.join('') + '</div>';

  function pageHTML() {
    const p = LV.page;
    const back = '';   // plus de bouton « Retour » : les flèches en haut à gauche suffisent
    if (p.loading) return back + '<div class="empty">Chargement…</div>';
    if (p.error) return back + `<div class="empty">${esc(p.error)}<br><button class="btn small" data-lv="retry" style="margin-top:14px">Réessayer</button></div>`;
    if (p.type === 'artist') {
      const a = p.a, ver = VER.get(String(a.id));
      const part = (title, state, items, html) => state === 'load' ? `<h2>${title}</h2><div class="empty" style="padding:14px 0">Chargement…</div>`
        : state === 'err' ? `<h2>${title}</h2><div class="empty" style="padding:14px 0">Impossible de charger cette partie. <button class="btn small" data-lv="retry">Réessayer</button></div>`
        : items.length ? `<h2>${title}</h2>` + html() : '';
      // bannière pleine largeur (photo de l'artiste) qui se fond dans le noir en bas, nom en grand par-dessus
      const pic = a.picture_xl || a.picture_big || '', y = p.yt || null;
      // photo en plus grande taille quand le serveur d'images de Deezer l'a (sinon la 1000×1000 reste dessous)
      const big = /dzcdn\.net\/images\/artist\/[^/]+\/\d+x\d+/.test(pic) ? pic.replace(/\/\d+x\d+-/, '/1900x1900-') : '';
      // comme une chaîne YouTube : la bannière de la chaîne derrière, la photo ronde devant (sans chaîne trouvée : la photo Deezer en fond)
      const banner = y && y.banner ? `style="background-image:url('${esc(y.banner)}')"` : big ? `style="background-image:url('${esc(big)}'),url('${esc(pic)}')"` : bg(pic);
      const ava = (y && y.avatar) || pic;
      const sub = y ? [y.handle ? esc(y.handle) : '', [y.subs ? fmtN(y.subs) + ' d’abonnés' : (a.nb_fan ? fmtN(a.nb_fan) + ' fans' : ''), y.videos ? fmtN(y.videos) + ' vidéos' : ''].filter(Boolean).join(' • ')].filter(Boolean)
        : [a.nb_fan ? fmtN(a.nb_fan) + ' fans' : ''];
      // bannière = mur des pochettes de ses albums et singles, de gauche à droite jusqu'en bas (répétées pour remplir), qui se fond dans le noir
      let covs = [...(p.singles || []), ...(p.albums || [])].map((x) => x.cover_big || x.cover_medium).filter(Boolean);
      if (covs.length < 3 && p.albState === 'load' && p.wallCovs) covs = p.wallCovs;   // pochettes gardées de la dernière visite
      let wall = '';
      if (covs.length >= 3) {
        const uniq = [...new Set(covs)], N = 52, out = [];
        for (let i = 0; i < N; i++) out.push(uniq[(i * 7 + Math.floor(i / uniq.length)) % uniq.length]);   // mélangé, sans deux fois la même côte à côte
        // deux fois le même mur côte à côte : il défile lentement vers la gauche et boucle sans coupure
        const g = `<div class="aw-g">${out.map((u) => `<i style="background-image:url('${esc(u)}')"></i>`).join('')}</div>`;
        // la page se redessine quand d'autres infos arrivent : le mur reprend là où il en était (pas de retour au début ni de nouveau fondu)
        const first = !p.wallAt; if (first) p.wallAt = Date.now();
        wall = `<div class="art-wall${first ? ' in' : ''}" aria-hidden="true"><div class="aw-t" style="animation-delay:-${((Date.now() - p.wallAt) / 1000).toFixed(2)}s">${g}${g}</div></div>`;
      }
      // tant que les pochettes chargent : fond vide (pas de bannière YouTube qui s'affiche puis disparaît) ; la bannière ne sert que s'il n'y a pas assez de pochettes
      const waiting = !wall && p.albState === 'load';
      return `<div class="lv-head art-hero${wall ? ' has-wall' : !waiting && y && y.banner ? ' has-banner' : ''}" data-artist-id="${esc(String(a.id))}">${wall || (waiting ? '<div class="art-bg"></div>' : `<div class="art-bg" ${banner}></div>`)}<div class="art-fade"></div>` +
        `<div class="lv-cover round big art-pic" ${bg(pic)}></div><div class="art-row"><div class="art-ava" ${bg(ava)}></div><div class="art-txt">` +
        `<h1>${esc(a.name)}${ver ? `<span class="art-badge">${BADGE}</span>` : ''}</h1>${sub.map((x) => `<div class="mut">${x}</div>`).join('')}</div></div></div>` +
        part('Titres populaires', p.topState, p.top, () => rows(p.top, true)) +
        part('Albums', p.albState, p.albums, () => grid(p.albums.map(albumCard))) +
        (p.albState === 'ok' && p.singles.length ? '<h2>Singles et EP</h2>' + grid(p.singles.map(albumCard)) : '');
    }
    const al = p.al;
    const n = al.tracks ? al.tracks.length : 0;
    return back + `<div class="lv-head"><div class="lv-cover big" ${bg(al.cover_xl || al.cover_big)}></div><div><div class="mut">${TYPE[al.record_type] || 'Album'}</div>` +
      `<h1>${esc(al.title)}</h1><div class="mut"><span class="lv-link" data-lv="artist" data-id="${al.artist.id}">${nameB(al.artist.name, al.artist.id)}</span>` +
      `${al.release_date ? ' · ' + al.release_date.slice(0, 4) : ''} · ${n} titre${n > 1 ? 's' : ''}</div></div></div>` + rows(p.tracks, true);
  }

  function importCard(imp) {
    return `<div class="lv-import"><div class="lv-imp-ico">${I.download}</div><div class="lv-tx"><div class="lv-t">Importer cette ${imp.type === 'album' ? 'album' : 'playlist'} ${imp.svc === 'spotify' ? 'Spotify' : 'Apple Music'}</div>` +
      `<div class="lv-s">Elle doit être publique. Les titres seront retrouvés sur YouTube au moment de les lire.</div></div><button class="btn" data-lv="import">Importer dans Sonora</button></div>`;
  }

  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const chipBar = (f) => [['all', 'Tout', ic('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>')],
      ['tracks', 'Titres', ic('<path d="M10 17.5V5.5l9-2v12"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>')],
      ['artists', 'Artistes', ic('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-4 4-6 7.5-6s6.3 2 7.5 6"/>')],
      ['albums', 'Albums', ic('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/>')],
      ['playlists', 'Playlists', ic('<path d="M4 6h11M4 11h11M4 16h7"/><path d="M18 18.5V9l3-1"/><circle cx="16" cy="18.5" r="2"/>')],
      ['users', 'Utilisateurs', ic('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.9-3.4 3.4-5.2 6.5-5.2s5.6 1.8 6.5 5.2"/><circle cx="17" cy="9.5" r="2.8"/><path d="M16.5 14.6c2.6.1 4.3 1.8 5 4.6"/>')]]
      .map(([k, n, svg]) => `<button class="chip lvc ${f === k ? 'on' : ''}" data-lv="filter" data-f="${k}">${svg}<span>${n}</span></button>`).join('');
  function liveHTML() {
    const imp = window.sonoraImport && window.sonoraImport.detect(LV.q);
    if (imp) return importCard(imp);
    if (!LV.q) {
      const f0 = LV.filter, KIND = { tracks: 'track', artists: 'artist', albums: 'album' };
      const HL = HIST.map((h, i) => [h, i]).filter(([h]) => f0 === 'all' || h.kind === KIND[f0]);
      if (f0 === 'playlists' || f0 === 'users') return `<div class="chips lv-chips">${chipBar(f0)}</div><div class="empty">Tape un nom pour chercher ${f0 === 'users' ? 'un utilisateur' : 'une playlist'}.</div>`;
      if (HIST.length) {
        return `<div class="chips lv-chips">${chipBar(f0)}</div>` + '<div class="lv-hh"><h2>Recherches récentes</h2><button class="lv-clear" data-lv="hclear">Effacer tout</button></div><div class="lv-rows">' +
          (HL.length ? '' : '<div class="empty">Rien dans cette catégorie.</div>') + HL.map(([h, i]) => `<div class="lv-row" data-lv="hist" data-i="${i}"><div class="lv-img${h.round ? ' round' : ''}" ${bg(h.img)}>${h.img ? '' : I.search}</div>` +
            `<div class="lv-tx"><div class="lv-t">${esc(h.title)}</div><div class="lv-s">${esc(h.sub || '')}</div></div>` +
            `<button class="lv-x lv-m" data-lv="hmore" data-keepmenu="1" data-i="${i}" title="Plus">${I.more}</button>` +
            `<button class="lv-x" data-lv="hrm" data-i="${i}" title="Retirer de la liste">${I.close}</button></div>`).join('') + '</div>';
      }
      return `<div class="chips lv-chips">${chipBar(f0)}</div>` + '<div class="empty">Tape le nom d’un titre, d’un single, d’un album ou d’un artiste.<br>Tu peux aussi coller le lien d’une playlist Spotify ou Apple Music pour l’importer.</div>';
    }
    const f = LV.filter, all = f === 'all';
    const albs = (LV.albums || []).filter((x) => x.record_type !== 'single' && x.record_type !== 'ep');
    const sings = (LV.albums || []).filter((x) => x.record_type === 'single' || x.record_type === 'ep');
    const list = (title, items, cap, fn) => items && items.length ? `<h2>${title}</h2><div class="lv-rows">${items.slice(0, all ? cap : 50).map(fn).join('')}</div>` : '';
    let h = '';
    // meilleur résultat : l'artiste qui correspond à la recherche, en grand, tout en haut (comme YouTube)
    const ta = all && LV.artists && LV.artists[0] && (norm(LV.artists[0].name) === norm(LV.q) || (norm(LV.q).length >= 3 && norm(LV.artists[0].name).startsWith(norm(LV.q)))) ? LV.artists[0] : null;
    if (ta) h += `<div class="lv-top" data-lv="artist" data-id="${ta.id}"><div class="lv-top-img" ${bg(ta.picture_xl || ta.picture_big || ta.picture_medium)}></div><div class="lv-tx"><div class="lv-top-n">${nameB(ta.name, ta.id)}</div><div class="lv-s">Artiste${ta.nb_fan ? ' • ' + fmtN(ta.nb_fan) + ' fans' : ''}</div></div></div>`;
    if (all || f === 'artists') h += list('Artistes', ta ? LV.artists.slice(1) : LV.artists, 5, artistRow);
    if ((all || f === 'tracks') && LV.tracks && LV.tracks.length) h += '<h2>Titres</h2>' + rows(LV.tracks.slice(0, all ? 6 : 50));
    if (all || f === 'albums') h += list('Albums', albs, 5, albumRow);
    if (all || f === 'albums') h += list('Singles et EP', sings, 5, albumRow);
    // tes playlists dont le nom correspond
    const qn = LV.q.toLowerCase(), pls = (S.playlists || []).filter((p) => String(p.name || '').toLowerCase().includes(qn));
    if (all || f === 'playlists') h += list('Playlists', pls, 4, (p) => { const im = (p.tracks || []).find((t) => t && t.image); const n = (p.tracks || []).length;
      return `<div class="lv-row" data-lv="plopen" data-id="${esc(p.id)}"><div class="lv-img" ${bg(p.cover || (im && im.image))}></div><div class="lv-tx"><div class="lv-t">${esc(p.name)}</div><div class="lv-s">Playlist · ${n} titre${n > 1 ? 's' : ''}</div></div></div>`; });
    // utilisateurs : tes amis Sonora dont le pseudo correspond, et l'ajout en ami par pseudo exact
    if (all || f === 'users') {
      const SF = window.sonoraFriends, fr = SF ? SF.list().filter((u) => String(u.name || '').toLowerCase().includes(qn)) : [];
      const urow = (u) => { const a = SF.av(u.id); return `<div class="lv-row" data-lv="uopen" data-id="${esc(u.id)}"><div class="lv-img round" ${a ? bg(a) : `style="background:${esc(u.color || 'var(--accent)')};display:grid;place-items:center;font-weight:800"`}>${a ? '' : esc(String(u.name || '?').slice(0, 1).toUpperCase())}</div><div class="lv-tx"><div class="lv-t">${esc(u.name)}</div><div class="lv-s">Ami</div></div></div>`; };
      let uh = fr.slice(0, all ? 4 : 50).map(urow).join('');
      if (f === 'users' && SF && SF.has() && !fr.some((u) => String(u.name || '').toLowerCase() === qn)) uh += `<div class="lv-row" data-lv="uadd"><div class="lv-img round" style="display:grid;place-items:center">${I.plus || '+'}</div><div class="lv-tx"><div class="lv-t">Ajouter « ${esc(LV.q)} » en ami</div><div class="lv-s">Envoie une demande à ce pseudo Sonora</div></div></div>`;
      if (f === 'users' && SF && !SF.has()) uh += '<div class="empty">Connecte-toi à ton compte Sonora pour chercher des utilisateurs.</div>';
      if (uh) h += '<h2>Utilisateurs</h2><div class="lv-rows">' + uh + '</div>';
    }
    const chips = chipBar(f);
    if (!h) h = `<div class="empty">${LV.loading ? 'Recherche…' : 'Aucun résultat'}</div>`;
    return `<div class="chips lv-chips">${chips}</div>` + h;
  }
  function refresh() {
    const b = $('#live-results'); if (b) b.innerHTML = liveHTML();
    const pg = $('#lv-page'); if (pg) pg.innerHTML = LV.page ? pageHTML() : '';
  }
  // ----- menu de recherche sous la barre du haut -----
  const pop = () => $('#search-pop');
  function openPop() { const p = pop(); if (!p) return; p.classList.remove('hidden'); refresh(); }
  function closePop() { const p = pop(); if (p) p.classList.add('hidden'); }
  window.sonoraSearchPop = { open: openPop, close: closePop };
  // affiche la page artiste / album dans la zone principale
  // chaque page artiste / album a sa place dans l'historique : les flèches en haut à gauche y reviennent
  const PAGES = new Map(); let pseq = 0;
  function showPage() {
    closePop();
    if (S.view !== 'lvpage') LV.from = { view: S.view, arg: S.viewArg };
    const k = 'p' + (++pseq); PAGES.set(k, LV.page); if (PAGES.size > 80) PAGES.delete(PAGES.keys().next().value);
    go('lvpage', k);
  }
  function goBack() {
    if (LV.prev) { LV.page = LV.prev; LV.prev = null; refresh(); return; }
    LV.page = null; const f = LV.from || { view: 'home' }; LV.from = null; go(f.view === 'lvpage' ? 'home' : f.view, f.arg);
  }
  VIEWS.lvpage = () => { if (S.viewArg && PAGES.has(S.viewArg)) LV.page = PAGES.get(S.viewArg); return '<div id="lv-page">' + (LV.page ? pageHTML() : '') + '</div>'; };
  // met à jour le repère « en cours d'écoute » sans tout redessiner
  window.sonoraMarks = () => {
    document.querySelectorAll('#live-results .lv-row[data-lv="track"], #lv-page .lv-row[data-lv="track"]').forEach((el) => {
      const on = onNow((el.closest('#lv-page') ? LV.pplay : LV.play)[+el.dataset.i]), img = el.querySelector('.lv-img'), b = el.querySelector('.eq-badge');
      el.classList.toggle('playing', on);
      if (on && !b && img) img.insertAdjacentHTML('beforeend', EQB);
      else if (!on && b) b.remove();
    });
  };

  // ---------- recherche au fil de la frappe ----------
  function run(q) {
    const my = ++LV.tok;
    const prev = LV.q;
    LV.q = q;
    if (!q || (window.sonoraImport && window.sonoraImport.detect(q))) { LV.artists = LV.tracks = LV.albums = null; LV.loading = false; refresh(); return; }
    LV.loading = true;
    if (q !== prev) LV.artists = LV.tracks = LV.albums = null;   // plus de mélange avec la recherche précédente
    refresh();
    const enc = encodeURIComponent(q);
    let pending = 3;
    const job = (path, fn) => dz(path).then((d) => { if (my === LV.tok) { fn(d.data || []); refresh(); } })
      .catch(() => { if (my === LV.tok) fn([]); }).finally(() => { if (--pending === 0 && my === LV.tok) { LV.loading = false; refresh(); } });
    job('/search/artist?limit=8&q=' + enc, (d) => {
      d.forEach(setVer);
      LV.artists = d.slice().sort((a, b) => (VER.get(String(b.id)) ? 1 : 0) - (VER.get(String(a.id)) ? 1 : 0)); // certifiés d'abord
    });
    job('/search?limit=12&q=' + enc, (d) => { LV.tracks = d.map((r) => mk(r)); resolveVer(LV.tracks.map((t) => t.artistId)); });
    job('/search/album?limit=30&q=' + enc, (d) => {
      const seen = new Set();
      LV.albums = d.filter((x) => { const k = norm(x.title + (x.artist ? x.artist.name : '')); if (seen.has(k)) return false; seen.add(k); return true; });
      resolveVer(LV.albums.map((x) => x.artist && x.artist.id));
    });
  }

  // chaîne YouTube de l'artiste (photo ronde, bannière, abonnés) : gardée 30 jours, et les échecs 3 jours, pour ne pas user le quota
  const YK = 'sonora.ytch';
  async function ytChannel(name) {
    const k = norm(name); if (!k || !(window.api && window.api.ytChannel)) return null;
    let c = {}; try { c = JSON.parse(localStorage.getItem(YK)) || {}; } catch (e) { c = {}; }
    const hit = c[k], now = Date.now();
    if (hit && hit.at > 1798330900000 && now - hit.at < (hit.d ? 25 : 3) * 864e5) return hit.d;   // (les essais faits avant cette version sont ignorés)
    let d = null; try { d = await window.api.ytChannel(name); } catch (e) { return hit ? hit.d : null; }
    if (d && d.noKey) return null;   // pas de clé YouTube : rien n'est gardé, on réessaiera quand une clé sera ajoutée
    c[k] = { d, at: now }; const ks = Object.keys(c); if (ks.length > 300) delete c[ks[0]];
    try { localStorage.setItem(YK, JSON.stringify(c)); } catch (e) { /* ignoré */ }
    return d;
  }
  async function openArtist(id) {
    LV.prev = LV.page;
    const me = (LV.page = { type: 'artist', loading: true, id, top: [], albums: [], singles: [], topState: 'load', albState: 'load' });
    // tout part en même temps (avant : les titres et albums attendaient la fiche de l'artiste)
    const pA = dzP('/artist/' + id), pTop = dzP('/artist/' + id + '/top?limit=10'), pAlb = dzP('/artist/' + id + '/albums?limit=100');
    pTop.catch(() => {}); pAlb.catch(() => {});
    const mem = aGet(String(id));
    if (mem && mem.a) { me.a = mem.a; me.loading = false; if (mem.covs && mem.covs.length >= 3) me.wallCovs = mem.covs; }   // déjà vu : affiché tout de suite
    showPage();
    try {
      const a = await pA;
      if (LV.page !== me) return;
      aPut(String(id), { a: { id: a.id, name: a.name, picture_xl: a.picture_xl, picture_big: a.picture_big, nb_fan: a.nb_fan } });
      setVer(a); me.a = a; me.loading = false; refresh();
      ytChannel(a.name).then((y) => { if (y && LV.page === me) { me.yt = y; refresh(); } });
    } catch (e) { if (LV.page === me) { me.loading = false; me.error = errText(e); refresh(); } return; }
    // titres populaires et albums : chargés séparément, l'un ne bloque pas l'autre
    pTop.then((top) => {
      if (LV.page !== me) return;
      me.top = (top.data || []).map((r) => mk(r)); me.topState = 'ok'; refresh();
    }).catch(() => { if (LV.page === me) { me.topState = 'err'; refresh(); } });
    pAlb.then((albs) => {
      aPut(String(id), { covs: albCovs(albs.data || []) });
      if (LV.page !== me) return;
      const seen = new Set();
      const all = (albs.data || []).filter((x) => { const k = norm(x.title) + x.record_type; if (seen.has(k)) return false; seen.add(k); return true; })
        .sort((x, y) => (y.release_date || '').localeCompare(x.release_date || ''));
      me.albums = all.filter((x) => x.record_type === 'album' || x.record_type === 'compile');
      me.singles = all.filter((x) => x.record_type === 'single' || x.record_type === 'ep');
      me.albState = 'ok'; refresh();
    }).catch(() => { if (LV.page === me) { me.albState = 'err'; refresh(); } });
  }
  async function openAlbum(id) {
    LV.prev = LV.page;
    const me = (LV.page = { type: 'album', loading: true });
    showPage();
    try {
      const al = await dz('/album/' + id);
      if (LV.page !== me) return;
      if (al.artist) { try { setVer(await dz('/artist/' + al.artist.id)); } catch (e) { /* badge facultatif */ } }
      al.tracks = ((al.tracks && al.tracks.data) || []).map((r) => mk(r, al));
      Object.assign(me, { loading: false, al, tracks: al.tracks });
    } catch (e) { if (LV.page === me) { toast('Album introuvable'); goBack(); return; } }
    refresh();
  }

  function recArtist(id) {
    const a = (LV.artists || []).find((x) => String(x.id) === String(id)) || (LV.page && LV.page.a && String(LV.page.a.id) === String(id) ? LV.page.a : null);
    if (a) addHist({ kind: 'artist', id: a.id, title: a.name, sub: VER.get(String(a.id)) ? 'Artiste certifié' : 'Artiste', img: a.picture_medium || a.picture_big, round: true });
  }
  function recAlbum(id) {
    const pool = [...(LV.albums || []), ...((LV.page && LV.page.albums) || []), ...((LV.page && LV.page.singles) || [])];
    const al = pool.find((x) => String(x.id) === String(id));
    if (al) addHist({ kind: 'album', id: al.id, title: al.title, sub: (TYPE[al.record_type] || 'Album') + (al.artist ? ' • ' + al.artist.name : ''), img: al.cover_medium || al.cover_big });
  }
  function openHist(i) {
    const h = HIST[i];
    if (!h) return;
    addHist(h);                                                   // l'élément cliqué remonte tout en haut
    if (h.kind !== 'q') closePop();
    if (h.kind === 'track') { playFrom([h.track], 0, 'Recherches récentes'); refresh(); }
    else if (h.kind === 'artist') openArtist(h.id);
    else if (h.kind === 'album') openAlbum(h.id);
    else if (h.kind === 'q') { const si = document.getElementById('search-input'); if (si) si.value = h.title; S.searchQ = h.title; run(h.title); }
  }

  // ouvrir la page d'un artiste depuis n'importe où (plein écran, panneau « en lecture ») : par identifiant Deezer ou par nom
  window.sonoraLVPage = () => LV.page;
  window.sonoraOpenArtist = async (idOrName) => {
    let id = /^\d+$/.test(String(idOrName)) ? String(idOrName) : null;
    if (!id && window.dzArtistInfo) { try { const a = await window.dzArtistInfo(idOrName); if (a && a.id) id = String(a.id); } catch (e) { /* ignoré */ } }
    if (!id) { if (window.toast) toast('Artiste introuvable'); return; }
    try { if (window.sonoraFS && window.sonoraFS.close) window.sonoraFS.close(); } catch (e) { /* ignoré */ }
    recArtist(id); openArtist(id);
  };
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-aopen]'); if (el && el.dataset.aopen) { e.preventDefault(); window.sonoraOpenArtist(el.dataset.aopen); } });
  window.sonoraHist = { get: () => HIST.slice(), open: (i) => openHist(i), remove: (i) => { HIST.splice(i, 1); saveHist(); }, clear: () => { HIST = []; saveHist(); } };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-lv]');
    if (!el || !($('#live-results') || $('#lv-page'))) return;
    const k = el.dataset.lv;
    if (k === 'artist') { recArtist(el.dataset.id); openArtist(el.dataset.id); }
    else if (k === 'album') { recAlbum(el.dataset.id); openAlbum(el.dataset.id); }
    else if (k === 'back') goBack();
    else if (k === 'filter') { LV.filter = el.dataset.f; refresh(); }
    else if (k === 'plopen') { closePop(); go('playlist', el.dataset.id); }
    else if (k === 'uopen') { closePop(); if (window.sonoraFriends) window.sonoraFriends.open(el.dataset.id); }
    else if (k === 'uadd') { if (window.sonoraFriends) window.sonoraFriends.add(LV.q); }
    else if (k === 'retry') { const p = LV.page; if (p && p.type === 'artist') { LV.page = LV.prev; LV.prev = null; openArtist(p.id); } }
    else if (k === 'import') { closePop(); if (window.sonoraImport) window.sonoraImport.run(LV.q); }
    else if (k === 'tlike' || k === 'tadd' || k === 'tmore') {
      // boutons d'un titre (album, artiste, résultats) : j'aime, ajouter à une playlist, menu
      const t = lvTrack(el); if (!t) return;
      if (k === 'tadd') { if (window.sonoraAddTo) window.sonoraAddTo(t, el); return; }
      if (k === 'tlike') {
        toggleLike(t); updatePlayer();
        const on = isLiked(t); el.classList.toggle('on', on); el.innerHTML = on ? I.heartFill : I.heart; el.setAttribute('aria-pressed', on);
        el.title = on ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés'; toast(on ? 'Ajouté aux titres aimés' : 'Retiré des titres aimés'); return;
      }
      const r = el.getBoundingClientRect();
      showMenu(r.left - 170, r.bottom + 4, [
        { label: 'Lire ensuite', fn: () => queueNext(t) },
        { label: 'Ajouter à la file d’attente', fn: () => queueAdd(t) },
        { label: 'Ajouter à une playlist…', fn: () => { if (window.sonoraAddTo) window.sonoraAddTo(t, el); } },
        { label: isLiked(t) ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés', fn: () => { toggleLike(t); updatePlayer(); refresh(); } },
        { label: 'Ajouter à Ma musique', fn: () => addToLibrary([t]) }
      ]);
    }
    else if (k === 'track') {
      const inPage = !!el.closest('#lv-page'), arr = inPage ? LV.pplay : LV.play, t = arr[+el.dataset.i];
      if (!inPage && t) addHist({ kind: 'track', id: t.id, title: t.title, sub: 'Titre • ' + t.artist, img: t.image, track: { ...t } });
      if (!inPage) closePop();
      playFrom(arr, +el.dataset.i, inPage ? undefined : 'Résultats de recherche');
    }
    else if (k === 'hmore') {
      const i = +el.dataset.i, h = HIST[i]; if (!h) return;
      const r = el.getBoundingClientRect();
      showMenu(r.left - 150, r.bottom + 4, [
        { label: 'Ouvrir', fn: () => openHist(i) },
        { label: 'Retirer de la liste', fn: () => { HIST.splice(i, 1); saveHist(); refresh(); } }
      ]);
    }
    else if (k === 'hist') openHist(+el.dataset.i);
    else if (k === 'hrm') { HIST.splice(+el.dataset.i, 1); saveHist(); refresh(); }          // une seule recherche à la fois
    else if (k === 'hclear') { HIST = []; saveHist(); refresh(); }
  });
  window.sonoraClearHist = () => { HIST = []; saveHist(); refresh(); };
  // ouvrir / fermer le menu de recherche
  document.addEventListener('focusin', (e) => { if (e.target.id === 'search-input') openPop(); });
  document.addEventListener('mousedown', (e) => {
    const p = pop(); if (!p || p.classList.contains('hidden')) return;
    if (!e.target.closest('.tb-search') && !e.target.closest('#menu')) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePop(); const si = $('#search-input'); if (si && document.activeElement === si) si.blur(); } });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'search-input' || S.searchSource !== 'youtube') return;
    S.searchQ = e.target.value;
    openPop();
    clearTimeout(LV.t);
    if (!S.searchQ.trim()) { run(''); return; }
    LV.t = setTimeout(() => run(S.searchQ.trim()), 320);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.id !== 'search-input' || e.key !== 'Enter' || S.searchSource !== 'youtube') return;
    e.stopPropagation(); e.preventDefault();
    openPop();
    clearTimeout(LV.t); S.searchQ = e.target.value; run(S.searchQ.trim());
    const qq = S.searchQ.trim();
    // (avant : le texte tapé était ajouté aux recherches récentes avec une loupe ; retiré)
  }, true);

  const baseDoSearch = doSearch;
  doSearch = function () {
    if (S.searchSource !== 'youtube') return baseDoSearch();
    S.searchRes = []; S.searching = false;
    run(S.searchQ.trim());
    return Promise.resolve();
  };

  // ---------- lecture : on retrouve la vidéo YouTube au moment de lancer le titre ----------
  // mots qui indiquent une autre version que l'originale (on les évite sauf si le titre les contient)
  const BAD = ['cover', 'remix', 'live', 'instrumental', 'karaoke', 'reaction', 'slowed', 'spedup', 'speedup', 'nightcore', '8d', 'reverb', 'tutorial', 'mashup', 'bassboosted', 'loop', 'hour'];
  function scoreVideo(v, t) {
    const vt = norm(v.title), ch = norm(v.artist), tt = norm(cleanT(t.title)), ta = norm(cleanA(t.artist)), ot = norm(t.title);
    let s = 0;
    if (tt && vt.includes(tt)) s += 40;
    if (ta && (vt.includes(ta) || ch.includes(ta))) s += 30;
    if (ch.includes('topic')) s += 12;                                   // « Artiste - Topic » = audio officiel
    if (ch.includes('vevo')) s += 6;
    if (/officialaudio|audioofficiel|officialvideo|clipofficiel/.test(vt)) s += 6;
    BAD.forEach((w) => { if (vt.includes(w) && !ot.includes(w)) s -= 30; });
    if (t.duration && v.duration) {
      const d = Math.abs(v.duration - t.duration);
      s += d <= 3 ? 40 : d <= 8 ? 25 : d <= 20 ? 5 : d > 60 ? -25 : -10;
    }
    return s;
  }
  // mémoire des vidéos déjà trouvées : un titre déjà lancé démarre tout de suite, sans nouvelle recherche
  const VK = 'sonora.vids'; let vmap = null;
  const vload = () => { if (!vmap) { try { vmap = JSON.parse(localStorage.getItem(VK) || '{}'); } catch (_) { vmap = {}; } } return vmap; };
  const vsave = () => { try { const k = Object.keys(vmap); if (k.length > 4000) k.slice(0, k.length - 3000).forEach((x) => delete vmap[x]); localStorage.setItem(VK, JSON.stringify(vmap)); } catch (_) { /* plein */ } };
  const vkey = (t) => norm(cleanA(t.artist) + cleanT(t.title));
  window.sonoraVideo = { vload, vsave, vkey, query: (t) => (cleanA(t.artist) + ' ' + cleanT(t.title)).trim() };   // utilisé par ytpin.js (vidéo choisie à la main)
  async function resolveVideo(t) {
    const c = vload()[vkey(t)];
    if (c && c.v) { t._alts = (c.a || []).filter((x) => x !== c.v); return { videoId: c.v, duration: c.d }; }
    const res = await window.api.ytSearch((cleanA(t.artist) + ' ' + cleanT(t.title)).trim());
    if (!res || !res.length) throw new Error('none');
    const sc = res.map((v) => ({ v, s: scoreVideo(v, t) })).sort((x, y) => y.s - x.s);   // à score égal, l'ordre de YouTube gagne (tri stable)
    const best = sc[0].v;
    t._alts = sc.slice(1, 5).map((x) => x.v.videoId);                                      // vidéos de secours si celle-ci refuse de se lancer
    vload()[vkey(t)] = { v: best.videoId, d: best.duration, a: [best.videoId, ...t._alts] }; vsave();
    return best;
  }
  // pendant qu'un titre joue, on prépare le suivant
  function prefetchNext() {
    const n = S.queue[S.qi + 1];
    if (!n || n.videoId || n.src || !(n.lazy || n.source === 'youtube') || vload()[vkey(n)]) return;
    resolveVideo({ ...n }).catch(() => { /* sans importance */ });
  }
  // Sans clé ni relais : extrait officiel de 30 s fourni par Deezer (gratuit, sans compte)
  let notedPreview = false;
  async function previewFallback(t) {
    const id = t.dzid || (/^dz:/.test(String(t.id)) ? String(t.id).slice(3) : '');
    let url = '';
    if (id) { try { const d = await dz('/track/' + id); url = d && d.preview; } catch (_) { /* on essaie l'adresse mémorisée */ } }   // l'adresse d'un extrait expire : on la redemande
    if (!url && !t.preview30) url = t.preview;
    if (!url) {                                                   // titre venu d'ailleurs (import…) : on le retrouve par son nom
      const d = await dz('/search?limit=5&q=' + encodeURIComponent((cleanA(t.artist) + ' ' + cleanT(t.title)).trim()));
      const tn = norm(cleanT(t.title)), an = norm(cleanA(t.artist));
      const hit = (d.data || []).find((r) => r.preview && (norm(r.title_short || r.title).includes(tn) || tn.includes(norm(r.title_short || r.title))) &&
        (!an || norm(r.artist && r.artist.name).includes(an) || an.includes(norm(r.artist && r.artist.name))));
      url = hit && hit.preview;
    }
    if (!url) return false;
    t.src = url; t.source = 'local'; t.preview30 = true; t.preview = url;
    return true;
  }
  const basePlayIndex = playIndex;
  let playTok = 0;
  const useVideo = (t, id) => { t.videoId = id; t.id = 'y:' + id; t.source = 'youtube'; delete t.src; delete t.preview30; };
  // la vidéo refuse de se lancer (intégration interdite, indisponible…) : on essaie la suivante, puis l'extrait de 30 s
  async function failover(t, why) {
    const i = S.queue.indexOf(t); if (i < 0 || S.queue[S.qi] !== t) return;
    const alt = ytReady ? (t._alts || []).shift() : null;
    if (alt) { useVideo(t, alt); toast('Vidéo indisponible, j’en essaie une autre…'); const r = basePlayIndex(i); watchStart(t); return r; }
    let ok = false; try { ok = await previewFallback(t); } catch (_) { ok = false; }
    if (S.queue[S.qi] !== t) return;
    if (ok) { toast('Lecture complète impossible : extrait de 30 s'); return basePlayIndex(i); }
    toast('Titre indisponible, passage au suivant'); setTimeout(() => { if (S.queue[S.qi] === t) next(true); }, 1200);
  }
  window.sonoraYtError = (code) => { const t = S.queue[S.qi]; if (t && t.source === 'youtube') failover(t, code); };
  // surveille le démarrage : si rien ne se lance au bout de quelques secondes, on bascule
  function watchStart(t) {
    const tok = playTok;
    setTimeout(() => {
      if (tok !== playTok || S.queue[S.qi] !== t || t.source !== 'youtube') return;
      let st = -9; try { st = ytReady ? ytPlayer.getPlayerState() : -9; } catch (_) { /* ignoré */ }
      if (st === -9 || st === -1 || st === 5) failover(t, 'timeout');
    }, 9000);
  }
  playIndex = async function (i) {
    const t = S.queue[i];
    const my = ++playTok;                                  // chaque clic annule les précédents
    if (t && !t.videoId && (t.lazy || (t.source === 'youtube' && !t.src))) {   // titre YouTube sans vidéo connue (import, playlist d'un ami) : on la cherche au moment de la lire
      try {
        const v = await resolveVideo(t);
        if (my !== playTok || S.queue[i] !== t) return;    // un autre titre a été demandé entre-temps
        useVideo(t, v.videoId);
        if (!t.duration && v.duration) t.duration = v.duration;
      } catch (e) {
        if (my !== playTok) return;
        const emsg = String((e && e.message) || e); const noKey = /NO_YT_KEY/.test(emsg);
        const why = (/PUBLIC_\w+|HTTP \d+/.exec(emsg) || [''])[0];
        let ok = false;
        try { ok = await previewFallback(t); } catch (_) { ok = false; }
        if (my !== playTok || S.queue[i] !== t) return;
        if (!ok) { toast('Aucune vidéo trouvée pour ce titre'); return; }
        if (!notedPreview) { notedPreview = true; toast(noKey ? 'Extrait de 30 s (lecture complète indisponible : clé YouTube dans Paramètres › YouTube)' : 'YouTube injoignable' + (why ? ' (' + why + ')' : '') + ' : extrait de 30 s'); }
      }
    }
    if (my !== playTok) return;
    const r = basePlayIndex(i);
    if (t && t.source === 'youtube') { watchStart(t); setTimeout(() => { if (my === playTok) prefetchNext(); }, 2500); }
    return r;
  };

  // ---------- anciens titres et titres importés : on remplace les miniatures par les vraies pochettes ----------
  let upBusy = false;
  async function upgrade() {
    if (upBusy) return;
    upBusy = true;
    const all = [...S.recent, ...S.liked, ...S.playlists.flatMap((p) => p.tracks || [])]
      .filter((t) => t && t.source === 'youtube' && !t.hq && !(t.hqTry && Date.now() - t.hqTry < 6048e5));
    let changed = false;
    for (const t of all.slice(0, 150)) {
      try {
        const q = (cleanT(t.title).replace(/[-–—|]/g, ' ') + ' ' + cleanA(t.artist)).trim();
        const d = await dz('/search?limit=6&q=' + encodeURIComponent(q));
        const hay = norm(t.title + ' ' + t.artist);
        let hit = null;
        for (const r of d.data || []) {
          const tn = norm((r.title || '').replace(/\s*[\(\[][^\)\]]*[\)\]]/g, ''));
          const an = norm(r.artist && r.artist.name);
          if (tn.length >= 2 && an && hay.includes(tn) && hay.includes(an)) { hit = r; break; }
        }
        if (hit && hit.album && hit.album.cover_big) { t.image = hit.album.cover_big; t.hq = true; changed = true; }
        else t.hqTry = Date.now();
      } catch (e) { /* réseau : on réessaiera */ }
      await sleep(300);
    }
    if (changed || all.length) persist();
    if (changed && ['home', 'liked', 'library', 'playlist', 'queue', 'collection'].includes(S.view)) { renderPlaylists(); render(); }
    upBusy = false;
  }
  window.sonoraUpgrade = upgrade;
  window.sonoraDZ = { dz, mk, norm, VER, TYPE, nameB };            // utilisé par la page de playlist (ajout de titres)
  setTimeout(upgrade, 1500);
  setInterval(upgrade, 90000);

  // ---------- photo d'artiste (utilisée par le panneau « en cours de lecture ») ----------
  const photos = new Map();
  // infos artiste (Deezer) pour le panneau « en cours de lecture » quand iTunes ne connaît pas le titre
  const ainfo = new Map();
  window.dzArtistInfo = (name) => {
    const n = cleanA(name), k = norm(n);
    if (!k) return Promise.resolve(null);
    if (!ainfo.has(k)) ainfo.set(k, dz('/search/artist?limit=10&q=' + encodeURIComponent(n)).then((d) => { const l = d.data || [], ex = l.filter((x) => norm(x.name) === k), a = (ex.length ? ex : l).slice().sort((x, y) => (y.nb_fan || 0) - (x.nb_fan || 0))[0]; return a ? { id: a.id, name: a.name, pic: a.picture_xl || a.picture_big || '', fans: a.nb_fan || 0 } : null; }).catch(() => { ainfo.delete(k); return null; }));
    return ainfo.get(k);
  };
  window.dzArtistTop = (id) => dz('/artist/' + id + '/top?limit=12').then((d) => (d.data || []).map((r) => ({ t: r.title_short || r.title, a: r.artist && r.artist.name, u: (r.album && (r.album.cover_medium || r.album.cover)) || '', c: (r.album && r.album.title) || '' }))).catch(() => []);
  window.dzArtist = (name) => {
    const n = cleanA(name), k = norm(n);
    if (!k) return Promise.resolve(null);
    if (!photos.has(k)) {
      photos.set(k, dz('/search/artist?limit=10&q=' + encodeURIComponent(n))
        .then((d) => { const a = (d.data || []).filter((x) => norm(x.name) === k).sort((x, y) => (y.nb_fan || 0) - (x.nb_fan || 0))[0]; return a ? (a.picture_xl || a.picture_big) : null; })
        .catch(() => { photos.delete(k); return null; }));
    }
    return photos.get(k);
  };
})();
