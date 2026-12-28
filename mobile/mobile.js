/* Sonora mobile : comportements propres au téléphone */
(function () {
  const Cap = window.Capacitor;
  // bouton « retour » d'Android : ferme le plein écran / une fenêtre, sinon revient à l'écran précédent, sinon réduit l'appli
  try {
    const App = Cap && Cap.Plugins && Cap.Plugins.App;
    if (App && App.addListener) App.addListener('backButton', () => {
      const sm = document.getElementById('settings-modal');
      if (sm && !sm.classList.contains('hidden')) { if (sm.classList.contains('m-pane')) { sm.classList.remove('m-pane'); sm.classList.add('m-list'); } else { const x = sm.querySelector('.set-x'); if (x) x.click(); } return; }
      const fsx = document.getElementById('fs');
      if (fsx && !fsx.classList.contains('hidden') && !fsx.classList.contains('cover')) { delete fsx.dataset.ly; const lb = fsx.querySelector('.fs-ly-btn'); if (lb) lb.click(); return; }
      const sp = document.getElementById('search-pop');
      if (sp && !sp.classList.contains('hidden')) { sp.classList.add('hidden'); const si = document.getElementById('search-input'); if (si) si.blur(); document.documentElement.classList.remove('srch'); return; }
      const fs = window.sonoraFS;
      if (fs && document.getElementById('fs') && !document.getElementById('fs').hidden && document.getElementById('fs').classList.contains('open')) { try { fs.close(); return; } catch (e) { /* suite */ } }
      const bk = document.querySelector('#main [data-lv=back], #main > .row:first-child .btn');
      if (bk) { bk.click(); return; }
      if (typeof S !== 'undefined' && S.view && S.view !== 'home') { go('home'); return; }
      App.minimizeApp && App.minimizeApp();
    });
  } catch (e) { /* hors Android */ }
  // un tap sur le mini-lecteur (hors cœur) ouvre le lecteur en grand
  // (au toucher direct : sur iPhone, un « click » sur une zone qui n'est pas un bouton se perdait souvent -> il fallait taper plusieurs fois)
  let mpT = null, mpLast = 0;
  const mpOpen = () => { if (Date.now() - mpLast < 600) return; mpLast = Date.now(); const b = document.getElementById('btn-full'); if (b) b.click(); };
  const mpSkip = (t) => !t.closest || !t.closest('#player') || !!t.closest('#np-like, #m-mini-dev, button, a, input, [role=slider], .seek, #seek');
  document.addEventListener('touchstart', (e) => { const t = e.target; if (mpSkip(t)) { mpT = null; return; } const p = e.touches[0]; mpT = { x: p.clientX, y: p.clientY, t: Date.now() }; }, { passive: true, capture: true });
  document.addEventListener('touchend', (e) => {
    const g = mpT; mpT = null; if (!g) return; const p = e.changedTouches[0];
    if (Math.hypot(p.clientX - g.x, p.clientY - g.y) < 12 && Date.now() - g.t < 500) { e.preventDefault(); mpOpen(); }
  }, { passive: false, capture: true });
  document.addEventListener('click', (e) => { if (!mpSkip(e.target)) mpOpen(); });   // souris / clavier

  // --- barre d'état : le contenu commence sous l'heure/batterie (sinon le haut de l'appli est inaccessible)
  const root = document.documentElement;
  (async () => {
    try {
      const SB = Cap && Cap.Plugins && Cap.Plugins.StatusBar;
      const IOS = Cap && Cap.getPlatform && Cap.getPlatform() === 'ios';
      // iPhone : l'appli passe sous l'heure et la Dynamic Island (comme les vraies applis) ; Android : sous la barre d'état
      if (SB) { try { await SB.setOverlaysWebView({ overlay: !!IOS }); } catch (e) { /* ignoré */ } if (!IOS) { try { await SB.setBackgroundColor({ color: '#0b0b0f' }); } catch (e) { /* ignoré */ } } try { await SB.setStyle({ style: 'DARK' }); } catch (e) { /* ignoré */ } }
    } catch (e) { /* hors Android */ }
    // marge du haut : le téléphone dit lui-même de combien la barre d'état recouvre la page (+ une petite marge)
    (async () => {
      const I = Cap && Cap.Plugins && Cap.Plugins.Island; if (!I || !I.insets) return;
      const apply = async () => { try { const r = await I.insets(); if (r && r.top >= 0) { root.style.setProperty('--sat-js', (r.top ? r.top + 4 : 0) + 'px'); root.dataset.satNative = '1'; } } catch (e) { /* ignoré */ } };
      await apply(); [300, 1200, 3500].forEach((ms) => setTimeout(apply, ms));
      window.addEventListener('resize', apply); window.addEventListener('orientationchange', () => setTimeout(apply, 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
    })();
    // si le système laisse quand même la page passer sous la barre d'état, on ajoute une marge de secours
    try {
      const SB = Cap && Cap.Plugins && Cap.Plugins.StatusBar, info = SB && SB.getInfo ? await SB.getInfo() : null;
      const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden';
      document.body.appendChild(probe); const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0; probe.remove();
      if (root.dataset.satNative !== '1' && Cap && Cap.isNativePlatform && Cap.isNativePlatform() && !inset && (!info || info.overlays !== false)) root.style.setProperty('--sat-js', '34px');
    } catch (e) { /* ignoré */ }
  })();
  // --- vue courante (pour masquer l'en-tête sur les pages détail)
  setInterval(() => { try { if (typeof S !== 'undefined' && root.dataset.v !== S.view) root.dataset.v = S.view; } catch (e) { /* ignoré */ } }, 250);
  // --- clavier : on masque les barres du bas seulement quand il est vraiment ouvert
  const vh = () => (window.visualViewport ? window.visualViewport.height : window.innerHeight);
  let maxH = vh();
  const chkKb = () => { maxH = Math.max(maxH, vh()); root.classList.toggle('kb', vh() < maxH - 140); };
  window.addEventListener('resize', chkKb); if (window.visualViewport) window.visualViewport.addEventListener('resize', chkKb);
  // --- mode recherche : champ en grand, pas d'avatar
  const isField = (el) => el && el.id === 'search-input';
  const updSrch = () => { const p = document.getElementById('search-pop'); root.classList.toggle('srch', !!(p && !p.classList.contains('hidden')) || isField(document.activeElement)); };
  document.addEventListener('focusin', () => setTimeout(updSrch, 0));
  document.addEventListener('focusout', () => setTimeout(updSrch, 150));
  setInterval(updSrch, 400);
  // le mode recherche suit l'ouverture/fermeture du panneau IMMÉDIATEMENT (sinon la page du dessous clignote une fraction de seconde)
  (function () { const p = document.getElementById('search-pop'); if (p) new MutationObserver(updSrch).observe(p, { attributes: true, attributeFilter: ['class'] }); })();
  // le clavier se ferme dès qu'on fait défiler les résultats
  document.addEventListener('touchmove', (e) => { if (e.target.closest && e.target.closest('#search-pop') && isField(document.activeElement)) document.activeElement.blur(); }, { passive: true });
  // un onglet du bas ferme la recherche
  document.addEventListener('click', (e) => {
    const n = e.target.closest('#sidebar .nav'); if (!n) return;
    const smm = document.getElementById('settings-modal');
    if (smm && !smm.classList.contains('hidden')) { const xb = smm.querySelector('[data-st=close]'); if (xb && !n.matches('.bottom, #nav-settings')) xb.click(); }
    if (n.id === 'nav-search') return;
    const i = document.getElementById('search-input'); if (i) { i.blur(); }
    const p = document.getElementById('search-pop'); if (p) p.classList.add('hidden');
    setTimeout(updSrch, 50);
  }, true);
  // --- « Recherches récentes » de l'accueil : égaliseur à droite du titre en cours de lecture
  setInterval(() => {
    try {
      const hh = (window.sonoraHist && window.sonoraHist.get && window.sonoraHist.get()) || [];
      document.querySelectorAll('#home-root .rs-t').forEach((el) => {
        const x = hh[+el.dataset.i]; let on = !!(x && x.kind === 'track' && x.track && typeof onNow === 'function' && onNow(x.track));
        if (!on && x && x.kind === 'album' && typeof S !== 'undefined' && S.queue && S.qi >= 0) {
          const c = S.queue[S.qi], nz = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
          on = !!c && ((c.albumId != null && String(c.albumId) === String(x.id)) || (!!c.album && nz(c.album) === nz(x.title)));
        }
        if (el.classList.contains('m-playing') !== on) el.classList.toggle('m-playing', on);
      });
    } catch (e) { /* ignoré */ }
  }, 500);
  // --- pastilles à droite de l'avatar : Tout / Nouveautés / Tendances (filtrent l'accueil)
  (function () {
    const CH = [['all', 'Tout'], ['new', 'Nouveautés'], ['trend', 'Tendances']];
    let F = 'all';
    const mk = () => {
      const tb = document.getElementById('topbar'); if (!tb || tb.querySelector('.m-chips')) return;
      const w = document.createElement('div'); w.className = 'm-chips';
      CH.forEach(([v, t]) => { const b = document.createElement('button'); b.className = 'm-chip'; b.dataset.f = v; b.textContent = t; w.appendChild(b); });
      w.addEventListener('click', (e) => {
        const b = e.target.closest('.m-chip'); if (!b) return;
        F = b.dataset.f;
        if (typeof S !== 'undefined' && S.view !== 'home' && typeof go === 'function') go('home');
        const m = document.getElementById('main'); if (m) m.scrollTop = 0;
        apply();
      });
      tb.appendChild(w);
    };
    const apply = () => {
      const r = document.getElementById('home-root'); if (r && r.dataset.f !== F) r.dataset.f = F;
      const home = document.documentElement.dataset.v === 'home';
      document.querySelectorAll('.m-chip').forEach((b) => b.classList.toggle('on', home && b.dataset.f === F));
    };
    mk(); setInterval(() => { mk(); apply(); }, 250);
  })();
  // --- le bouton compte (avatar) va dans l'en-tête, comme sur Spotify
  const placeDock = () => {
    const d = document.getElementById('acct-dock') || window.__dockRef, tb = document.getElementById('topbar'), lt = document.querySelector('#main .lib-top');
    if (d) window.__dockRef = d;
    if (lt && !lt.querySelector('.m-lsearch')) {
      const b = document.createElement('button'); b.className = 'm-lsearch'; b.setAttribute('aria-label', 'Rechercher');
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>';
      b.onclick = () => { const n = document.getElementById('nav-search'); if (n) n.click(); };
      lt.insertBefore(b, lt.querySelector('.lib-btns'));
    }
    const tgt = lt || tb;
    if (d && tgt && (d.parentNode !== tgt || !document.contains(d))) tgt.insertBefore(d, tgt.firstChild);
  };
  try { if (!localStorage.getItem('m.libl') && typeof S !== 'undefined') { S.libUI.view = 'list'; localStorage.setItem('sonora.libui', JSON.stringify(S.libUI)); localStorage.setItem('m.libl', '1'); } } catch (e) { /* ignoré */ }
  placeDock(); new MutationObserver(placeDock).observe(document.body, { childList: true, subtree: true }); setInterval(placeDock, 700);
  // --- l'onglet « Recherche » met le curseur dans le champ
  // l'onglet « Recherche » ouvre la page de recherche SANS clavier ; le clavier n'apparaît qu'en touchant le champ
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#nav-search')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const i = document.getElementById('search-input'); if (i) i.blur();
    resetSearch();
    if (window.sonoraSearchPop) window.sonoraSearchPop.open();
    root.classList.add('srch');
  }, true);

  // la fenêtre de résultats de recherche sort de l'en-tête pour pouvoir couvrir l'écran
  const liftPop = () => { const p = document.getElementById('search-pop'), a = document.getElementById('app'); if (p && a && p.parentNode !== a) a.appendChild(p); };
  liftPop(); new MutationObserver(liftPop).observe(document.body, { childList: true, subtree: true });

  // taper sur un résultat ne doit pas fermer la fenêtre avant le clic (sinon le clic tombe sur l'accueil)
  document.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('#search-pop')) e.stopPropagation(); }, true);
  // la recherche se vide à chaque fois : on repart de zéro et les recherches récentes reviennent
  const resetSearch = () => {
    const i = document.getElementById('search-input'); if (!i || !i.value) return;
    i.value = ''; try { if (typeof S !== 'undefined') S.searchQ = ''; } catch (e) { /* ignoré */ }
    i.dispatchEvent(new Event('input', { bubbles: true }));
    if (window.sonoraSearchPop) window.sonoraSearchPop.close();
    updSrch();
  };
  setInterval(() => { const p = document.getElementById('search-pop'); if (p && p.classList.contains('hidden')) { if (isField(document.activeElement)) document.activeElement.blur(); resetSearch(); } }, 300);
  // ---- téléphone un peu ancien : mode léger automatique (sans flous coûteux) si le téléphone est faible ou si ça saccade
  (function () {
    try {
      if (localStorage.getItem('m.lite') === '0') return;            // effets de verre forcés par toi (Paramètres → Apparence)
      if (localStorage.getItem('m.lite') === '1') { root.classList.add('lite'); return; }
      const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
      if (weak) { root.classList.add('lite'); return; }
    } catch (e) { /* ignoré */ }
    let busy = false, strikes = 0; const t0 = performance.now();
    setInterval(() => {
      const fsx = document.getElementById('fs'), fsOpen = fsx && !fsx.classList.contains('hidden');
      if (busy || document.hidden || root.classList.contains('lite') || !(performance.now() - t0 < 90000 || fsOpen)) return;
      busy = true; let n = 0; const s = performance.now();
      const f = () => { n++; if (performance.now() - s < 1500) requestAnimationFrame(f); else { busy = false; const fps = n / ((performance.now() - s) / 1000); if (fps < 40) { if (++strikes >= 2) { root.classList.add('lite'); try { localStorage.setItem('m.lite', '1'); } catch (e) { /* ignoré */ } } } else strikes = 0; } };
      requestAnimationFrame(f);
    }, 4000);
  })();

  // appui : gris seulement pour un tap bref (jamais en glissant ni en appui long)
  (function () {
    const SEL = '.track,.lv-row,.lib-card,.plp-track,.queue-row,.rs-t,.hm-trow';
    let el = null, sx = 0, sy = 0, t0 = 0;
    document.addEventListener('touchstart', (e) => { const x = e.target.closest && e.target.closest(SEL); el = x || null; if (!x) return; const p = e.touches[0]; sx = p.clientX; sy = p.clientY; t0 = Date.now(); }, { passive: true, capture: true });
    document.addEventListener('touchmove', (e) => { if (!el) return; const p = e.touches[0]; if (Math.abs(p.clientX - sx) > 8 || Math.abs(p.clientY - sy) > 8) el = null; }, { passive: true, capture: true });
    document.addEventListener('touchend', () => { const x = el; el = null; if (x && Date.now() - t0 < 350) { x.classList.add('m-tap'); setTimeout(() => x.classList.remove('m-tap'), 140); } }, { passive: true, capture: true });
    ['touchcancel', 'contextmenu'].forEach((ev) => document.addEventListener(ev, () => { el = null; document.querySelectorAll('.m-tap').forEach((n) => n.classList.remove('m-tap')); }, { passive: true, capture: true }));
  })();
  // couleur de la playlist (fond de page + titre en cours) et état lecture pour l'égaliseur
  setInterval(() => {
    try {
      const m = document.getElementById('main'), c = m && m.style.getPropertyValue('--plp-c');
      if (c) root.style.setProperty('--m-pc', c); else root.style.removeProperty('--m-pc');
      const pl = typeof isPaused === 'function' && !isPaused(); if (pl) { window.__plT = Date.now(); root.classList.add('m-pl'); } else if (Date.now() - (window.__plT || 0) > 2500) root.classList.remove('m-pl');   // pause très brève (chargement du titre suivant) : l'égaliseur ne s'arrête pas
    } catch (e) { /* ignoré */ }
  }, 400);
  // fond d'ambiance : fondu doux entre deux palettes (opacité seulement, rien n'est repeint pendant le fondu)
  (function () {
    const host = document.createElement('div'); host.id = 'm-amb'; document.body.insertBefore(host, document.body.firstChild);
    let last = '', cur = null;
    const upd = () => {
      const cs = getComputedStyle(root), v = [1, 2, 3, 4].map((i) => cs.getPropertyValue('--amb' + i).trim()), k = v.join('|');
      if (!v[0] || k === last) return; last = k;
      const n = document.createElement('div'); n.className = 'm-amb-l' + (cur ? '' : ' first');
      v.forEach((c, i) => n.style.setProperty('--a' + (i + 1), c)); host.appendChild(n);
      if (!cur) n.style.opacity = '1'; else requestAnimationFrame(() => requestAnimationFrame(() => { n.style.opacity = '1'; }));
      const old = cur; cur = n; if (old) setTimeout(() => old.remove(), 1600);
      while (host.children.length > 3) host.firstChild.remove();
    };
    setInterval(upd, 300); upd();
  })();
  // bibliothèque : la playlist en cours de lecture est marquée
  setInterval(() => {
    const cn = (typeof S !== 'undefined' && S.queue && S.queue.length) ? S.ctxName : null;
    document.querySelectorAll('#main .lib-card').forEach((c) => { const t = c.querySelector('.lib-t'); c.classList.toggle('m-playing', !!cn && !!t && t.textContent.trim() === cn); });
  }, 600);

  // file d'attente (panneau de bureau caché sur téléphone) : on ne la redessine pas à chaque changement de titre
  try { const q = window.sonoraQueueUI; if (typeof q === 'function') window.sonoraQueueUI = function () { const p = document.getElementById('queue-panel'); if (p && p.offsetParent !== null) return q.apply(this, arguments); }; } catch (e) { /* ignoré */ }
  // ---- paramètres : liste de sections puis page de la section (comme Spotify)
  (function () {
    const sm = document.getElementById('settings-modal'); if (!sm) return;
    const BACK = '<button class="m-back" aria-label="Retour"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>';
    const setMode = (m) => { sm.classList.toggle('m-pane', m === 'pane'); sm.classList.toggle('m-list', m !== 'pane'); };
    const sync = () => {
      const open = !sm.classList.contains('hidden');
      root.classList.toggle('m-setopen', open);
      // #app est un bloc à part (fixed) : pendant les paramètres, l'île passe au niveau de la page pour rester au-dessus
      const sb = document.getElementById('sidebar'), ap = document.getElementById('app');
      if (sb && ap) {
        if (open && sb.parentNode === ap) { sm._sbNext = sb.nextSibling; document.body.appendChild(sb); }
        else if (!open && sb.parentNode === document.body) ap.insertBefore(sb, sm._sbNext && sm._sbNext.parentNode === ap ? sm._sbNext : null);
      }
      // le mini-lecteur reste visible dans les paramètres (même passage au niveau de la page)
      const pl = document.getElementById('player');
      if (pl && ap) {
        if (open && pl.parentNode === ap) { sm._plNext = pl.nextSibling; document.body.appendChild(pl); }
        else if (!open && pl.parentNode === document.body) ap.insertBefore(pl, sm._plNext && sm._plNext.parentNode === ap ? sm._plNext : null);
      }
      if (open && !sm.dataset.mo) { sm.dataset.mo = '1'; setMode('list'); }
      if (!open) delete sm.dataset.mo;
      const win = sm.querySelector('.set-win');
      if (win && !win.querySelector('.m-back')) win.insertAdjacentHTML('beforeend', BACK);
    };
    new MutationObserver(sync).observe(sm, { attributes: true, attributeFilter: ['class'], childList: true });
    sm.addEventListener('click', (e) => {
      if (e.target.closest('.m-back')) { setMode('list'); const l = sm.querySelector('.set-navlist'); if (l) l.scrollTop = l.scrollTop; return; }
      if (e.target.closest('.sn-i')) { setMode('pane'); const sc = sm.querySelector('.set-scroll'); if (sc) sc.scrollTop = 0; }
    });
    sync();
  })();

  // ---- lecteur plein écran façon Spotify : barre du haut, cœur, menu « … », vue artiste sous le lecteur
  (function () {
    const DOTS = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    let wasOpen = false;
    const tick = () => {
      const fs = document.getElementById('fs'); if (!fs) return;
      if (!fs.dataset.m) {
        fs.dataset.m = '1';
        const top = document.createElement('div'); top.className = 'm-fs-top'; top.textContent = 'En cours de lecture'; fs.appendChild(top);
        const more = document.createElement('button'); more.className = 'm-fs-more'; more.setAttribute('data-keepmenu', '1'); more.innerHTML = DOTS; more.setAttribute('aria-label', 'Plus'); fs.appendChild(more);
        const like = document.createElement('button'); like.className = 'm-fs-like'; like.setAttribute('aria-label', "J'aime");
        const meta = fs.querySelector('.fs-meta'); if (meta) meta.appendChild(like);
        like.addEventListener('click', () => { const s = document.getElementById('np-like'); if (s) s.click(); });
        more.addEventListener('click', () => {
          const t = (typeof S !== 'undefined') && S.queue && S.queue[S.qi]; if (!t) return;
          const r = more.getBoundingClientRect();
          const items = [
            { label: isLiked(t) ? 'Retirer des titres aimés' : 'Ajouter aux titres aimés', fn: () => { const s = document.getElementById('np-like'); if (s) s.click(); } },
            { label: 'Ajouter à la file d’attente', fn: () => queueAdd(t) },
            ...S.playlists.map((p) => ({ label: 'Ajouter à « ' + p.name + ' »', fn: () => addToPlaylist(p, t) })),
            { label: 'Nouvelle playlist…', fn: () => askText('Nouvelle playlist', 'Nom', (n) => { const p = { id: uid(), name: n, tracks: [] }; S.playlists.push(p); addToPlaylist(p, t); }) },
            { label: 'Accéder à la file d’attente', fn: () => { const b = document.getElementById('btn-queue'); if (b) b.click(); } },
            { label: 'Voir l’artiste', fn: () => { try { window.sonoraFS.close(); } catch (e) { /* ignoré */ } if (window.sonoraOpenArtist) window.sonoraOpenArtist(t.artist); } }
          ];
          window.__mh = { title: t.title, sub: (t.artist || '') + (t.album ? ' • ' + t.album : ''), img: t.image || '' };
          showMenu(r.right - 240, r.bottom + 6, items);
        });
        const pnl = document.getElementById('np-panel'), main = fs.querySelector('.fs-main');
        if (pnl && main) main.appendChild(pnl);
        fs.addEventListener('click', (e) => {
          if (e.target.closest('.fs-close') && !fs.classList.contains('cover')) { e.stopImmediatePropagation(); e.preventDefault(); delete fs.dataset.ly; const b = fs.querySelector('.fs-ly-btn'); if (b) b.click(); return; }
          if (fs._prog) return;
          if (e.target.closest('.npp-lyrics')) { fs.dataset.ly = '1'; const b = fs.querySelector('.fs-ly-btn'); if (b && fs.classList.contains('cover')) { fs._prog = true; try { b.click(); } finally { fs._prog = false; } } e.stopPropagation(); }
          else if (e.target.closest('.fs-ly-btn')) { delete fs.dataset.ly; }
        }, true);
      }
      const open = !fs.classList.contains('hidden');
      if (open && !wasOpen) fs.scrollTop = 0;
      if (!open) delete fs.dataset.ly;
      if (open && !fs.classList.contains('cover') && !fs.dataset.ly) { const b = fs.querySelector('.fs-ly-btn'); if (b) b.click(); }
      wasOpen = open;
      const like = fs.querySelector('.m-fs-like'), src = document.getElementById('np-like');
      if (like && src) { const h = src.innerHTML; if (like.innerHTML !== h) like.innerHTML = h; like.classList.toggle('on', src.classList.contains('on')); }
      const pnl = document.getElementById('np-panel'), main = fs.querySelector('.fs-main');
      if (pnl && main && pnl.parentNode !== main) main.appendChild(pnl);
      // titres de l'artiste : défilement horizontal
      if (pnl) pnl.querySelectorAll('.npp-row').forEach((r) => {
        if (r.parentNode.classList.contains('m-hrow')) return;
        const w = document.createElement('div'); w.className = 'm-hrow'; r.parentNode.insertBefore(w, r);
        let n = r; while (n && n.classList && n.classList.contains('npp-row')) { const nx = n.nextElementSibling; w.appendChild(n); n = nx; }
      });
      // le titre de la barre : « Playlist » / « Album » si on le connaît, sinon « En cours de lecture »
      const top = fs.querySelector('.m-fs-top'); if (top) { const b = document.querySelector('#np-panel .npp-album'); const n = b && b.textContent && b.textContent.trim(); const v = n || 'En cours de lecture'; if (top.textContent !== v) top.textContent = v; }
    };
    setInterval(tick, 500);
  })();

  // ---- menus : feuille du bas façon Spotify (icônes, gros boutons, playlists regroupées)
  (function () {
    const orig = window.showMenu; if (typeof orig !== 'function') return;
    { const mm = document.getElementById('menu'); if (mm && mm.parentNode !== document.body) document.body.appendChild(mm); }
    const P = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    const IC = {
      heart: P('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
      plus: P('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
      queue: P('<path d="M4 7h10M4 12h10M4 17h16M18 5v6M15 8h6"/>'),
      list: P('<path d="M4 7h16M4 12h16M4 17h16"/>'),
      user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
      x: P('<path d="M6 6l12 12M18 6L6 18"/>'),
      note: P('<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="16" r="2.5"/>'),
      lib: P('<path d="M5 4v16M10 4v16M15 5l4 15"/>')
    };
    const iconFor = (l) => /aimé|like/i.test(l) ? IC.heart : /playlist/i.test(l) ? IC.plus : /Accéder/i.test(l) ? IC.list : /file d/i.test(l) || /ensuite/i.test(l) ? IC.queue : /artiste/i.test(l) ? IC.user : /retirer|supprimer/i.test(l) ? IC.x : /Ma musique/i.test(l) ? IC.lib : IC.note;
    const esc2 = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function present(x, y, items) {
      const head = window.__mh; window.__mh = null;
      orig(x, y, items);
      const m = document.getElementById('menu'); if (!m) return;
      m.classList.add('m-sheet');
      m.querySelectorAll('[data-mi]').forEach((b, i) => { const l = items[i] ? items[i].label : b.textContent; b.innerHTML = iconFor(l) + '<span>' + esc2(l) + '</span>'; });
      let h = '<div class="m-sh-handle"></div>';
      if (head) h += '<div class="m-sh-head">' + (head.img ? '<i style="background-image:url(\'' + esc2(head.img) + '\')"></i>' : '<i></i>') + '<div><b>' + esc2(head.title) + '</b><small>' + esc2(head.sub) + '</small></div></div>';
      m.insertAdjacentHTML('afterbegin', h);
    }
    // feuille « Sauvegarder dans » : on coche toutes les playlists voulues puis Terminé
    function saveSheet(head, pl) {
      const old = document.getElementById('m-save'); if (old) old.remove();
      const adds = pl.filter((i) => /^Ajouter à « /.test(i.label)), newOne = pl.find((i) => /^Nouvelle playlist/.test(i.label));
      const rows = adds.map((it) => { const nm = it.label.replace(/^Ajouter à « (.*) »$/, '$1'); const p = (S.playlists || []).find((q) => q.name === nm); const tr = (p && p.tracks) || []; const hd = head || {}, ar = String(hd.sub || '').split(' • ')[0].toLowerCase(); const has = !!hd.title && tr.some((x) => String(x.title).toLowerCase() === String(hd.title).toLowerCase() && (!ar || String(x.artist || '').toLowerCase() === ar)); return { it, nm, n: tr.length, has, imgs: (p && typeof p.cover === 'string' && (/^https?:\/\//.test(p.cover) || (/^data:image\//.test(p.cover) && p.cover.length > 200))) ? [p.cover] : [...new Set(tr.map((t) => t.image).filter(Boolean))].slice(0, 4) }; });
      const sel = new Set();
      const el = document.createElement('div'); el.id = 'm-save';
      el.innerHTML = '<div class="ms-bg"></div><div class="ms-card"><div class="m-sh-handle"></div>' +
        '<div class="ms-top"><button data-k="cancel">Annuler</button><button data-k="done">Terminé</button></div>' +
        '<div class="ms-ttl"><h2>Sauvegarder dans</h2><button data-k="new">Nouvelle playlist</button></div>' +
        '<div class="ms-find"><label><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg><input placeholder="Trouver une playlist"></label></div>' +
        '<div class="ms-list">' + rows.map((r, i) => '<div class="ms-row' + (r.has ? ' has on' : '') + '" data-i="' + i + '"><i' + (r.imgs.length >= 4 ? ' class="mos">' + r.imgs.map((u) => '<s style="background-image:url(\'' + esc2(u) + '\')"></s>').join('') : (r.imgs.length ? ' style="background-image:url(\'' + esc2(r.imgs[0]) + '\')">' : '>')) + '</i><div><b>' + esc2(r.nm) + '</b><small>' + (r.has ? 'Déjà dans cette playlist' : r.n + ' titre' + (r.n > 1 ? 's' : '')) + '</small></div><span class="ms-add"></span></div>').join('') + '</div>' +
        '<button class="ms-ok" data-k="done">Terminé</button></div>';
      document.body.appendChild(el);
      const close = () => el.remove();
      const apply = () => { sel.forEach((i) => { try { rows[i].it.fn(); } catch (e) { /* ignoré */ } }); close(); };
      el.addEventListener('click', (e) => {
        const k = e.target.closest('[data-k]'), r = e.target.closest('.ms-row');
        if (e.target.classList.contains('ms-bg') || (k && k.dataset.k === 'cancel')) return close();
        if (k && k.dataset.k === 'done') return apply();
        if (k && k.dataset.k === 'new') { close(); if (newOne) newOne.fn(); return; }
        if (r && !r.classList.contains('has')) { const i = +r.dataset.i; if (sel.has(i)) sel.delete(i); else sel.add(i); r.classList.toggle('on', sel.has(i)); }
      });
      el.querySelector('input').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); el.querySelectorAll('.ms-row').forEach((r) => { r.style.display = rows[+r.dataset.i].nm.toLowerCase().includes(q) ? '' : 'none'; }); });
    }
    window.showMenu = function (x, y, items) {
      const pl = items.filter((i) => /^Ajouter à « /.test(i.label) || /^Nouvelle playlist/.test(i.label));
      let its = items;
      if (pl.length) {
        const first = items.findIndex((i) => pl.includes(i)), rest = items.filter((i) => !pl.includes(i));
        const head = window.__mh;
        const entry = { label: 'Ajouter à la playlist', fn: () => setTimeout(() => { window.__mh = head; saveSheet(head, pl); }, 0) };
        its = [...rest.slice(0, first), entry, ...rest.slice(first)];
      }
      present(x, y, its);
    };
    // quel titre a été touché ? (pour l'en-tête de la feuille)
    document.addEventListener('click', (e) => {
      window.__mh = null;
      const b = e.target.closest && e.target.closest('[data-act="more"]'); if (!b) return;
      try { const t = cur.list[+b.dataset.i]; if (t) window.__mh = { title: t.title, sub: (t.artist || '') + (t.album ? ' • ' + t.album : ''), img: t.image || '' }; } catch (er) { /* ignoré */ }
    }, true);
  })();

  // ---- pages album / playlist : couleur de la pochette en haut, barre d'actions
  (function () {
    const cache = new Map();
    function colorOf(url) {
      if (cache.has(url)) return Promise.resolve(cache.get(url));
      return new Promise((res) => {
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => {
          try {
            const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 16, 16);
            const d = x.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, w = 0;
            for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), k = 0.3 + (mx - mn) / 255; r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k; }
            const f = 0.62, col = 'rgb(' + Math.round(r / w * f) + ',' + Math.round(g / w * f) + ',' + Math.round(b / w * f) + ')';
            cache.set(url, col); res(col);
          } catch (e) { res(null); }
        };
        im.onerror = () => res(null); im.src = url;
      });
    }
    let last = null;
    const urlOf = (el) => { const m = /url\(["']?(.*?)["']?\)/.exec((el.style && el.style.backgroundImage) || getComputedStyle(el).backgroundImage || ''); return m ? m[1] : ''; };
    const SVG = {
      dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
      shuf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h3c5 0 5 10 10 10h5M3 17h3c1.5 0 2.600-.700 3.600-1.800M14 8c.8-.6 1.700-1 3-1h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
      play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
    };
    setInterval(() => {
      const root = document.documentElement, v = root.dataset.v;
      if (v === 'playlist' || v === 'mix' || v === 'lvpage') {
        const el = document.querySelector('#main .lv-cover.big, #main .plp-cover, #main .ph-cover');
        let url = el ? urlOf(el) : '';
        if (el && !url) { const i = el.querySelector('i'); if (i) url = urlOf(i); }
        if (url !== last) { last = url; if (!url) root.style.setProperty('--pg', '#2c3550'); else colorOf(url).then((c) => { if (c && last === url) root.style.setProperty('--pg', c); }); }
      } else last = null;
      // barre d'actions sur les pages album
      const pg = document.getElementById('lv-page');
      if (pg) {
        const head = pg.querySelector('.lv-head'), cv = pg.querySelector('.lv-cover.big');
        if (head && cv && !cv.classList.contains('round') && !pg.querySelector('.m-actbar')) {
          head.insertAdjacentHTML('afterend', '<div class="m-actbar"><button class="m-ab" data-m="more" data-keepmenu="1" aria-label="Plus">' + SVG.dots + '</button><span class="m-grow"></span><button class="m-ab" data-m="shuf" aria-label="Aléatoire">' + SVG.shuf + '</button><button class="m-ab play" data-m="play" aria-label="Lire">' + SVG.play + '</button></div>');
        }
      }
    }, 300);
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('.m-ab'); if (!b) return;
      const rows = [...document.querySelectorAll('#lv-page .lv-row[data-lv="track"]')];
      if (b.dataset.m === 'play' && rows[0]) rows[0].click();
      else if (b.dataset.m === 'shuf' && rows.length) { if (typeof S !== 'undefined' && !S.shuffle) { const sb = document.getElementById('btn-shuffle'); if (sb) sb.click(); } rows[Math.floor(Math.random() * rows.length)].click(); }
      else if (b.dataset.m === 'more') {
        const r = b.getBoundingClientRect(), items = [];
        const a = document.querySelector('#lv-page [data-lv="artist"]');
        if (a) items.push({ label: 'Voir l’artiste', fn: () => a.click() });
        const h = document.querySelector('#lv-page .lv-head h1'), im = document.querySelector('#lv-page .lv-cover.big');
        window.__mh = { title: h ? h.textContent : '', sub: 'Album', img: im ? urlOf(im) : '' };
        if (items.length) showMenu(r.left, r.bottom + 6, items);
      }
    });
  })();
})();

// ---- île flottante (Android) : pilule par-dessus les autres applis quand Sonora est réduite (réglée par « Activer l'overlay »)
(function () {
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Island; if (!P) return;
  const isOn = () => { try { return !!S.settings.ovlOn; } catch (e) { return false; } };
  const send = () => {
    try {
      const t = S.queue && S.queue[S.qi];
      if (!t) { P.set({ enabled: false, playing: false }).catch(() => {}); return; }
      const yt = t.source === 'youtube';
      const pl = yt ? !!(typeof ytPlaying !== 'undefined' && ytPlaying) : !audio.paused;
      const pos = typeof curTime === 'function' ? curTime() : (audio.currentTime || 0);
      const ac = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      P.set({ enabled: isOn(), title: t.title || '', artist: t.artist || '', image: t.image || '', playing: pl, pos: pos || 0, accent: /^#[0-9a-f]{6}$/i.test(ac) ? ac : '' }).catch(() => {});
    } catch (e) { /* ignoré */ }
  };
  setInterval(send, 3000);
  ['play', 'pause', 'seeked', 'loadedmetadata'].forEach((ev) => { try { audio.addEventListener(ev, () => setTimeout(send, 150)); } catch (e) { /* ignoré */ } });
  try { P.addListener('cmd', (e) => { if (e && e.a === 'toggle' && typeof togglePlay === 'function') togglePlay(); }); } catch (e) { /* ignoré */ }
  const sm = document.getElementById('settings-modal'); if (!sm) return;
  // page « Overlay » : on ne garde que l'interrupteur (position, raccourci… n'existent que sur ordinateur)
  const tidy = () => {
    sm.querySelectorAll('.srow').forEach((r) => { if (r.querySelector('[data-k=ovlPos],[data-k=ovlMin],[data-k=ovlTop],[data-a=ovl-key]')) r.style.display = 'none'; });
    const d = sm.querySelector('.srow [data-k=ovlOn]'); const dd = d && d.closest('.srow') && d.closest('.srow').querySelector('.sr-d');
    if (dd && !dd.dataset.m) { dd.dataset.m = '1'; dd.textContent = 'Affiche une pilule par-dessus les autres applis quand Sonora est réduite.'; }
  };
  const NAMES = { wave: 'Onde', line: 'Ligne', dots: 'Points', thick: 'Épaisse' }, ORDER = ['wave', 'line', 'dots', 'thick'];
  const tlPaint = () => {
    const c = document.querySelector('#m-fsp .m-tl-c'); if (!c) return; const n = document.querySelector('#m-fsp .m-tl-n'); if (n) n.textContent = NAMES[R.dataset.mbar] || 'Onde';
    const w = c.clientWidth, h = c.clientHeight; if (!w) return; const dpr = window.devicePixelRatio || 1; c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const mode = R.dataset.mbar || 'wave', mid = h / 2, p = .38;
    const B = mkBars('apercu', 80);
    if (mode === 'line' || mode === 'thick') { const lw = mode === 'thick' ? 8 : 4; g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w - 4, mid); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w * p, mid); g.stroke(); if (mode === 'line') { g.fillStyle = '#fff'; g.beginPath(); g.arc(w * p, mid, 7, 0, 7); g.fill(); } return; }
    const n2 = Math.floor(w / STEP);
    for (let i = 0; i < n2; i++) { const x = i * STEP + STEP / 2; g.fillStyle = i / n2 <= p ? '#fff' : 'rgba(255,255,255,.3)';
      if (mode === 'dots') { const k = Math.round(B[i % 80] * 4); for (let j = -k; j <= k; j++) { g.beginPath(); g.arc(x, mid + j * 4.6, 1.7, 0, 7); g.fill(); } }
      else { const bh = Math.max(5, B[i % 80] * h); g.beginPath(); if (g.roundRect) g.roundRect(x - 1.3, mid - bh / 2, 2.6, bh, 1.3); else g.rect(x - 1.3, mid - bh / 2, 2.6, bh); g.fill(); } }
  };
  new MutationObserver(() => { const had = !!document.getElementById('m-fsp'); tidy(); if (!had && document.getElementById('m-fsp')) requestAnimationFrame(tlPaint); }).observe(sm, { childList: true, subtree: true }); tidy(); requestAnimationFrame(tlPaint);
  sm.addEventListener('click', (e) => {
    if (!e.target.closest('[data-mtl]')) return;
    const i = ORDER.indexOf(R.dataset.mbar || 'wave'); set('m.bar', ORDER[(i + 1) % ORDER.length]); apply(); tlPaint();
  });
  sm.addEventListener('click', (e) => {
    if (!e.target.closest('[data-k=ovlOn]')) return;
    setTimeout(async () => {
      if (isOn()) {
        let ok = false; try { ok = (await P.can()).granted; } catch (x) { /* ignoré */ }
        if (!ok) { toast('Active « Afficher par-dessus les autres applis » pour Sonora, puis reviens'); try { P.ask(); } catch (x) { /* ignoré */ } }
      }
      send();
    }, 80);
  });
})();

// ---- musique en arrière-plan : si Android met le son en pause tout seul (appli réduite), on le relance, sauf si c'est toi qui as mis pause
(function () {
  let want = false, lastU = 0, bg = false, tries = 0, wasP = false;
  const touch = () => { lastU = Date.now(); };
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => document.addEventListener(ev, touch, true));
  try { if (navigator.mediaSession) { const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => o(a, f && ((...x) => { touch(); return f(...x); })); } } catch (e) { /* ignoré */ }
  try { const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (A && A.addListener) A.addListener('appStateChange', (st) => { bg = !st.isActive; if (!bg) tries = 0; }); } catch (e) { /* ignoré */ }
  try { const I = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Island; if (I && I.addListener) I.addListener('cmd', touch); } catch (e) { /* ignoré */ }
  const yt = () => { try { const t = S.queue[S.qi]; return !!(t && t.source === 'youtube'); } catch (e) { return false; } };
  const playingNow = () => { try { return yt() ? !!ytPlaying : !audio.paused; } catch (e) { return false; } };
  const resume = () => {
    if (!want || !(bg || document.hidden) || tries >= 12 || Date.now() - lastU < 3000) return;
    if (!yt() && (audio.ended || !audio.src)) return;
    tries++;
    if (yt()) { if (typeof ytReady !== 'undefined' && ytReady && ytPlayer) ytPlayer.playVideo(); }
    else { const r = audio.play(); if (r && r.catch) r.catch(() => {}); }
  };
  window.sonoraYtPaused = () => { try { resume(); } catch (e) { /* ignoré */ } };         // relance immédiate (YouTube)
  try { audio.addEventListener('pause', () => { try { resume(); } catch (e) { /* ignoré */ } }); } catch (e) { /* ignoré */ }   // relance immédiate (mp3 / extraits)
  setInterval(() => {
    try {
      const pl = playingNow();
      if (pl) { want = true; tries = 0; return; }
      if (Date.now() - lastU < 3000) { want = false; return; }          // pause voulue par toi
      resume();
    } catch (e) { /* ignoré */ }
  }, 700);
})();

// ---- paramètres adaptés au téléphone : on retire ce qui n'existe que sur ordinateur, et on ajoute le réglage des effets de verre
(function () {
  const sm = document.getElementById('settings-modal'); if (!sm) return;
  const HIDE = ['Double-clic sur un titre', 'Pause au changement de périphérique', 'Sauvegarde', 'Taille maximale du cache'];
  const root = document.documentElement;
  const mode = () => { try { return localStorage.getItem('m.lite'); } catch (e) { return null; } };
  const tidy = () => {
    sm.querySelectorAll('[data-p=raccourcis],[data-p=discord],[data-p=doc]').forEach((b) => { b.style.display = 'none'; });
    sm.querySelectorAll('.srow').forEach((r) => { const t = r.querySelector('.sr-t'); if (t && HIDE.indexOf(t.textContent.trim()) >= 0) r.style.display = 'none'; });
    sm.querySelectorAll('.stg-h').forEach((h) => { if (h.textContent.trim() === 'Cache') { h.style.display = 'none'; if (h.nextElementSibling) h.nextElementSibling.style.display = 'none'; } });
    const fr = sm.querySelector('.stor-free'); if (fr) fr.style.display = 'none';
    sm.querySelectorAll('.sr-d').forEach((d) => { if (/depuis ce PC/.test(d.textContent)) d.textContent = d.textContent.replace('depuis ce PC', 'depuis ce téléphone'); });
    // Apparence : effets de verre
    const on = sm.querySelector('.sn-i.on[data-p=apparence]'), sc = document.getElementById('set-scroll');
    if (on && sc && !document.getElementById('m-fx')) {
      const m = mode(), cur = m === '0' ? 'on' : m === '1' ? 'off' : 'auto';
      const d = document.createElement('div'); d.className = 'srow'; d.id = 'm-fx';
      d.innerHTML = '<div class="sr-tx"><div class="sr-t">Effets de verre (flou)</div><div class="sr-d">Donne le style « glace » mais consomme plus de batterie. « Auto » s’adapte à ton téléphone.</div></div><div class="sr-c"><div class="seg">' +
        [['auto', 'Auto'], ['on', 'Oui'], ['off', 'Non']].map(([v, l]) => '<button data-fx="' + v + '" class="' + (cur === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>';
      sc.insertBefore(d, sc.firstChild);
    }
  };
  const NAMES = { wave: 'Onde', line: 'Ligne', dots: 'Points', thick: 'Épaisse' }, ORDER = ['wave', 'line', 'dots', 'thick'];
  const tlPaint = () => {
    const c = document.querySelector('#m-fsp .m-tl-c'); if (!c) return; const n = document.querySelector('#m-fsp .m-tl-n'); if (n) n.textContent = NAMES[R.dataset.mbar] || 'Onde';
    const w = c.clientWidth, h = c.clientHeight; if (!w) return; const dpr = window.devicePixelRatio || 1; c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const mode = R.dataset.mbar || 'wave', mid = h / 2, p = .38;
    const B = mkBars('apercu', 80);
    if (mode === 'line' || mode === 'thick') { const lw = mode === 'thick' ? 8 : 4; g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w - 4, mid); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w * p, mid); g.stroke(); if (mode === 'line') { g.fillStyle = '#fff'; g.beginPath(); g.arc(w * p, mid, 7, 0, 7); g.fill(); } return; }
    const n2 = Math.floor(w / STEP);
    for (let i = 0; i < n2; i++) { const x = i * STEP + STEP / 2; g.fillStyle = i / n2 <= p ? '#fff' : 'rgba(255,255,255,.3)';
      if (mode === 'dots') { const k = Math.round(B[i % 80] * 4); for (let j = -k; j <= k; j++) { g.beginPath(); g.arc(x, mid + j * 4.6, 1.7, 0, 7); g.fill(); } }
      else { const bh = Math.max(5, B[i % 80] * h); g.beginPath(); if (g.roundRect) g.roundRect(x - 1.3, mid - bh / 2, 2.6, bh, 1.3); else g.rect(x - 1.3, mid - bh / 2, 2.6, bh); g.fill(); } }
  };
  new MutationObserver(() => { const had = !!document.getElementById('m-fsp'); tidy(); if (!had && document.getElementById('m-fsp')) requestAnimationFrame(tlPaint); }).observe(sm, { childList: true, subtree: true }); tidy(); requestAnimationFrame(tlPaint);
  sm.addEventListener('click', (e) => {
    if (!e.target.closest('[data-mtl]')) return;
    const i = ORDER.indexOf(R.dataset.mbar || 'wave'); set('m.bar', ORDER[(i + 1) % ORDER.length]); apply(); tlPaint();
  });
  sm.addEventListener('click', (e) => {
    const b = e.target.closest('#m-fx [data-fx]'); if (!b) return;
    const v = b.dataset.fx;
    try { if (v === 'auto') localStorage.removeItem('m.lite'); else localStorage.setItem('m.lite', v === 'on' ? '0' : '1'); } catch (x) { /* ignoré */ }
    root.classList.toggle('lite', v === 'off');
    b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (v === 'auto') toast('Réglage automatique au prochain lancement');
  });
})();

// ---- sortie audio : enceinte Bluetooth / casque (bouton dans le lecteur + ligne dans Paramètres → Lecture)
(function () {
  const I = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Island; if (!I || !I.outputs) return;
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="2.5" width="13" height="19" rx="3"/><circle cx="12" cy="14.2" r="3.6"/><circle cx="12" cy="7" r="1.2" fill="currentColor" stroke="none"/></svg>';
  let cur = { name: 'Ce téléphone', kind: 'phone' };
  const paint = () => {
    document.querySelectorAll('.m-fs-dev').forEach((b) => { const sp = b.querySelector('span'); const rr = (window.sonoraConnect && window.sonoraConnect.remote()), nm = rr ? rr.name : cur.name; if (sp && sp.textContent !== nm) sp.textContent = nm; b.classList.toggle('ext', cur.kind !== 'phone' || !!rr); });
    const t = document.querySelector('#m-out-row .sr-d'); if (t) t.textContent = 'Actuellement : ' + cur.name;
  };
  const refresh = async () => { try { const r = await I.outputs(); if (r && r.name) cur = { name: r.name, kind: r.kind || 'phone' }; } catch (e) { /* ignoré */ } paint(); };
  // ---- feuille « Connecter » façon Spotify : Ce téléphone, enceintes associées, appareils autour de toi
  const E2 = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BTI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10-5 4V3l5 4L7 17"/></svg>';
  const PHI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>';
  const TVI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></svg>';
  let CS = null;
  const closeConn = () => { try { I.btStop(); } catch (e) { /* ignoré */ } if (CS) { CS.el.remove(); CS = null; } };
  const connectSheet = async () => {
    if (CS) return closeConn();
    const el = document.createElement('div'); el.id = 'm-conn';
    el.innerHTML = '<div class="mc-bg"></div><div class="mc-card"><div class="m-sh-handle"></div><div class="mc-top"></div><div class="mc-sec first">Sélectionner un appareil</div><div class="mc-list"></div><div class="mc-hint"></div><div class="mc-pan"></div>' +
      '<div class="mc-bar"><button data-k="jam"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><circle cx="17.5" cy="9.5" r="2.4"/><path d="M16 14.2A5 5 0 0121 19"/></svg><span></span></button><button data-k="btp">' + BTI + '<span>Bluetooth et Cast</span></button></div></div>';
    document.body.appendChild(el);
    CS = { el, paired: [], found: [], scanning: false, on: true, granted: true, msg: '', panel: '', code: '' };
    const draw = () => {
      if (!CS) return;
      const C = window.sonoraConnect, J = C && C.jam.state(), rm = C && C.remote();
      const row = (k, a, ico, name, sub, on) => '<div class="mc-row' + (on ? ' on' : '') + '" data-k="' + k + '" data-a="' + E2(a || '') + '"><i>' + ico + '</i><div><b>' + E2(name) + '</b><small>' + E2(sub) + '</small></div>' + (on ? '<s></s>' : '') + '</div>';
      CS.el.querySelector('.mc-top').innerHTML = '<div class="mc-me" data-k="self"><i>' + PHI + '</i><div><b>' + (rm ? E2(rm.name) : 'Ce téléphone') + '</b><small>' + (rm ? 'Écoute sur cet appareil' : E2(cur.kind === 'phone' ? 'Lecture sur le téléphone' : 'Sortie : ' + cur.name)) + '</small></div></div>' +
        (J ? '<div class="mc-jamc"><b>Jam en cours · ' + E2(J.code) + '</b><small>' + E2(J.members.join(', ') || 'Toi') + '</small></div>' : '');
      let h = '';
      if (C && C.loggedIn()) C.list().filter((d) => !d.self).forEach((d) => { h += row('cn', d.id, d.kind === 'phone' ? PHI : TVI, d.name, d.active ? 'Tu écoutes sur cet appareil' + (d.sub ? ' · ' + d.sub : '') : (d.sub || 'Sonora Connect'), d.active); });
      const seen = {};                                   // seulement ce qui est connecté ou détecté à l'instant (pas tous les appareils déjà associés)
      CS.paired.filter((d) => d.connected).forEach((d) => { seen[d.address] = 1; h += row('pair', d.address, BTI, d.name, 'Connecté', true); });
      CS.found.forEach((d) => { if (seen[d.address]) return; seen[d.address] = 1; h += d.bonded ? row('pair', d.address, BTI, d.name, 'À proximité · appuie pour connecter', false) : row('found', d.address, BTI, d.name, 'À proximité · appuie pour associer', false); });
      if (!h) h = '<div class="mc-empty">Aucun autre appareil pour l’instant.</div>';
      CS.el.querySelector('.mc-list').innerHTML = h;
      CS.el.querySelector('.mc-hint').textContent = CS.msg || (!(C && C.loggedIn()) ? 'Connecte-toi à ton compte Sonora pour relier tes autres appareils.' : !CS.on ? 'Le Bluetooth est éteint.' : !CS.granted ? 'Autorise « Appareils à proximité » pour voir tes enceintes.' : CS.scanning ? 'Recherche autour de toi…' : '');
      CS.el.querySelector('[data-k=jam] span').textContent = J ? 'Jam en cours' : 'Lancer un Jam';
      CS.el.querySelector('[data-k=jam]').classList.toggle('act', !!J);
      let p = '';
      if (CS.panel === 'jam') {
        p = J ? '<div class="mc-p"><div class="mc-code">' + E2(J.code) + '</div><small>' + (J.host ? 'Donne ce code à tes amis : ils écoutent la même chose que toi.' : 'Tu suis la musique de l’hôte. Tes boutons le commandent.') + '</small><div class="mc-two"><button data-k="sharejam">Partager le code</button><button data-k="leavejam" class="red">Quitter</button></div></div>'
          : '<div class="mc-p"><small>Écoute la même musique que tes amis, au même moment.</small><button class="mc-big" data-k="newjam">Lancer un nouveau Jam</button><div class="mc-or">ou rejoindre un Jam</div><div class="mc-two"><input class="mc-in" maxlength="8" placeholder="Code du Jam" value="' + E2(CS.code) + '" autocapitalize="characters" autocomplete="off"><button data-k="joinjam">Rejoindre</button></div></div>';
      } else if (CS.panel === 'bt') {
        p = '<div class="mc-p"><div class="mc-two"><button data-k="scan">' + (CS.scanning ? 'Recherche…' : 'Chercher en Bluetooth') + '</button><button data-k="cast">TV / Cast</button></div><small>Cast diffuse l’écran du téléphone avec le son vers une TV ou une enceinte Wi-Fi.</small></div>';
      }
      CS.el.querySelector('.mc-pan').innerHTML = p;
    };
    CS.draw = draw;
    const load = async () => {
      try { const r = await I.btDevices(); if (!CS) return; CS.paired = r.list || []; CS.on = r.on !== false; CS.granted = r.granted !== false; } catch (e) { /* ignoré */ }
      await refresh(); draw();
    };
    const doScan = async () => {
      if (!CS || CS.scanning) return;
      let g = false; try { g = (await I.btPerm()).granted; } catch (x) { /* ignoré */ }
      if (!CS) return;
      if (!g) { CS.granted = false; CS.msg = 'Autorise « Appareils à proximité », puis appuie de nouveau.'; draw(); return; }
      CS.msg = ''; CS.scanning = true; CS.found = []; draw();
      try { await I.btScan(); } catch (x) { /* ignoré */ }
      if (CS) { CS.scanning = false; if (!CS.found.length) CS.msg = 'Aucun appareil trouvé autour de toi. Allume ton enceinte ou mets-la en mode association.'; draw(); }
    };
    el.addEventListener('input', (e) => { if (e.target.classList.contains('mc-in')) CS.code = e.target.value; });
    el.addEventListener('click', async (e) => {
      if (e.target.classList.contains('mc-bg')) return closeConn();
      const bt = e.target.closest('button[data-k]'), rw = e.target.closest('[data-k]');
      const C = window.sonoraConnect;
      const kk = bt ? bt.dataset.k : rw ? rw.dataset.k : '';
      if (kk === 'jam') { CS.panel = CS.panel === 'jam' ? '' : 'jam'; draw(); return; }
      if (kk === 'btp') { CS.panel = CS.panel === 'bt' ? '' : 'bt'; draw(); return; }
      if (kk === 'newjam') { if (C && C.jam.start()) { CS.msg = ''; } draw(); return; }
      if (kk === 'joinjam') { if (C && C.jam.join(CS.code)) CS.code = ''; draw(); return; }
      if (kk === 'sharejam') { C.jam.share(); return; }
      if (kk === 'leavejam') { C.jam.leave(); CS.panel = ''; draw(); return; }
      if (kk === 'cast') { I.openCast().catch(() => {}); return; }
      if (kk === 'scan') { doScan(); return; }
      if (!rw) return;
      const k = rw.dataset.k, a = rw.dataset.a;
      if (k === 'self') { if (C && C.remote()) C.select(C.me); else I.pickOutput().catch(() => {}); setTimeout(() => CS && CS.draw(), 300); return; }
      if (k === 'cn') { C.select(a); setTimeout(() => CS && CS.draw(), 300); return; }
      if (k === 'found') {
        CS.msg = 'Accepte l’association sur l’écran du téléphone…'; draw();
        try { await I.btPair({ address: a }); } catch (x) { /* ignoré */ }
        setTimeout(load, 6000); return;
      }
      if (k === 'pair') {
        const d = CS.paired.find((x) => x.address === a); if (!d) return;
        if (d.connected) { I.pickOutput().catch(() => {}); return; }
        CS.msg = 'Connexion à ' + d.name + '…'; draw();
        try { await I.btConnect({ address: a }); } catch (x) { /* ignoré */ }
        setTimeout(async () => {
          await load(); if (!CS) return;
          const ok = CS.paired.some((x) => x.address === a && x.connected);
          if (ok) { CS.msg = 'Connecté à ' + d.name; draw(); }
          else { CS.msg = 'Android demande de choisir l’appareil dans sa liste.'; draw(); I.pickOutput().catch(() => {}); }
        }, 3200);
      }
    });
    draw(); await load();
    if (CS && CS.granted && CS.on) doScan();
    if (CS && !CS.granted) { try { await I.btPerm(); } catch (e) { /* ignoré */ } for (let n = 0; n < 12 && CS && !CS.granted; n++) { await new Promise((r) => setTimeout(r, 1500)); await load(); } if (CS && CS.granted && CS.on) doScan(); }
  };
  try { I.addListener('btfound', (o) => { if (CS && o && o.address && !CS.found.some((x) => x.address === o.address)) { CS.found.push(o); CS.draw(); } }); } catch (e) { /* ignoré */ }
  const sheet = () => { connectSheet(); };
  document.addEventListener('sonora-connect', () => {
    const on = !!(window.sonoraConnect && window.sonoraConnect.remote());
    document.querySelectorAll('.m-fs-dev, #m-mini-dev').forEach((b) => b.classList.toggle('ext', on || (cur && cur.kind !== 'phone')));
    if (CS) CS.draw();
  });
  // mini-lecteur du bas : le cœur est remplacé par l'enceinte (le cœur reste dans le lecteur plein écran)
  const mini = () => {
    const h = document.getElementById('np-like'); if (!h || document.getElementById('m-mini-dev')) return;
    h.insertAdjacentHTML('afterend', '<button id="m-mini-dev" class="icon-btn" aria-label="Appareils audio">' + ICO + '</button>');
  };
  setInterval(() => { mini(); const b = document.getElementById('m-mini-dev'); if (b) b.classList.toggle('ext', cur.kind !== 'phone' || !!(window.sonoraConnect && window.sonoraConnect.remote())); }, 700); mini();
  // bouton sous les commandes du lecteur plein écran (comme Spotify)
  setInterval(() => {
    const fs = document.getElementById('fs'); if (!fs || fs.classList.contains('hidden')) return;
    if (!fs.querySelector('.m-fs-dev')) { const c = fs.querySelector('.fs-ctrl'); if (c) c.insertAdjacentHTML('afterend', '<button class="m-fs-dev" aria-label="Appareil audio">' + ICO + '<span>' + cur.name + '</span></button>'); }
  }, 700);
  setInterval(() => { const fs = document.getElementById('fs'); if (fs && !fs.classList.contains('hidden')) refresh(); }, 6000);
  document.addEventListener('click', (e) => { const b = e.target.closest('.m-fs-dev, #m-mini-dev, #m-out-row .btn'); if (!b) return; e.stopPropagation(); sheet(); });
  // ligne dans les paramètres → Lecture
  const sm = document.getElementById('settings-modal'); if (!sm) return;
  const put = () => {
    const on = sm.querySelector('.sn-i.on[data-p=lecture]'), sc = document.getElementById('set-scroll');
    if (!on || !sc || document.getElementById('m-out-row')) return;
    const d = document.createElement('div'); d.className = 'srow'; d.id = 'm-out-row';
    d.innerHTML = '<div class="sr-tx"><div class="sr-t">Sortie audio</div><div class="sr-d">Actuellement : ' + cur.name + '</div></div><div class="sr-c"><button class="btn ghost small">Choisir</button></div>';
    sc.insertBefore(d, sc.firstChild); refresh();
  };
  new MutationObserver(put).observe(sm, { childList: true, subtree: true }); put();
  refresh();
})();

/* ---- Android Auto : onglets façon Spotify (Accueil, Récents, Parcourir, Bibliothèque), paroles, boutons de la voiture ---- */
(() => {
  const I = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Island;
  if (!I || !I.auto) return;
  const GEN = [[132, 'Pop', '#ff5fa2'], [116, 'Rap & Hip-Hop', '#f5a524'], [152, 'Rock', '#e5484d'], [113, 'Dance', '#3ec1d3'], [165, 'R&B', '#8e6bff'], [106, 'Électro', '#2dd4a7'], [197, 'Latino', '#ff7a45'], [129, 'Jazz', '#d4a24c'], [144, 'Reggae', '#3fb950'], [85, 'Indé', '#6b8cff']];
  const LISTS = {};                                        // dossier -> titres (pour savoir quoi lancer quand la voiture appuie)
  const imgOf = (tr) => { const t = (tr || []).find((x) => x && /^https?:/.test(x.image || '')); return t ? t.image : ''; };
  const F = (id, title, sub, image, color, cs) => ({ id, title, sub: sub || '', image: image || '', color: color || '', k: 'f', cs: cs || 'list' });
  const tracks = (fid, tr) => { LISTS[fid] = (tr || []).slice(0, 100); return LISTS[fid].map((t, i) => ({ id: 't:' + fid + ':' + i, title: t.title || '', sub: t.artist || '', image: /^https?:/.test(t.image || '') ? t.image : '', k: 't' })); };
  const pls = () => (S.playlists || []).map((p) => F('pl:' + p.id, p.name || 'Playlist', (p.tracks || []).length + ' titres', (/^https?:/.test(p.cover || '') ? p.cover : imgOf(p.tracks)), '#8e6bff', 'list'));
  let HD = null;                                           // pochettes Deezer (genres + classements), chargées une fois
  async function homeData() {
    if (HD) return HD;
    const D = dzx(); HD = { gi: {}, news: '', trend: '' };
    if (!D) return HD;
    try {
      const [c, g] = await Promise.all([D.dz('/chart/0'), D.dz('/genre')]);
      (g.data || []).forEach((x) => { HD.gi[x.id] = x.picture_big || x.picture_medium || ''; });
      const al = c.albums && c.albums.data && c.albums.data[0], tr = c.tracks && c.tracks.data && c.tracks.data[0];
      HD.news = al ? al.cover_big || al.cover_medium || '' : '';
      HD.trend = tr && tr.album ? tr.album.cover_big || tr.album.cover_medium || '' : '';
    } catch (e) { HD = null; return { gi: {}, news: '', trend: '' }; }
    return HD;
  }
  const mixes = (H) => GEN.map((g) => F('mix:' + g[0], 'Mix ' + g[1], 'Mix quotidien', (H && H.gi[g[0]]) || '', g[2], 'list'));
  const FN = (H) => F('news', 'Nouveautés', 'Albums du moment', H.news, '#ff5fa2', 'grid');
  const FT = (H) => F('trend', 'Tendances', 'Les plus écoutés', H.trend, '#3ec1d3', 'list');
  const FL = () => F('liked', 'Titres aimés', (S.liked || []).length + ' titres', imgOf(S.liked), '#8e6bff', 'list');
  const dzx = () => window.sonoraDZ;
  async function node(id) {
    if (id.indexOf('tab:') === 0 && id !== 'tab:recent') {
      const H = await homeData();
      if (id === 'tab:home') return [FL(), FN(H), FT(H)].concat(pls(), mixes(H).slice(0, 6));
      if (id === 'tab:browse') return [FN(H), FT(H)].concat(mixes(H));
      return [FL()].concat(pls());
    }
    if (id === 'tab:recent') return tracks('recent', S.recent || []);
    if (id === 'liked') return tracks('liked', S.liked || []);
    if (id.indexOf('pl:') === 0) { const p = (S.playlists || []).find((q) => 'pl:' + q.id === id); return tracks(id, p ? p.tracks : []); }
    const D = dzx(); if (!D) return [];
    if (id.indexOf('q:') === 0) { const q = id.slice(2); if (!q) return []; const d = await D.dz('/search?q=' + encodeURIComponent(q) + '&limit=30'); return tracks(id, (d.data || []).map((r) => D.mk(r))); }
    if (id.indexOf('mix:') === 0) { const d = await D.dz('/chart/' + id.slice(4) + '/tracks?limit=40'); return tracks(id, (d.data || []).map((r) => D.mk(r))); }
    if (id === 'trend') { const d = await D.dz('/chart/0/tracks?limit=40'); return tracks(id, (d.data || []).map((r) => D.mk(r))); }
    if (id === 'news') { const d = await D.dz('/chart/0/albums?limit=20'); return (d.data || []).map((a) => F('alb:' + a.id, a.title, (a.artist && a.artist.name) || '', a.cover_big || a.cover_medium, '', 'list')); }
    if (id.indexOf('alb:') === 0) { const a = await D.dz('/album/' + id.slice(4)); return tracks(id, ((a.tracks && a.tracks.data) || []).map((r) => D.mk(r, a))); }
    return [];
  }
  const load = async (id) => { let items = []; try { items = await node(id); } catch (e) { items = []; } try { I.autoNode({ id, json: JSON.stringify(items) }); } catch (e) { /* ignoré */ } };

  // ---- paroles (ligne en cours affichée à la place du nom de l'artiste, si l'option est activée)
  let lyOn = false; try { lyOn = localStorage.getItem('sonora.autoLy') === '1'; } catch (e) { /* ignoré */ }
  const LY = new Map();
  async function lyrics(t) {
    const key = t.id; if (LY.has(key)) return; LY.set(key, []);
    try {
      const q = 'artist_name=' + encodeURIComponent(t.artist || '') + '&track_name=' + encodeURIComponent(t.title || '') + '&duration=' + Math.round(t.duration || curDur() || 0);
      let r = await fetch('https://lrclib.net/api/get?' + q), j = r.ok ? await r.json() : null;
      if (!j || !j.syncedLyrics) { r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(((t.artist || '') + ' ' + (t.title || '')).trim())); const a = r.ok ? await r.json() : []; j = (a || []).find((x) => x.syncedLyrics) || null; }
      if (j && j.syncedLyrics && window.sonoraFS) LY.set(key, window.sonoraFS.parseLRC(j.syncedLyrics));
    } catch (e) { LY.delete(key); }
  }
  const lineOf = (t) => { const L = LY.get(t.id); if (!L || !L.length) return ''; const p = (curTime() || 0) + 0.3; let l = ''; for (const x of L) { if (x.t <= p) l = x.text; else break; } return l; };
  let tick = 0;
  const pushState = () => {
    try {
      const t = S.queue[S.qi];
      let ar = t ? t.artist || '' : '';
      if (t && lyOn) { lyrics(t); const l = lineOf(t); if (l) ar = '♪ ' + l; }
      I.auto({ title: t ? t.title || '' : '', artist: ar, image: t ? t.image || t.fbimg || '' : '', playing: !!t && !isPaused(), pos: t ? curTime() || 0 : 0, dur: t ? curDur() || 0 : 0, lyr: lyOn });
    } catch (e) { /* ignoré */ }
  };
  setInterval(() => { tick++; if (lyOn || tick % 2 === 0) pushState(); }, 1000);
  setTimeout(pushState, 3000);
  audio.addEventListener('play', pushState); audio.addEventListener('pause', pushState);
  const play = async (id) => {
    const m = /^t:(.+):(\d+)$/.exec(id || ''); if (!m) return;
    if (!LISTS[m[1]]) { try { await node(m[1]); } catch (e) { /* ignoré */ } }
    const tr = LISTS[m[1]]; if (!tr || !tr[+m[2]]) return;
    playFrom(tr.slice(), +m[2], m[1] === 'liked' ? 'Titres aimés' : '');
  };
  const psearch = async (q) => {                           // « Ok Google, mets … sur Sonora »
    const id = q ? 'q:' + q : 'trend';
    try { await node(id); } catch (x) { return; }
    const tr = LISTS[id]; if (tr && tr[0]) playFrom(tr.slice(), 0, '');
  };
  try {
    I.addListener('auto', (e) => {
      const c = e && e.cmd;
      if (c === 'load') load(e.id);
      else if (c === 'play') { if (isPaused()) togglePlay(); }
      else if (c === 'pause') { if (!isPaused()) togglePlay(); }
      else if (c === 'next') next(false);
      else if (c === 'prev') prev();
      else if (c === 'seek') { const s = Math.max(0, (e.pos || 0) / 1000); if (isYT()) { if (ytReady) ytPlayer.seekTo(s, true); } else audio.currentTime = s; }
      else if (c === 'lyrics') { lyOn = !lyOn; try { localStorage.setItem('sonora.autoLy', lyOn ? '1' : '0'); } catch (x) { /* ignoré */ } pushState(); }
      else if (c === 'item') play(e.id);
      else if (c === 'psearch') psearch(e.id);
      if (c !== 'load') setTimeout(pushState, 500);
    });
  } catch (e) { /* ignoré */ }
})();

/* ---- égaliseur : on réapplique le réglage au démarrage ---- */
setTimeout(() => { try { const c = S.settings && S.settings.eqm; if (c && c.on && window.sonoraEqApply) window.sonoraEqApply(); } catch (e) { /* ignoré */ } }, 3500);

/* ---- premier lancement : proposer Android Auto ---- */
(() => {
  let seen = ''; try { seen = localStorage.getItem('sonora.autoAsk') || ''; } catch (e) { /* ignoré */ }
  if (seen) return;
  const mark = () => { try { localStorage.setItem('sonora.autoAsk', '1'); } catch (e) { /* ignoré */ } };
  setTimeout(() => {
    if (document.getElementById('m-ask') || document.getElementById('onb') && !document.getElementById('onb').classList.contains('hidden')) return;
    const el = document.createElement('div'); el.id = 'm-ask';
    const home = () => { el.innerHTML = '<div class="ma-card"><h2>Sonora dans ta voiture ?</h2><p>Branche ton téléphone à ta voiture : tes titres aimés et tes playlists s’affichent sur l’écran, avec les boutons de la voiture.</p><div class="ma-b"><button data-a="no">Plus tard</button><button class="main" data-a="how">Activer</button></div></div>'; };
    const how = () => { el.innerHTML = '<div class="ma-card"><h2>Activer Android Auto</h2><ol><li>Paramètres du téléphone → <b>Android Auto</b>.</li><li>Appuie 10 fois sur <b>Version</b>, en bas, puis accepte.</li><li>Menu ⋮ → <b>Paramètres pour développeurs</b> → coche <b>Sources inconnues</b>.</li><li>Branche le téléphone : Sonora est dans « Musique ».</li></ol><div class="ma-b"><button class="main" data-a="ok">Compris</button></div></div>'; };
    home(); document.body.appendChild(el);
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'how') { how(); return; } mark(); el.remove(); });
  }, 6000);
})();

/* ---- mise à jour : compare avec la dernière version Android publiée sur GitHub ---- */
(() => {
  const I = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Island;
  if (!I || !I.version) return;
  const num = (v) => String(v || '0').replace(/^[^\d]*/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 4; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  const check = async () => {
    try {
      const snooze = +(localStorage.getItem('sonora.updSnooze') || 0);
      if (Date.now() < snooze || document.getElementById('m-ask')) return;
      const cur = (await I.version()).v;
      const r = await fetch('https://api.github.com/repos/nello343434/sonora/releases?per_page=20', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      const rel = (await r.json()).find((x) => /^android-/.test(x.tag_name) && !x.draft && !x.prerelease && (x.assets || []).some((a) => /\.apk$/i.test(a.name)));
      if (!rel) return;
      const v = rel.tag_name.replace(/^android-/, '');
      if (!newer(v, cur)) return;
      const apk = rel.assets.find((a) => /\.apk$/i.test(a.name)).browser_download_url;
      const el = document.createElement('div'); el.id = 'm-ask';
      el.innerHTML = '<div class="ma-card"><h2>Mise à jour disponible</h2><p>Sonora ' + v.replace(/</g, '') + ' est disponible (tu as la ' + String(cur).replace(/</g, '') + '). Appuie sur « Mettre à jour », puis ouvre le fichier téléchargé et choisis « Installer ».</p><div class="ma-b"><button data-a="later">Plus tard</button><button class="main" data-a="go">Mettre à jour</button></div></div>';
      document.body.appendChild(el);
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a === 'go') I.openUrl({ url: apk }); else { try { localStorage.setItem('sonora.updSnooze', String(Date.now() + 864e5)); } catch (x) { /* ignoré */ } }
        el.remove();
      });
    } catch (e) { /* ignoré */ }
  };
  setTimeout(check, 9000); setInterval(check, 6 * 3600 * 1000);
})();

/* iPhone : repère la plateforme pour les corrections d'affichage propres à WebKit */
try { if (window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios') document.documentElement.classList.add('ios'); } catch (e) { /* ignoré */ }


/* ---- lecteur plein écran (nouveau design) : en-tête « En lecture », barre en onde, rangée du bas,
        pochette carrée ou plein écran, réglages dans Paramètres › Apparence ---- */
(function () {
  const R = document.documentElement;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } };
  const apply = () => { R.dataset.mcover = get('m.cover', 'square'); R.dataset.mbar = get('m.bar', 'wave'); };
  apply();
  const ICO = {
    queue: '<svg viewBox="0 0 24 24"><path d="M4 6h11M4 12h11M4 18h7"/><path d="M19 5v14"/></svg>',
    add: '<svg viewBox="0 0 24 24"><path d="M4 6h12M4 12h12M4 18h7"/><path d="M18 15v6M15 18h6"/></svg>',
    dev: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>'
  };
  const tr = () => (typeof S !== 'undefined' && S.queue) ? S.queue[S.qi] : null;
  // hauteurs des barres : toujours les mêmes pour un même titre
  let barsFor = '', bars = [];
  const STEP = 5.2;                                    // une barre tous les 5 px : la longueur suit la durée du son
  const mkBars = (key, n) => { let h = 2166136261; for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const out = []; for (let i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177); const r = ((h >>> 0) % 1000) / 1000; out.push(.22 + .78 * Math.pow(r, .85)); } return out; };
  const geo = (c) => {                                 // onde qui défile : la tête de lecture part de la gauche, puis reste au milieu et l'onde glisse vers la gauche
    const w = c.clientWidth; let d = 0, p = 0; try { d = curDur() || 0; p = d ? Math.min(1, (curTime() || 0) / d) : 0; } catch (e) { /* ignoré */ }
    if (c.dataset.drag) p = +c.dataset.drag;
    const n = Math.max(80, Math.round((d || 180) * 1.5)), total = n * STEP;
    const ph = p * total, off = Math.max(0, Math.min(total - w, ph - w * .5));
    return { w, d, p, n, total, off, ph };
  };
  function draw(c) {
    const t = tr(); const G = geo(c); const key = (t ? (t.id || t.title) : '') + ':' + G.n; if (key !== barsFor) { barsFor = key; bars = mkBars(key, G.n); }
    const w = G.w, h = c.clientHeight; if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const on = '#fff', off = 'rgba(255,255,255,.3)', mode = R.dataset.mbar || 'wave', mid = h / 2, p = G.p;
    if (mode === 'line' || mode === 'thick') {
      const lw = mode === 'thick' ? 8 : 4, x0 = 24, x1 = w - 24; g.lineCap = 'round'; g.lineWidth = lw;
      g.strokeStyle = off; g.beginPath(); g.moveTo(x0, mid); g.lineTo(x1, mid); g.stroke();
      g.strokeStyle = on; g.beginPath(); g.moveTo(x0, mid); g.lineTo(Math.max(x0, x0 + p * (x1 - x0)), mid); g.stroke();
      if (mode === 'line') { g.fillStyle = on; g.beginPath(); g.arc(x0 + p * (x1 - x0), mid, 7, 0, 7); g.fill(); }
      return;
    }
    const first = Math.max(0, Math.floor(G.off / STEP) - 1), last = Math.min(G.n - 1, Math.ceil((G.off + w) / STEP) + 1);
    for (let i = first; i <= last; i++) {
      const x = i * STEP - G.off + STEP / 2; g.fillStyle = i * STEP <= G.ph ? on : off;
      if (mode === 'dots') { const r = 1.7, k = Math.round(bars[i] * 4); for (let j = -k; j <= k; j++) { g.beginPath(); g.arc(x, mid + j * r * 2.7, r, 0, 7); g.fill(); } }
      else { const bh = Math.max(5, bars[i] * h), bw = 2.6; g.beginPath(); if (g.roundRect) g.roundRect(x - bw / 2, mid - bh / 2, bw, bh, bw / 2); else g.rect(x - bw / 2, mid - bh / 2, bw, bh); g.fill(); }
    }
  }
  function bindWave(c, fs) {
    const rg = fs.querySelector('.fs-range'); if (!rg) return;
    let st = null;
    const setP = (f) => { f = Math.max(0, Math.min(1, f)); c.dataset.drag = f; rg.value = Math.round(f * 1000); rg.dispatchEvent(new Event('input')); };
    c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ } const G = geo(c); st = { x: e.clientX, p: G.p, G, moved: false }; });
    c.addEventListener('pointermove', (e) => {
      if (!st) return; const dx = e.clientX - st.x; if (Math.abs(dx) > 4) st.moved = true; if (!st.moved) return;
      const line = R.dataset.mbar === 'line' || R.dataset.mbar === 'thick';
      setP(line ? st.p + dx / Math.max(1, st.G.w - 48) : st.p - dx / st.G.total);   // onde : on la fait glisser comme une bande ; ligne : on suit le doigt
    });
    const up = (e) => {
      if (!st) return; const s0 = st; st = null;
      if (!s0.moved) { const r = c.getBoundingClientRect(), x = e.clientX - r.left, line = R.dataset.mbar === 'line' || R.dataset.mbar === 'thick'; setP(line ? (x - 24) / Math.max(1, r.width - 48) : (s0.G.off + x) / s0.G.total); }
      rg.dispatchEvent(new Event('change')); setTimeout(() => { delete c.dataset.drag; }, 250);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  function ensure() {
    const fs = document.getElementById('fs'); if (!fs) return null;
    let hd = fs.querySelector('.m-fs-hd');
    if (!hd) { hd = document.createElement('div'); hd.className = 'm-fs-hd'; hd.innerHTML = '<small>En lecture</small><b></b>'; fs.appendChild(hd); }
    const name = (typeof S !== 'undefined' && S.ctxName) || ''; const b = hd.querySelector('b'); if (b.textContent !== name) b.textContent = name;
    // fond flou de la pochette (mode plein écran : au-dessus et en dessous de la pochette nette)
    let bl = fs.querySelector('.m-fs-blur'); if (!bl) { bl = document.createElement('div'); bl.className = 'm-fs-blur'; fs.insertBefore(bl, fs.firstChild); }
    const tk = tr(), im = tk && (tk.image || tk.cover) || ''; if (bl.dataset.im !== im) { bl.dataset.im = im; bl.style.backgroundImage = im ? `url("${String(im).replace(/"/g, '%22')}")` : 'none'; }
    const seek = fs.querySelector('.fs-seek');
    if (seek && !seek.querySelector('.m-wave')) { const c = document.createElement('canvas'); c.className = 'm-wave'; seek.insertBefore(c, seek.firstChild); bindWave(c, fs); }
    const cb = [...fs.querySelectorAll('.fs-ctrl button')], pi = cb.findIndex((b) => b.classList.contains('fs-play'));
    cb.forEach((b, k) => {
      const ic = k === pi - 1 ? 'prev' : k === pi + 1 ? 'next' : ''; if (b.dataset.mic) return;
      if (/prev/.test(ic)) { b.dataset.mic = '1'; b.innerHTML = '<svg viewBox="0 0 24 24" class="m-dbl"><path d="M11.5 6.5v11L3.8 12z"/><path d="M20.5 6.5v11L12.8 12z"/></svg>'; }
      else if (/next/.test(ic)) { b.dataset.mic = '1'; b.innerHTML = '<svg viewBox="0 0 24 24" class="m-dbl"><path d="M12.5 6.5v11l7.7-5.5z"/><path d="M3.5 6.5v11l7.7-5.5z"/></svg>'; }
    });
    const left = fs.querySelector('.fs-left');
    if (left && !left.querySelector('.m-fs-row')) {
      const row = document.createElement('div'); row.className = 'm-fs-row';
      row.innerHTML = `<button type="button" data-mr="ly" aria-label="Paroles"><svg viewBox="0 0 24 24"><path d="M5 17c-1.1-1.2-1.6-2.4-1.6-4.2 0-3 2-5.6 5-7l.7 1.1C7.3 8 6.4 9.4 6.3 11c.4-.1.8-.2 1.3-.2 1.7 0 3 1.3 3 3s-1.4 3-3.2 3c-1 0-1.8-.3-2.4-.8zm9 0c-1.1-1.2-1.6-2.4-1.6-4.2 0-3 2-5.6 5-7l.7 1.1c-1.8 1.1-2.7 2.5-2.8 4.1.4-.1.8-.2 1.3-.2 1.7 0 3 1.3 3 3s-1.4 3-3.2 3c-1 0-1.8-.3-2.4-.8z" style="fill:currentColor;stroke:none"/></svg></button><button type="button" data-mr="queue" aria-label="File d'attente">${ICO.queue}</button>`;
      left.appendChild(row);
      row.addEventListener('click', (e) => {
        const k = e.target.closest('[data-mr]'); if (!k) return; const a = k.dataset.mr;
        if (a === 'ly') { const l = fs.querySelector('.fs-ly-btn'); if (l) l.click(); return; }
        if (a === 'queue') { const q = document.getElementById('btn-queue'); if (q) q.click(); }
        else if (a === 'add') { const x = fs.querySelector('.sx-add'); if (x) x.click(); }
        else { const d = document.querySelector('#fs .m-fs-dev, #m-mini-dev'); if (d) d.click(); else toast('Sortie audio : réglée par ton téléphone (Centre de contrôle)'); }
      });
    }
    return fs;
  }
  const loop = () => {
    const fs = document.getElementById('fs');
    const open = fs && fs.getBoundingClientRect().height > 0 && getComputedStyle(fs).display !== 'none' && !fs.classList.contains('hidden');
    if (open) { ensure(); const c = fs.querySelector('.m-wave'); if (c) draw(c); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // Paramètres › Apparence : « Lecteur plein écran »
  const sm = document.getElementById('settings-modal'); if (!sm) return;
  const seg = (id, label, desc, key, def, opts) => `<div class="srow" id="${id}"><div class="sr-tx"><div class="sr-t">${label}</div><div class="sr-d">${desc}</div></div><div class="sr-c"><div class="seg">` +
    opts.map(([v, l]) => `<button data-mk="${key}" data-mv="${v}" class="${get(key, def) === v ? 'on' : ''}">${l}</button>`).join('') + '</div></div></div>';
  const tidy = () => {
    const on = sm.querySelector('.sn-i.on[data-p=apparence]'), sc = document.getElementById('set-scroll');
    if (!on || !sc || document.getElementById('m-fsp')) return;
    const box = document.createElement('div'); box.id = 'm-fsp';
    const tk = tr(), im = tk && (tk.image || tk.cover) || '';
    const art = im ? `background-image:url("${String(im).replace(/"/g, '%22')}")` : '';
    const cov = get('m.cover', 'square');
    const phone = (k) => `<span class="m-ph"><i class="m-ph-sb"><b>9:41</b><s></s></i><i class="m-ph-art ${k}" style="${art}"></i><i class="m-ph-l1"></i><i class="m-ph-l2"></i></span>`;
    box.innerHTML = '<div class="stg-h">Lecteur plein écran</div>' +
      `<div class="m-cv">` +
      [['square', 'Carrée'], ['full', 'Plein écran']].map(([v, l]) => `<button type="button" class="m-cvc${cov === v ? ' on' : ''}" data-mk="m.cover" data-mv="${v}">${phone(v)}<b>${l}</b><small>${cov === v ? 'Appliqué' : '&nbsp;'}</small></button>`).join('') +
      `</div><div class="m-tl"><canvas class="m-tl-c"></canvas><div class="m-tl-t"><span>0:42</span><span>2:40</span></div>` +
      `<div class="m-tl-r"><div><small>Style de la barre</small><b class="m-tl-n"></b></div><button type="button" class="m-tl-b" data-mtl>Changer</button></div></div>`;
    const sec = [...sc.querySelectorAll('section.sp')].find((x) => /^\s*Apparence/.test((x.querySelector('h1,h2,h3') || {}).textContent || ''));
    const hh = sec && sec.querySelector('h1,h2,h3'); let ref = hh; if (ref && ref.nextElementSibling && ref.nextElementSibling.tagName === 'P') ref = ref.nextElementSibling;
    if (ref) { ref.after(box); const fx = document.getElementById('m-fx'); if (fx) box.after(fx); } else sc.insertBefore(box, sc.firstChild);
  };
  const NAMES = { wave: 'Onde', line: 'Ligne', dots: 'Points', thick: 'Épaisse' }, ORDER = ['wave', 'line', 'dots', 'thick'];
  const tlPaint = () => {
    const c = document.querySelector('#m-fsp .m-tl-c'); if (!c) return; const n = document.querySelector('#m-fsp .m-tl-n'); if (n) n.textContent = NAMES[R.dataset.mbar] || 'Onde';
    const w = c.clientWidth, h = c.clientHeight; if (!w) return; const dpr = window.devicePixelRatio || 1; c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const mode = R.dataset.mbar || 'wave', mid = h / 2, p = .38;
    const B = mkBars('apercu', 80);
    if (mode === 'line' || mode === 'thick') { const lw = mode === 'thick' ? 8 : 4; g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w - 4, mid); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(4, mid); g.lineTo(w * p, mid); g.stroke(); if (mode === 'line') { g.fillStyle = '#fff'; g.beginPath(); g.arc(w * p, mid, 7, 0, 7); g.fill(); } return; }
    const n2 = Math.floor(w / STEP);
    for (let i = 0; i < n2; i++) { const x = i * STEP + STEP / 2; g.fillStyle = i / n2 <= p ? '#fff' : 'rgba(255,255,255,.3)';
      if (mode === 'dots') { const k = Math.round(B[i % 80] * 4); for (let j = -k; j <= k; j++) { g.beginPath(); g.arc(x, mid + j * 4.6, 1.7, 0, 7); g.fill(); } }
      else { const bh = Math.max(5, B[i % 80] * h); g.beginPath(); if (g.roundRect) g.roundRect(x - 1.3, mid - bh / 2, 2.6, bh, 1.3); else g.rect(x - 1.3, mid - bh / 2, 2.6, bh); g.fill(); } }
  };
  new MutationObserver(() => { const had = !!document.getElementById('m-fsp'); tidy(); if (!had && document.getElementById('m-fsp')) requestAnimationFrame(tlPaint); }).observe(sm, { childList: true, subtree: true }); tidy(); requestAnimationFrame(tlPaint);
  sm.addEventListener('click', (e) => {
    if (!e.target.closest('[data-mtl]')) return;
    const i = ORDER.indexOf(R.dataset.mbar || 'wave'); set('m.bar', ORDER[(i + 1) % ORDER.length]); apply(); tlPaint();
  });
  sm.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mk]'); if (!b) return;
    set(b.dataset.mk, b.dataset.mv); apply();
    b.parentNode.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); const sm2 = x.querySelector('small'); if (sm2) sm2.innerHTML = x === b ? 'Appliqué' : '&nbsp;'; });
  });
})();


/* ---- accueil : « Récemment écouté », carrousel de pochettes (on le fait tourner au doigt ou avec les flèches) ---- */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let idx = 0, sig = '';
  const list = () => { try { return (S.recent || []).filter((t) => t && (t.title || t.name)).slice(0, 15); } catch (e) { return []; } };
  const ARR = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  function layout(box) {
    const its = box.querySelectorAll('.m-rc-it'), n = its.length; if (!n) return;
    idx = Math.max(0, Math.min(n - 1, idx));
    its.forEach((el, k) => {
      const d = k - idx, a = Math.abs(d);
      const x = d === 0 ? 0 : Math.sign(d) * (118 + (a - 1) * 62), sc = d === 0 ? 1 : Math.max(.62, .8 - (a - 1) * .1), ry = d === 0 ? 0 : -Math.sign(d) * 28;
      el.style.transform = `translateX(${x}px) scale(${sc}) rotateY(${ry}deg)`;
      el.style.zIndex = String(20 - a); el.style.opacity = a > 3 ? '0' : String(1 - a * .14); el.style.filter = d === 0 ? 'none' : `brightness(${Math.max(.45, .78 - (a - 1) * .12)})`;
      el.classList.toggle('on', d === 0);
    });
    const t = list()[idx] || {};
    const m = box.querySelector('.m-rc-meta'); if (m) m.innerHTML = `<b>${esc(t.title || t.name || '')}</b><span>${esc(t.artist || '')}</span>`;
    const l = box.querySelector('.m-rc-nav.l'), r = box.querySelector('.m-rc-nav.r'); if (l) l.disabled = idx <= 0; if (r) r.disabled = idx >= n - 1;
  }
  function build() {
    const root = document.getElementById('home-root'); if (!root) return;
    const L = list(); const s = L.map((t) => t.id || t.title).join('|');
    let box = root.querySelector('.m-rc');
    if (!L.length) { if (box) box.remove(); return; }
    if (box && s === sig) return;
    sig = s; idx = Math.min(idx, L.length - 1);
    if (!box) {
      box = document.createElement('section'); box.className = 'm-rc';
      const h2 = [...root.querySelectorAll('.hm-h h2')].find((h) => /mixes/i.test(h.textContent));
      const anchor = h2 ? h2.closest('.hm-h') : null;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor); else root.prepend(box);
      bind(box);
    }
    box.innerHTML = `<div class="m-rc-h"><h2>Récemment <em>écouté</em></h2></div><div class="m-rc-stage">` +
      L.map((t, k) => `<div class="m-rc-it" data-k="${k}" style="background-image:url('${esc(t.image || t.cover || '')}')"></div>`).join('') +
      `<button class="m-rc-nav l" type="button" aria-label="Précédent">${ARR('M15 5l-7 7 7 7')}</button><button class="m-rc-nav r" type="button" aria-label="Suivant">${ARR('M9 5l7 7-7 7')}</button></div><div class="m-rc-meta"></div>`;
    layout(box);
  }
  function bind(box) {
    let x0 = null, y0 = 0, moved = false;
    box.addEventListener('touchstart', (e) => { if (!e.target.closest('.m-rc-stage')) return; const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; moved = false; }, { passive: true });
    box.addEventListener('touchmove', (e) => { if (x0 == null) return; const p = e.touches[0], dx = p.clientX - x0; if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(p.clientY - y0)) moved = true; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (x0 == null) return; const p = e.changedTouches[0], dx = p.clientX - x0; x0 = null;
      if (moved && Math.abs(dx) > 30) { idx += dx < 0 ? Math.max(1, Math.round(-dx / 120)) : -Math.max(1, Math.round(dx / 120)); layout(box); box.dataset.sw = String(Date.now()); }
    });
    box.addEventListener('click', (e) => {
      if (Date.now() - (+box.dataset.sw || 0) < 350) return;
      const nv = e.target.closest('.m-rc-nav'); if (nv) { idx += nv.classList.contains('l') ? -1 : 1; layout(box); return; }
      const it = e.target.closest('.m-rc-it'); if (!it) return;
      const k = +it.dataset.k; if (k !== idx) { idx = k; layout(box); return; }
      try { playFrom(list(), k, 'Récemment écouté'); } catch (x) { /* ignoré */ }
    });
  }
  const main = document.getElementById('main');
  if (main) new MutationObserver(() => { if (!document.querySelector('#home-root .m-rc') || sig) build(); }).observe(main, { childList: true, subtree: false });
  setInterval(build, 3000); setTimeout(build, 1200);
})();

/* texte lisible sur la couleur du thème (boutons Tout / Nouveautés / Tendances, etc.) */
(function () {
  const R = document.documentElement; let last = '';
  const upd = () => {
    const a = getComputedStyle(R).getPropertyValue('--accent').trim(); if (!a || a === last) return; last = a;
    const c = document.createElement('canvas').getContext('2d'); c.fillStyle = a; const h = c.fillStyle;   // → #rrggbb
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(h); if (!m) return;
    const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i], 16) / 255), L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    R.style.setProperty('--on-acc', L > 0.6 ? '#0b0b0c' : '#fff');
  };
  upd(); setInterval(upd, 1500);
})();
