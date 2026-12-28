// Sonora — « Ma musique » : tes propres fichiers MP3, FLAC… sur le PC ou dans le téléphone, lus sans connexion.
// Onglets Titres / Albums / Artistes / Dossiers, recherche, tri, pages album et artiste, dossiers suivis (relus au démarrage),
// glisser-déposer de fichiers ou de dossiers, fichiers introuvables signalés.
(() => {
  'use strict';
  if (typeof S === 'undefined' || typeof VIEWS === 'undefined') return;
  const api = window.api || {};
  const MOBILE = document.documentElement.classList.contains('mobile');
  const PHONE = 'Téléphone';                                                  // « dossier » unique côté Android : toute la musique du téléphone
  const LUI = Object.assign({ tab: 'titres', q: '', sort: 'recent', sub: null }, (() => { try { return JSON.parse(localStorage.getItem('sonora.lui')) || {}; } catch (e) { return {}; } })());
  LUI.sub = null; LUI.q = '';
  const saveUI = () => { try { localStorage.setItem('sonora.lui', JSON.stringify({ tab: LUI.tab, sort: LUI.sort })); } catch (e) { /* ignoré */ } };
  const folders = () => (S.settings.localFolders = Array.isArray(S.settings.localFolders) ? S.settings.localFolders : []);
  const isLocal = (t) => t && t.source === 'local';
  const pathOf = (t) => t.path || (String(t.id || '').startsWith('l:') ? String(t.id).slice(2) : '');
  const under = (p, f) => { if (!p || !f) return false; const a = p.replace(/\\/g, '/').toLowerCase(), b = f.replace(/\\/g, '/').toLowerCase().replace(/\/$/, ''); return a.startsWith(b + '/'); };
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const fmtLong = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };

  // ================= données =================
  const locals = () => S.library.filter(isLocal);
  const mine = () => S.library.filter((t) => t && t.title);   // tout ce qui est dans Ma musique : fichiers ET titres ajoutés depuis l'appli
  function merge(fresh, opts = {}) {
    const byId = new Map(S.library.map((t) => [t.id, t]));
    let n = 0;
    for (const t of fresh) { const o = byId.get(t.id); if (!o) n++; byId.set(t.id, Object.assign({ addedAt: Date.now() }, o || {}, t, o && o.addedAt ? { addedAt: o.addedAt } : {})); }
    let list = [...byId.values()];
    if (opts.dropMissingUnder) {                                              // fichiers disparus des dossiers suivis
      const seen = new Set(fresh.map((t) => t.id));
      list = list.filter((t) => !isLocal(t) || seen.has(t.id) || !opts.dropMissingUnder.some((f) => f === PHONE ? t.phone : under(pathOf(t), f)));
    }
    S.library = list; persist();
    return n;
  }
  const known = () => locals().map((t) => ({ path: pathOf(t), mtime: t.mtime, size: t.size, id: t.id, title: t.title, artist: t.artist, album: t.album, albumArtist: t.albumArtist, track: t.track, disc: t.disc, year: t.year, genre: t.genre, duration: t.duration, image: t.image, src: t.src, source: 'local', ext: t.ext })).filter((t) => t.path);

  // ================= lecture des fichiers (PC : Electron, téléphone : shim Android) =================
  let busy = null;
  const progress = (done, total) => { busy = { done, total }; const b = document.getElementById('lm-busy'); if (b) b.innerHTML = busyHTML(); };
  if (api.onLocalProgress) api.onLocalProgress((s) => progress(s.done, s.total));
  const busyHTML = () => busy ? `<div class="lm-busy-in"><span>Lecture de tes fichiers… ${busy.total ? `${busy.done} / ${busy.total}` : ''}</span><i style="width:${busy.total ? Math.round(busy.done / busy.total * 100) : 30}%"></i></div>` : '';
  const done = () => { busy = null; if (S.view === 'library') render(); };
  async function addFolder() {
    if (!api.localPickFolder) { toast('Mets à jour Sonora (main.js et preload.js) pour ajouter des dossiers.'); return; }
    try {
      busy = { done: 0, total: 0 }; if (S.view === 'library') render();
      const r = await api.localPickFolder(known());
      if (!r) { done(); return; }
      if (!folders().includes(r.folder)) folders().push(r.folder);
      const n = merge(r.tracks, { dropMissingUnder: [r.folder] });
      busy = null; toast(r.tracks.length ? `${r.tracks.length} titre${r.tracks.length > 1 ? 's' : ''} ${MOBILE ? 'trouvés sur le téléphone' : 'dans ce dossier'}${n ? ` (${n} nouveau${n > 1 ? 'x' : ''})` : ''}` : (MOBILE ? 'Aucune musique trouvée sur le téléphone' : 'Aucun fichier audio dans ce dossier'));
      go('library');
    } catch (e) { busy = null; toast(MOBILE ? 'Impossible de lire la musique du téléphone : ' + (e.message || 'erreur') : 'Impossible de lire ce dossier'); done(); }
  }
  async function addFiles() {
    const f = api.localPickFiles || api.pickFiles; if (!f) return;
    try { busy = { done: 0, total: 0 }; const l = await f(known()); busy = null; if (l && l.length) { const n = merge(l); toast(`${n} titre${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`); } go('library'); } catch (e) { busy = null; done(); }
  }
  let scanning = false;
  async function rescan(silent) {
    if (scanning || !api.localScan) return; const fl = folders(); if (!fl.length) { if (!silent) toast('Ajoute d’abord un dossier de musique'); return; }
    scanning = true; if (!silent) { busy = { done: 0, total: 0 }; if (S.view === 'library') render(); }
    try {
      const r = await api.localScan(fl, known());
      const before = locals().length, n = merge(r.tracks, { dropMissingUnder: fl.filter((f) => !(r.missing || []).includes(f)) }), gone = Math.max(0, before + n - locals().length);
      if (!silent) toast(`Ma musique à jour : ${n} nouveau${n > 1 ? 'x' : ''}, ${gone} retiré${gone > 1 ? 's' : ''}`);
      if (r.missing && r.missing.length && !silent) toast('Dossier introuvable : ' + r.missing[0] + ' (disque débranché ?)');
    } catch (e) { if (!silent) toast('Actualisation impossible'); }
    scanning = false; busy = null; if (S.view === 'library') render();
  }
  async function dropPaths(paths) {
    if (!paths.length || !api.localPaths) return;
    busy = { done: 0, total: 0 }; go('library');
    try {
      const r = await api.localPaths(paths, known());
      r.folders.forEach((f) => { if (!folders().includes(f)) folders().push(f); });
      const n = merge(r.tracks, { dropMissingUnder: r.folders });
      toast(r.tracks.length ? `${n} titre${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} à Ma musique` : 'Aucun fichier audio reconnu (MP3, FLAC, WAV, OGG, M4A, OPUS)');
    } catch (e) { toast('Impossible de lire ces fichiers'); }
    busy = null; render();
  }
  // anciens titres locaux (sans infos) : relus une fois pour récupérer titre, album, durée et pochette
  async function upgradeOld() {
    if (!api.localPaths || MOBILE) return;
    const old = locals().filter((t) => !t.path && pathOf(t)); if (!old.length) return;
    try { const r = await api.localPaths(old.map(pathOf), []); merge(r.tracks); if (S.view === 'library') render(); } catch (e) { /* ignoré */ }
  }
  setTimeout(() => { upgradeOld().then(() => rescan(true)); }, 2500);           // au démarrage, sans bloquer l'appli

  // glisser-déposer (PC)
  if (!MOBILE && api.pathsOf) {
    let dz = null;
    const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
    window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); if (!dz) { dz = document.createElement('div'); dz.id = 'lm-drop'; dz.innerHTML = '<div><b>Dépose ici</b><span>Fichiers ou dossiers de musique : ils seront ajoutés à Ma musique</span></div>'; document.body.appendChild(dz); } });
    const off = () => { if (dz) { dz.remove(); dz = null; } };
    window.addEventListener('dragleave', (e) => { if (!e.relatedTarget || e.relatedTarget === document.documentElement) off(); });
    window.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); off(); dropPaths(api.pathsOf(e.dataTransfer.files)); });
  }

  // fichier introuvable / durée manquante
  try {
    audio.addEventListener('error', () => { const t = S.queue[S.qi]; if (isLocal(t)) toast('Fichier introuvable : « ' + t.title + ' » a été déplacé ou supprimé. Actualise Ma musique.'); });
    audio.addEventListener('loadedmetadata', () => { const t = S.queue[S.qi]; if (!isLocal(t) || t.duration || !isFinite(audio.duration)) return; const d = Math.round(audio.duration), l = S.library.find((x) => x.id === t.id); t.duration = d; if (l) { l.duration = d; persist(); } });
  } catch (e) { /* ignoré */ }

  // ================= regroupements =================
  const albumKey = (t) => nrm((t.albumArtist || t.artist) + '|' + (t.album || ''));
  const bySort = {
    recent: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
    title: (a, b) => String(a.title).localeCompare(String(b.title), 'fr'),
    artist: (a, b) => String(a.artist).localeCompare(String(b.artist), 'fr') || String(a.album).localeCompare(String(b.album), 'fr') || (a.disc || 0) - (b.disc || 0) || (a.track || 0) - (b.track || 0),
    album: (a, b) => String(a.album).localeCompare(String(b.album), 'fr') || (a.disc || 0) - (b.disc || 0) || (a.track || 0) - (b.track || 0),
    duration: (a, b) => (b.duration || 0) - (a.duration || 0)
  };
  const inAlbum = (a, b) => (a.disc || 0) - (b.disc || 0) || (a.track || 0) - (b.track || 0) || String(a.title).localeCompare(String(b.title), 'fr');
  function filtered() {
    const q = nrm(LUI.q).trim(); let l = mine();
    if (q) l = l.filter((t) => nrm(t.title + ' ' + t.artist + ' ' + t.album + ' ' + (t.genre || '')).includes(q));
    return l;
  }
  function albums(list) {
    const m = new Map();
    for (const t of list) { const k = albumKey(t); const a = m.get(k) || { key: k, name: t.album || 'Album inconnu', artist: t.albumArtist || t.artist, year: 0, image: '', tracks: [] }; a.tracks.push(t); if (!a.image && t.image) a.image = t.image; if (t.year && (!a.year || t.year < a.year)) a.year = t.year; m.set(k, a); }
    return [...m.values()].sort((a, b) => a.artist.localeCompare(b.artist, 'fr') || (a.year || 0) - (b.year || 0) || a.name.localeCompare(b.name, 'fr'));
  }
  function artists(list) {
    const m = new Map();
    for (const t of list) { const n = t.albumArtist || t.artist || 'Artiste inconnu', k = nrm(n); const a = m.get(k) || { key: k, name: n, image: '', tracks: [] }; a.tracks.push(t); if (!a.image && t.image) a.image = t.image; m.set(k, a); }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }
  const dur = (l) => l.reduce((s, t) => s + (t.duration || 0), 0);
  const bg = (u) => u ? ` style="background-image:url('${esc(u)}')"` : '';

  // ================= affichage =================
  const ICON = {
    folder: '<svg viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 014.5 5h4.2l2 2.2h8.8A1.5 1.5 0 0121 8.7v9.8a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5z"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
    disc: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/></svg>'
  };
  const TABS = [['titres', 'Titres'], ['albums', 'Albums'], ['artistes', 'Artistes'], ['dossiers', MOBILE ? 'Sources' : 'Dossiers']];
  const SORTS = [['recent', 'Ajout récent'], ['title', 'Titre'], ['artist', 'Artiste'], ['album', 'Album'], ['duration', 'Durée']];
  function addButtons(primary) {
    return MOBILE
      ? `<button class="btn ${primary ? '' : 'ghost'}" data-lm="folder">${ICON.phone} Trouver la musique du téléphone</button>`
      : `<button class="btn ${primary ? '' : 'ghost'}" data-lm="folder">${ICON.folder} Ajouter un dossier</button><button class="btn ghost" data-lm="files">${ICON.file} Ajouter des fichiers</button>`;
  }
  function header(all) {
    const al = albums(all).length, ar = artists(all).length;
    return `<div class="lm-head"><div class="lm-cover">${I.library}</div><div class="lm-info"><div class="ph-kind">Bibliothèque</div><h1>Ma musique</h1>` +
      `<div class="ph-meta">${all.length} titre${all.length > 1 ? 's' : ''} · ${al} album${al > 1 ? 's' : ''} · ${ar} artiste${ar > 1 ? 's' : ''}${dur(all) ? ' · ' + fmtLong(dur(all)) : ''}${all.every(isLocal) ? ' · lisible sans connexion' : ''}</div></div></div>` +
      `<div class="row ph-actions">${all.length ? `<button class="btn" data-lm="playall">${I.play} Tout lire</button><button class="btn ghost" data-lm="shuffle">${I.shuffle} Aléatoire</button>` : ''}${addButtons(!all.length)}` +
      `${folders().length ? `<button class="btn ghost" data-lm="rescan" title="Relire tes dossiers : nouveaux fichiers, fichiers supprimés">${ICON.refresh} Actualiser</button>` : ''}</div>` +
      `<div id="lm-busy" class="lm-busy">${busyHTML()}</div>`;
  }
  function toolbar() {
    return `<div class="lm-bar"><div class="lm-tabs" role="tablist">${TABS.map(([k, n]) => `<button class="${LUI.tab === k ? 'on' : ''}" data-lm="tab" data-t="${k}" role="tab" aria-selected="${LUI.tab === k}">${n}</button>`).join('')}</div>` +
      (LUI.tab === 'dossiers' ? '' : `<div class="lm-find"><span>${I.search}</span><input id="lm-q" placeholder="Chercher dans ta musique" value="${esc(LUI.q)}" autocomplete="off" spellcheck="false"></div>`) +
      (LUI.tab === 'titres' ? `<select id="lm-sort" class="lm-sel" aria-label="Trier">${SORTS.map(([k, n]) => `<option value="${k}" ${LUI.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '') + '</div>';
  }
  function empty() {
    return `<div class="lm-empty"><div class="lm-empty-ic">${I.library}</div><h2>${MOBILE ? 'Ta musique, même sans réseau' : 'Glisse tes dossiers de musique ici'}</h2>` +
      `<p>${MOBILE ? 'Sonora trouve les MP3, FLAC… enregistrés dans le téléphone (téléchargements, carte SD…). Ils se lisent sans connexion.' : 'MP3, FLAC, WAV, OGG, M4A, OPUS. Titre, artiste, album et pochette sont lus dans les fichiers, et tout se lit sans connexion. Les dossiers ajoutés sont relus à chaque démarrage.'}</p>` +
      `<div class="row" style="justify-content:center">${addButtons(true)}</div></div>`;
  }
  function cards(items, kind) {
    if (!items.length) return '<div class="empty">Rien ne correspond à ta recherche.</div>';
    return `<div class="lm-grid">${items.map((a, i) => `<div class="lm-card ${kind === 'artist' ? 'round' : ''}" data-lm="${kind}" data-k="${esc(a.key)}" role="button" tabindex="0">` +
      `<div class="lm-art"${bg(a.image)}>${a.image ? '' : (kind === 'artist' ? ICON.user : ICON.disc)}<button class="lm-play" data-lm="play${kind}" data-k="${esc(a.key)}" title="Lire" aria-label="Lire ${esc(a.name)}">${I.play}</button></div>` +
      `<b>${esc(a.name)}</b><span>${kind === 'artist' ? `${a.tracks.length} titre${a.tracks.length > 1 ? 's' : ''}` : esc(a.artist) + (a.year ? ' · ' + a.year : '')}</span></div>`).join('')}</div>`;
  }
  function subPage() {
    const all = mine(), s = LUI.sub;
    const back = `<div class="row" style="margin-bottom:10px"><button class="btn ghost small" data-lm="back">${I.arrowLeft} Ma musique</button></div>`;
    if (s.kind === 'album') {
      const a = albums(all).find((x) => x.key === s.key); if (!a) { LUI.sub = null; return main(); }
      const l = a.tracks.slice().sort(inAlbum);
      return back + `<div class="page-head"><div class="ph-cover"${bg(a.image)}>${a.image ? '' : ICON.disc}</div><div class="ph-info"><div class="ph-kind">Album</div><h1>${esc(a.name)}</h1>` +
        `<div class="ph-meta"><a class="lm-link" data-lm="artist" data-k="${esc(nrm(a.artist))}">${esc(a.artist)}</a>${a.year ? ' · ' + a.year : ''} · ${l.length} titre${l.length > 1 ? 's' : ''}${dur(l) ? ' · ' + fmtLong(dur(l)) : ''}</div></div></div>` +
        `<div class="row ph-actions"><button class="btn" data-act="play-all">${I.play} Lire</button><button class="btn ghost" data-act="shuffle-list">${I.shuffle} Aléatoire</button></div>` + trackRows(l, {});
    }
    const ar = artists(all).find((x) => x.key === s.key); if (!ar) { LUI.sub = null; return main(); }
    const als = albums(ar.tracks), l = ar.tracks.slice().sort(bySort.artist);
    return back + `<div class="page-head"><div class="ph-cover lm-round"${bg(ar.image)}>${ar.image ? '' : ICON.user}</div><div class="ph-info"><div class="ph-kind">Artiste</div><h1>${esc(ar.name)}</h1>` +
      `<div class="ph-meta">${als.length} album${als.length > 1 ? 's' : ''} · ${l.length} titre${l.length > 1 ? 's' : ''}${dur(l) ? ' · ' + fmtLong(dur(l)) : ''}</div></div></div>` +
      `<div class="row ph-actions"><button class="btn" data-act="play-all">${I.play} Lire</button><button class="btn ghost" data-act="shuffle-list">${I.shuffle} Aléatoire</button></div>` +
      (als.length > 1 ? `<h2 class="lm-h2">Albums</h2>${cards(als, 'album')}<h2 class="lm-h2">Tous les titres</h2>` : '') + trackRows(l, {});
  }
  function folderTab(all) {
    const fl = folders();
    const rows = fl.map((f, i) => { const n = f === PHONE ? all.filter((t) => t.phone).length : all.filter((t) => under(pathOf(t), f)).length;
      return `<div class="lm-folder"><span class="ic">${f === PHONE ? ICON.phone : ICON.folder}</span><div><b>${esc(f === PHONE ? 'Musique du téléphone' : f.split(/[\\/]/).filter(Boolean).pop() || f)}</b><span>${esc(f === PHONE ? 'Stockage interne et carte SD' : f)} · ${n} titre${n > 1 ? 's' : ''}</span></div>` +
        `${!MOBILE && api.localReveal ? `<button class="btn ghost small" data-lm="reveal" data-i="${i}">Ouvrir</button>` : ''}<button class="btn ghost small" data-lm="unfolder" data-i="${i}">Retirer</button></div>`; }).join('');
    const loose = all.filter((t) => !fl.some((f) => f === PHONE ? t.phone : under(pathOf(t), f))).length;
    return `<div class="lm-folders">${rows || `<div class="empty">${MOBILE ? 'Aucune source pour l’instant.' : 'Aucun dossier suivi. Les dossiers ajoutés sont relus à chaque démarrage : nouveaux fichiers ajoutés, fichiers supprimés retirés.'}</div>`}` +
      (loose ? `<div class="lm-folder"><span class="ic">${ICON.file}</span><div><b>Fichiers ajoutés un par un</b><span>${loose} titre${loose > 1 ? 's' : ''}</span></div></div>` : '') +
      `<div class="row" style="margin-top:14px">${addButtons(false)}${fl.length ? `<button class="btn ghost" data-lm="rescan">${ICON.refresh} Actualiser</button>` : ''}</div></div>`;
  }
  function main() {
    const all = mine();
    if (!all.length && !busy) return header(all) + empty();
    let body = '';
    const l = filtered();
    if (LUI.tab === 'titres') body = l.length ? trackRows(l.slice().sort(bySort[LUI.sort] || bySort.recent), {}) : '<div class="empty">Rien ne correspond à ta recherche.</div>';
    else if (LUI.tab === 'albums') body = cards(albums(l), 'album');
    else if (LUI.tab === 'artistes') body = cards(artists(l), 'artist');
    else body = folderTab(locals());
    return header(all) + toolbar() + body;
  }
  VIEWS.library = () => `<div class="lm">${LUI.sub ? subPage() : main()}</div>`;

  // ================= actions =================
  const playList = (l, shuffle) => { if (!l.length) return; if (shuffle) S.shuffle = true; playFrom(l, shuffle ? Math.floor(Math.random() * l.length) : 0, 'Ma musique'); };
  const keep = () => { const i = document.getElementById('lm-q'); return i && document.activeElement === i ? i.selectionStart : -1; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lm]'); if (!b || !b.closest('.lm, #lm-drop')) return;
    const a = b.dataset.lm, k = b.dataset.k;
    if (a !== 'tab') e.stopPropagation();
    const all = mine();
    switch (a) {
      case 'folder': addFolder(); break;
      case 'files': addFiles(); break;
      case 'rescan': rescan(false); break;
      case 'playall': playList(all.slice().sort(bySort.artist)); break;
      case 'shuffle': playList(all, true); break;
      case 'tab': LUI.tab = b.dataset.t; saveUI(); render(); break;
      case 'back': LUI.sub = null; render(); break;
      case 'album': case 'artist': LUI.sub = { kind: a, key: k }; render(); try { document.getElementById('main').scrollTop = 0; } catch (err) { /* ignoré */ } break;
      case 'playalbum': { const x = albums(all).find((y) => y.key === k); if (x) playList(x.tracks.slice().sort(inAlbum)); break; }
      case 'playartist': { const x = artists(all).find((y) => y.key === k); if (x) playList(x.tracks.slice().sort(bySort.artist)); break; }
      case 'reveal': { const f = folders()[+b.dataset.i]; if (f && api.localReveal) api.localReveal(f); break; }
      case 'unfolder': {
        const f = folders()[+b.dataset.i]; if (!f) break;
        S.settings.localFolders = folders().filter((x) => x !== f);
        S.library = S.library.filter((t) => !isLocal(t) || !(f === PHONE ? t.phone : under(pathOf(t), f)));
        persist(); toast('Dossier retiré de Ma musique (tes fichiers ne sont pas supprimés)'); render(); break;
      }
    }
  }, true);
  document.addEventListener('keydown', (e) => {
    const c = e.target && e.target.closest && e.target.closest('.lm [data-lm="album"], .lm [data-lm="artist"]');
    if (c && (e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); c.click(); }
  });
  let qT = 0;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'lm-q') return;
    LUI.q = e.target.value; clearTimeout(qT);
    qT = setTimeout(() => { const pos = keep(); render(); const i = document.getElementById('lm-q'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (err) { /* ignoré */ } } }, 160);
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'lm-sort') { LUI.sort = e.target.value; saveUI(); render(); } });
  // revenir sur « Ma musique » depuis la barre de gauche : on repart de la page principale
  const _go = go; go = function (v, arg) { if (v === 'library' && S.view !== 'library') LUI.sub = null; return _go.apply(this, arguments); };

  // ================= styles =================
  const css = `
.lm-head { display: flex; align-items: flex-end; gap: 28px; margin: 12px 0 18px; }
.lm-cover { width: 232px; height: 232px; flex: none; border-radius: 14px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #6b34c9, #2a5fd0 60%, #c03f8f); box-shadow: 0 24px 48px -20px rgba(0, 0, 0, .75); }
.lm-cover svg { width: 84px; height: 84px; }
.lm-info h1 { font-family: var(--disp); font-weight: 900; letter-spacing: -2px; line-height: 1; margin: 6px 0 14px; font-size: clamp(40px, 4.6vw, 68px); }
.lm .ph-actions .btn svg, .lm-folders .btn svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; vertical-align: -3px; margin-right: 4px; }
.lm-busy:empty { display: none; }
.lm-busy-in { position: relative; overflow: hidden; margin: 4px 0 14px; padding: 12px 16px; border-radius: 14px; background: rgba(22, 22, 24, .45); border: 1px solid rgba(255, 255, 255, .08); font-weight: 700; font-size: 14px; }
.lm-busy-in i { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, var(--accent), #c03f8f); transition: width .3s; }
.lm-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 8px 0 16px; }
.lm-tabs { display: inline-flex; padding: 4px; border-radius: 14px; background: rgba(22, 22, 24, .4); border: 1px solid rgba(255, 255, 255, .07); }
.lm-tabs button { padding: 9px 16px; border-radius: 10px; font-weight: 800; font-size: 14px; color: var(--muted); }
.lm-tabs button.on { background: color-mix(in srgb, var(--accent) 35%, transparent); color: #fff; }
.lm-find { flex: 1; min-width: 200px; max-width: 380px; display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; border-radius: 12px; background: rgba(22, 22, 24, .4); border: 1px solid rgba(255, 255, 255, .08); }
.lm-find svg { width: 18px; height: 18px; color: var(--muted); }
.lm-find input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; color: var(--text); font-size: 14.5px; font-weight: 600; }
.lm-sel { height: 42px; padding: 0 12px; border-radius: 12px; background: rgba(22, 22, 24, .55); color: var(--text); border: 1px solid rgba(255, 255, 255, .1); font-weight: 700; font-size: 14px; }
.lm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(172px, 1fr)); gap: 18px 16px; }
.lm-card { cursor: pointer; min-width: 0; border-radius: 14px; padding: 8px; transition: background .15s; }
.lm-card:hover { background: rgba(255, 255, 255, .06); }
.lm-card .lm-art { position: relative; aspect-ratio: 1; border-radius: 12px; background: #28282a center / cover; display: grid; place-items: center; color: rgba(255, 255, 255, .5); box-shadow: 0 14px 28px -16px rgba(0, 0, 0, .8); margin-bottom: 10px; }
.lm-card.round .lm-art { border-radius: 50%; }
.lm-art > svg { width: 42%; height: 42%; fill: none; stroke: currentColor; stroke-width: 1.6; }
.lm-card b { display: block; font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lm-card.round b, .lm-card.round span { text-align: center; }
.lm-card span { display: block; font-size: 13px; font-weight: 600; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lm-play { position: absolute; right: 8px; bottom: 8px; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: #fff; color: #19191b; opacity: 0; transform: translateY(6px); transition: opacity .15s, transform .15s; box-shadow: 0 8px 18px rgba(0, 0, 0, .4); }
.lm-play svg { width: 18px; height: 18px; } .lm-card:hover .lm-play, .lm-play:focus-visible { opacity: 1; transform: none; }
.lm-h2 { font-family: var(--disp); font-size: 24px; font-weight: 800; margin: 26px 0 12px; }
.lm-round { border-radius: 50% !important; }
.ph-cover > svg { width: 40%; height: 40%; margin: 30%; fill: none; stroke: rgba(255, 255, 255, .55); stroke-width: 1.6; }
.lm-link { cursor: pointer; font-weight: 800; color: var(--text); } .lm-link:hover { text-decoration: underline; }
.lm-folders { display: grid; gap: 8px; }
.lm-folder { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 14px; background: rgba(22, 22, 24, .34); border: 1px solid rgba(255, 255, 255, .08); }
.lm-folder .ic { width: 42px; height: 42px; flex: none; border-radius: 12px; display: grid; place-items: center; background: color-mix(in srgb, var(--accent) 20%, transparent); }
.lm-folder .ic svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
.lm-folder > div { flex: 1; min-width: 0; } .lm-folder b { display: block; font-size: 15px; font-weight: 800; }
.lm-folder > div > span { display: block; font-size: 12.5px; font-weight: 600; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lm-empty { text-align: center; padding: 50px 20px; margin-top: 8px; border-radius: 22px; border: 2px dashed rgba(212, 212, 214, .25); background: rgba(22, 22, 24, .3); }
.lm-empty-ic { width: 76px; height: 76px; margin: 0 auto 14px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(135deg, var(--accent), #c03f8f); color: #fff; } .lm-empty-ic svg { width: 38px; height: 38px; }
.lm-empty h2 { font-family: var(--disp); font-size: 28px; font-weight: 900; margin: 0 0 8px; }
.lm-empty p { max-width: 520px; margin: 0 auto 18px; color: var(--muted); font-weight: 600; line-height: 1.5; }
.lm-empty .btn svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; vertical-align: -3px; margin-right: 4px; }
#lm-drop { position: fixed; inset: 0; z-index: 9000; display: grid; place-items: center; background: rgba(25, 25, 27, .72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); pointer-events: none; }
#lm-drop > div { padding: 40px 56px; border-radius: 26px; border: 3px dashed rgba(208, 208, 210, .7); text-align: center; }
#lm-drop b { display: block; font-family: var(--disp); font-size: 40px; font-weight: 900; } #lm-drop span { font-weight: 700; color: #dfdfe1; }
html.mobile .lm-head { gap: 14px; align-items: center; } html.mobile .lm-cover { width: 96px; height: 96px; } html.mobile .lm-cover svg { width: 40px; height: 40px; }
html.mobile .lm-info h1 { font-size: 30px; letter-spacing: -.8px; margin: 2px 0 6px; } html.mobile .lm-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
html.mobile .lm-find { max-width: none; } html.mobile .lm-tabs { width: 100%; } html.mobile .lm-tabs button { flex: 1; padding: 9px 6px; }
html.mobile .lm-play { opacity: 1; transform: none; width: 38px; height: 38px; }`;
  const st = document.createElement('style'); st.id = 'local-css'; st.textContent = css; document.head.appendChild(st);
  window.sonoraLocal = { rescan, addFolder, merge };
})();
