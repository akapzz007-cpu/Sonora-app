// Sonora — « Ajouter à une playlist » : un bouton + dans le lecteur et sur chaque titre, qui ouvre la liste de tes playlists.
// Un clic ajoute le titre ; si le titre y est déjà (coche), un clic le retire.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;
  const CSS = `
.t-add { width: 32px; height: 32px; border-radius: 50%; display: inline-grid; place-items: center; color: var(--muted); flex: none; }
.t-add:hover { color: var(--text); background: var(--hover); }
.t-add:focus-visible { outline: 2px solid var(--text); outline-offset: 1px; }
.t-add svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; }
.t-add.in { color: var(--accent); }
#np-add { width: 36px; height: 36px; } html.mobile #np-add { display: none; }
.track .t-dur { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
/* la colonne « durée » s'élargit pour accueillir le + (sinon les colonnes j'aime / plus étaient poussées hors de l'écran) */
html:not(.mobile) .plp-track, html:not(.mobile) .plp-hrow { grid-template-columns: 36px 48px minmax(0, 2.2fr) minmax(0, 1.3fr) minmax(0, 1fr) 40px 92px 40px; }
html:not(.mobile) .track:not(.plp-track), html:not(.mobile) .track-head { grid-template-columns: 36px 48px minmax(0, 1.4fr) minmax(0, 1fr) 92px 40px 40px; }
@media (max-width: 1100px) { html:not(.mobile) .plp-track, html:not(.mobile) .plp-hrow { grid-template-columns: 36px 48px minmax(0, 1fr) 40px 92px 40px; } }
@media (max-width: 1000px) { html:not(.mobile) .track:not(.plp-track), html:not(.mobile) .track-head { grid-template-columns: 30px 44px minmax(0, 1fr) 92px 40px 40px; } }
.track .t-dur .t-add, .hm-trow .t-add { opacity: 0; }
.track:hover .t-add, .track.sel .t-add, .hm-trow:hover .t-add, .t-add.in, .t-add:focus-visible { opacity: 1; }
@media (hover: none) { .track .t-dur .t-add, .hm-trow .t-add { opacity: 1; } }
/* lignes de titres des pages album / artiste et des résultats de recherche */
.lv-row .lv-b { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; flex: none; color: var(--muted); opacity: 0; transition: opacity .12s, color .12s, background .12s; }
.lv-row .lv-b svg { width: 18px; height: 18px; }
.lv-row .lv-b.t-add svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; }
.lv-row .lv-like, .lv-row [data-lv="tmore"], .lv-row:hover .lv-b, .lv-row .lv-b:focus-visible, .lv-row .t-add.in { opacity: 1; }
.lv-row .lv-b:hover { color: var(--text); background: var(--hover); }
.lv-row .lv-like.on, .lv-row .t-add.in { color: var(--accent); }
.lv-row .lv-d { min-width: 40px; text-align: right; }
@media (hover: none) { .lv-row .lv-b { opacity: 1; } }

.apl { position: fixed; z-index: 80; width: 300px; max-height: min(460px, calc(100vh - 24px)); display: flex; flex-direction: column;
  background: var(--panel-solid); color: var(--text); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 22px 60px -12px rgba(0,0,0,.6); padding: 8px;
  transform-origin: var(--ox, top left); transform: scale(var(--dropdown-pre-scale, .97)); opacity: 0;
  transition: transform var(--dropdown-open-dur, 250ms) var(--dropdown-ease, ease-out), opacity var(--dropdown-open-dur, 250ms) var(--dropdown-ease, ease-out); }
.apl.is-open { transform: scale(1); opacity: 1; }
.apl.is-closing { transform: scale(var(--dropdown-closing-scale, .99)); opacity: 0; transition-duration: var(--dropdown-close-dur, 150ms); pointer-events: none; }
.apl-h { display: flex; align-items: center; gap: 10px; padding: 6px 8px 8px; }
.apl-h .ac { width: 40px; height: 40px; border-radius: 6px; background: var(--hover) center/cover; flex: none; }
.apl-h .tx { min-width: 0; } .apl-h b { display: block; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apl-h span { display: block; font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apl-q { display: flex; align-items: center; gap: 8px; margin: 2px 4px 6px; padding: 0 10px; height: 34px; border-radius: 9px; background: var(--hover); color: var(--muted); }
.apl-q input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; color: var(--text); font-size: 13px; }
.apl-q svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; }
.apl-l { overflow-y: auto; min-height: 0; }
.apl-r { display: flex; align-items: center; gap: 11px; width: 100%; padding: 6px 8px; border-radius: 9px; text-align: left; }
.apl-r:hover, .apl-r:focus-visible { background: var(--hover); outline: 0; }
.apl-r .pc { width: 38px; height: 38px; border-radius: 6px; flex: none; background: var(--hover) center/cover; display: grid; grid-template-columns: 1fr 1fr; overflow: hidden; }
.apl-r .pc b { background: center/cover; }
.apl-r .pc.new { display: grid; place-items: center; grid-template-columns: none; background: color-mix(in srgb, var(--text) 10%, transparent); }
.apl-r .pc.new svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.apl-r .nm { flex: 1; min-width: 0; } .apl-r .nm b { display: block; font-size: 13.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apl-r .nm span { font-size: 12px; color: var(--muted); }
.apl-r .ck { width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--text) 35%, transparent); flex: none; display: grid; place-items: center; transition: background .15s, border-color .15s; }
.apl-r .ck svg { width: 12px; height: 12px; fill: none; stroke: var(--accent-text, #000); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.apl-r.in .ck { background: var(--accent); border-color: var(--accent); } .apl-r.in .ck svg { opacity: 1; }
.apl-sep { height: 1px; background: var(--border); margin: 6px 6px; }
.apl-empty { padding: 14px 10px; color: var(--muted); font-size: 13px; text-align: center; }
@media (prefers-reduced-motion: reduce) { .apl { transition: none; } }`;
  const st = document.createElement('style'); st.id = 'addto-css'; st.textContent = CSS; document.head.appendChild(st);

  const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>';
  const same = (a, b) => a && b && (a.id === b.id || (String(a.title).toLowerCase() === String(b.title).toLowerCase() && String(a.artist).toLowerCase() === String(b.artist).toLowerCase()));
  const has = (p, t) => (p.tracks || []).some((x) => same(x, t));
  const inAny = (t) => !!t && S.playlists.some((p) => has(p, t));
  const coverOf = (p) => {
    if (p.cover) return `<i class="pc" style="background-image:url('${esc(p.cover)}')"></i>`;
    const ims = typeof mosaicImgs === 'function' ? mosaicImgs(p.tracks || []) : [];
    if (ims.length >= 4) return `<i class="pc">${ims.slice(0, 4).map((u) => `<b style="background-image:url('${esc(u)}')"></b>`).join('')}</i>`;
    return `<i class="pc" style="${ims[0] ? `background-image:url('${esc(ims[0])}')` : ''}"></i>`;
  };

  // ---------- la liste des playlists ----------
  let box = null, track = null, q = '', closeT = 0;
  function rows() {
    const list = S.playlists.filter((p) => !q || String(p.name).toLowerCase().includes(q));
    const n = (p) => { const c = (p.tracks || []).length; return c + (c > 1 ? ' titres' : ' titre'); };
    return `<button class="apl-r" data-apl="new">${'<i class="pc new">' + PLUS + '</i>'}<span class="nm"><b>Nouvelle playlist</b></span></button>` +
      (S.playlists.length ? '<div class="apl-sep"></div>' : '') +
      (list.length ? list.map((p) => `<button class="apl-r${has(p, track) ? ' in' : ''}" data-apl="pl" data-id="${esc(p.id)}" aria-pressed="${has(p, track)}">${coverOf(p)}<span class="nm"><b>${esc(p.name)}</b><span>${n(p)}</span></span><i class="ck">${CHECK}</i></button>`).join('')
        : (S.playlists.length ? '<div class="apl-empty">Aucune playlist ne porte ce nom.</div>' : '<div class="apl-empty">Tu n’as pas encore de playlist. Crée la première ci-dessus.</div>'));
  }
  function close() {
    if (!box) return; const b = box; box = null; document.removeEventListener('keydown', onKey, true);
    b.classList.remove('is-open'); b.classList.add('is-closing'); clearTimeout(closeT); closeT = setTimeout(() => b.remove(), 160);
    refreshMarks();
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  function open(t, anchor) {
    if (!t) { if (typeof toast === 'function') toast('Lance un titre pour l’ajouter à une playlist'); return; }
    if (box) { const same0 = same(track, t); close(); if (same0) return; }
    track = t; q = '';
    box = document.createElement('div'); box.className = 'apl'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Ajouter à une playlist');
    box.innerHTML = `<div class="apl-h"><i class="ac" style="${t.image ? `background-image:url('${esc(t.image)}')` : ''}"></i><div class="tx"><b>${esc(t.title || '')}</b><span>${esc(t.artist || '')}</span></div></div>` +
      (S.playlists.length > 6 ? `<label class="apl-q">${SEARCH}<input placeholder="Chercher une playlist" spellcheck="false"></label>` : '') + `<div class="apl-l">${rows()}</div>`;
    document.body.appendChild(box);
    // placé contre le bouton, du côté où il y a de la place
    const r = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    const below = r.bottom + 8 + h < innerHeight, left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
    box.style.left = left + 'px'; box.style.top = (below ? r.bottom + 8 : Math.max(12, r.top - h - 8)) + 'px';
    box.style.setProperty('--ox', (below ? 'top ' : 'bottom ') + (left + w / 2 < r.left ? 'left' : 'right'));
    void box.offsetWidth; box.classList.add('is-open');
    const inp = box.querySelector('.apl-q input'); if (inp) { inp.focus(); inp.addEventListener('input', () => { q = inp.value.trim().toLowerCase(); box.querySelector('.apl-l').innerHTML = rows(); }); }
    document.addEventListener('keydown', onKey, true);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-apl]'); if (!b) return;
      if (b.dataset.apl === 'new') {
        const t0 = track; close();
        askText('Nouvelle playlist', 'Nom de la playlist', (n) => { const p = { id: uid(), name: n, tracks: [] }; S.playlists.push(p); addToPlaylist(p, t0); refreshMarks(); });
        return;
      }
      const p = S.playlists.find((x) => String(x.id) === b.dataset.id); if (!p) return;
      if (has(p, track)) {
        p.tracks = p.tracks.filter((x) => !same(x, track)); persist(); renderPlaylists(); toast('Retiré de « ' + p.name + ' »');
        if (S.view === 'playlist' && String(S.viewArg) === String(p.id)) render();
      } else { addToPlaylist(p, track); if (S.view === 'playlist' && String(S.viewArg) === String(p.id)) render(); }
      b.classList.toggle('in', has(p, track)); b.setAttribute('aria-pressed', has(p, track));
      const nm = b.querySelector('.nm span'); if (nm) { const c = p.tracks.length; nm.textContent = c + (c > 1 ? ' titres' : ' titre'); }
      refreshMarks();
    });
  }
  document.addEventListener('pointerdown', (e) => { if (box && !box.contains(e.target) && !e.target.closest('.t-add')) close(); }, true);
  window.addEventListener('resize', close);
  document.addEventListener('scroll', (e) => { if (box && !box.contains(e.target)) close(); }, true);
  window.sonoraAddTo = open;

  // ---------- bouton du lecteur ----------
  const like = document.getElementById('np-like');
  const npBtn = document.createElement('button');
  npBtn.id = 'np-add'; npBtn.className = 'icon-btn t-add'; npBtn.title = 'Ajouter à une playlist'; npBtn.innerHTML = PLUS;
  if (like) like.after(npBtn);
  npBtn.addEventListener('click', (e) => { e.stopPropagation(); open(S.queue[S.qi], npBtn); });

  // ---------- bouton sur chaque titre ----------
  const trackFor = (b) => {
    if (b.closest('.lv-row')) return window.sonoraLVTrack ? window.sonoraLVTrack(b) : null;
    const row = b.closest('.track, .hm-trow'); if (!row) return null;
    if (row.classList.contains('hm-trow')) { const H = window.sonoraHome && window.sonoraHome.H; return H && H.tracks ? H.tracks[+row.dataset.i] : null; }
    return typeof cur !== 'undefined' && cur.list ? cur.list[+row.dataset.i] : null;
  };
  function inject() {
    document.querySelectorAll('#main .track[data-i]:not([data-addi]), #main .hm-trow[data-i]:not([data-addi])').forEach((row) => {
      row.dataset.addi = '1';
      const b = document.createElement('button'); b.className = 'icon-btn t-add'; b.type = 'button'; b.title = 'Ajouter à une playlist'; b.innerHTML = PLUS;
      const d = row.querySelector('.t-dur'), hd = row.querySelector('.hm-d');
      if (d) d.prepend(b); else if (hd) hd.before(b); else return;
      const t = trackFor(b); if (inAny(t)) b.classList.add('in');
    });
  }
  function refreshMarks() {
    const t = S.queue[S.qi]; npBtn.classList.toggle('in', inAny(t)); npBtn.title = inAny(t) ? 'Dans une de tes playlists (modifier)' : 'Ajouter à une playlist';
    document.querySelectorAll('#main .t-add').forEach((b) => b.classList.toggle('in', inAny(trackFor(b))));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#main .t-add'); if (!b) return;
    e.stopPropagation(); e.preventDefault(); open(trackFor(b), b);
  }, true);
  const main = document.getElementById('main');
  let pend = false;
  if (main) new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; inject(); }); }).observe(main, { childList: true, subtree: true });
  inject();
  // le titre en cours change : on remet la coche du lecteur à jour
  try { const _up = updatePlayer; updatePlayer = function () { const r = _up.apply(this, arguments); try { refreshMarks(); } catch (e) { /* ignoré */ } return r; }; } catch (e) { /* ignoré */ }
})();
