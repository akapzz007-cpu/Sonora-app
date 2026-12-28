// Sonora : panneau « Modifier le profil », posé à droite du profil (avatar, bannière, nom affiché, pseudo, bio, Discord).
(() => {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PF = () => window.sonoraProfile;
  const lsGet = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { if (window.toast) toast('Image trop lourde à enregistrer'); } };
  const I = {
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-9 8"/></svg>',
    disc: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 5.6A16 16 0 0 0 15.6 4.4l-.5 1a14.7 14.7 0 0 0-6.2 0l-.5-1a16 16 0 0 0-4 1.2C1.9 9.4 1.2 13.1 1.6 16.7a16 16 0 0 0 4.9 2.5l1-1.6a10.4 10.4 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 9.4 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.9-2.5c.5-4.2-.7-7.9-2.8-11.1zM8.7 14.5c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9zm6.6 0c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.7 1.9-1.7 1.9z"/></svg>'
  };
  let box = null, D = null, saving = false;

  // bannière : recadrée en 3:1 (grande pour toi, petite pour le profil vu par tes amis)
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  async function cover(src, w, h, q) {
    const im = await loadImg(src), c = document.createElement('canvas'); c.width = w; c.height = h;
    const s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s;
    c.getContext('2d').drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); return c.toDataURL('image/jpeg', q);
  }
  // ---------- bannière : glisser pour placer, molette ou curseur pour zoomer (format 3:1) ----------
  let BSRC = '';   // image d'origine de la bannière choisie pendant cette session (pour la réajuster sans perte)
  const shrink = (url, max) => new Promise((res, rej) => { const im = new Image(); im.onerror = rej; im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); if (k === 1) return res(url); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .92)); }; im.src = url; });
  function cropBanner(src) {
    return new Promise((res, rej) => {
      const im = new Image(); im.onerror = () => rej(new Error('img'));
      im.onload = () => {
        const VW = 480, VH = 160, min = Math.max(VW / im.width, VH / im.height); let z = 1, ox = 0, oy = 0;
        const el = document.createElement('div'); el.className = 'crp pe-crop';
        el.innerHTML = '<div class="crp-card pe-bcard"><h2>Ajuster la bannière</h2><p>Glisse l’image pour la placer, utilise la molette ou le curseur pour zoomer.</p><div class="crp-view pe-bview"><img alt="" draggable="false"><span class="pe-bgrid"></span></div><div class="pe-bz"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M8 11h6M20 20l-4.5-4.5"/></svg><input type="range" class="crp-z" min="1" max="5" step="0.01" value="1" aria-label="Zoom"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M8 11h6M11 8v6M20 20l-4.5-4.5"/></svg></div><div class="crp-btns"><button class="pe-b" data-c="no">Annuler</button><button class="pe-save" data-c="ok">Valider</button></div></div>';
        const img = el.querySelector('img'), view = el.querySelector('.crp-view'), zr = el.querySelector('.crp-z'); img.src = src;
        const place = () => {
          const sc = min * z, w = im.width * sc, h = im.height * sc, mx = (w - VW) / 2, my = (h - VH) / 2;
          ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
          img.style.width = w + 'px'; img.style.height = h + 'px'; img.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
        };
        let drag = null;
        view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; view.setPointerCapture(e.pointerId); view.classList.add('drag'); });
        view.addEventListener('pointermove', (e) => { if (!drag) return; ox = drag.ox + e.clientX - drag.x; oy = drag.oy + e.clientY - drag.y; place(); });
        const up = () => { drag = null; view.classList.remove('drag'); }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
        // zoom vers le point sous la souris
        view.addEventListener('wheel', (e) => { e.preventDefault(); const r = view.getBoundingClientRect(), px = e.clientX - r.left - VW / 2, py = e.clientY - r.top - VH / 2, z0 = z; z = Math.max(1, Math.min(5, z * Math.exp(-e.deltaY / 500))); const f = z / z0; ox = px - (px - ox) * f; oy = py - (py - oy) * f; zr.value = z; place(); }, { passive: false });
        zr.addEventListener('input', () => { const z0 = z; z = parseFloat(zr.value); ox *= z / z0; oy *= z / z0; place(); });
        const done = (v) => { el.remove(); document.removeEventListener('keydown', esc_, true); res(v); };
        const esc_ = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } else if (e.key === 'Enter') { e.stopPropagation(); ok(); } };
        const ok = () => {
          const sc = min * z, w = im.width * sc, h = im.height * sc, k = 1500 / VW, c = document.createElement('canvas'); c.width = 1500; c.height = 500;
          const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 750 + (ox - w / 2) * k, 250 + (oy - h / 2) * k, w * k, h * k);
          done(c.toDataURL('image/jpeg', .86));
        };
        el.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-c]'); if (!b) { if (e.target === el) done(null); return; } if (b.dataset.c === 'no') done(null); else ok(); });
        document.addEventListener('keydown', esc_, true);
        document.body.appendChild(el); place();
      };
      im.src = src;
    });
  }
  async function pick() {
    const api = window.api || {};
    if (api.pickImageData) return api.pickImageData();
    return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.cssText = 'position:fixed;left:-9999px;opacity:0'; (box || document.body).appendChild(i); i.onchange = () => { const f = i.files && i.files[0]; setTimeout(() => i.remove(), 0); if (!f) return res(null); const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }; i.click(); });
  }

  function place() {
    const pr = document.getElementById('prof'); if (!pr || !box) return;
    pr.classList.add('pr-editing');
    // suit le profil pendant son animation pour rester pile à la même hauteur
    const t0 = performance.now(), step = () => { if (!box || !pr.isConnected) return; const r = pr.getBoundingClientRect(); box.style.left = Math.round(r.right + 12) + 'px'; box.style.top = Math.round(r.top) + 'px'; box.style.maxHeight = Math.round(Math.min(window.innerHeight - r.top - 20, Math.max(r.height, 560))) + 'px'; if (performance.now() - t0 < 700) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function avHTML() {
    const P = PF() && PF().get() || {};
    const v = D.avatar === undefined ? P.avatar : D.avatar;
    return PF() && PF().avatar ? PF().avatar(Object.assign({}, P, { avatar: v }), 'pe-avi') : '';
  }
  function fontCard() {
    const F = window.sonoraPFonts; if (!F) return '';
    const P = PF() && PF().get() || {};
    const row = (kind, cur, label, sample) => `<div class="pe-fl">${label}</div><div class="pe-fonts" role="radiogroup" aria-label="${label}">` +
      F.list.filter((f) => kind === 'n' || f.b).map((f) => `<button class="pe-font${f.id === cur ? ' on' : ''}" data-pe="font" data-k="${kind}" data-f="${f.id}" role="radio" aria-checked="${f.id === cur}" title="${f.label}"><b style="${F.css(f.id, kind) || (kind === 'b' ? 'font-weight:500' : 'font-family:var(--disp,system-ui);font-weight:900')}">${esc(sample)}</b><small>${f.label}</small></button>`).join('') + `</div>`;
    const nm = (D.display || D.name || P.name || 'Pseudo').slice(0, 14), bio = (D.bio || 'Ta bio ici').split('\n')[0].slice(0, 18);
    return `<div class="pe-card"><h3>Typographie</h3>${row('n', D.fn, 'Pseudo', nm)}${row('b', D.fb, 'Bio', bio)}</div>`;
  }
  function html() {
    const P = PF() && PF().get() || {}, R = window.sonoraRpc || {}, au = R.auth;
    const ban = D.banner === undefined ? lsGet('sonora.banner') : D.banner;
    const field = (k, label, val, max, pre) => `<label class="pe-f"><span class="pe-l">${label}<em data-cnt="${k}">${String(val || '').length}/${max}</em></span>` +
      (k === 'bio' || k === 'qt' ? `<textarea data-pe-in="${k}" maxlength="${max}" rows="3" spellcheck="true">${esc(val)}</textarea>` : `<span class="pe-in">${pre ? `<i>${pre}</i>` : ''}<input data-pe-in="${k}" maxlength="${max}" value="${esc(val)}" spellcheck="false" autocomplete="off"></span>`) + `</label>`;
    return `<div class="pe-top"><h2>Modifier le profil</h2><button class="pe-x" data-pe="cancel" title="Fermer" aria-label="Fermer la modification du profil"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>` +
      `<div class="pe-card pe-row">${avHTML()}<div class="pe-col"><div class="pe-btns"><button class="pe-b" data-pe="av">${I.cam}Changer l’avatar</button>${(D.avatar === undefined ? P.avatar : D.avatar) ? `<button class="pe-b ic" data-pe="avdel" title="Retirer l’avatar" aria-label="Retirer l’avatar">${I.trash}</button>` : ''}</div><small>JPG, PNG ou GIF · 3 Mo maximum</small></div></div>` +
      `<div class="pe-card"><div class="pe-ban" style="${ban ? `background-image:url('${ban}')` : ''}">${ban ? '' : '<span>Aucune bannière</span>'}</div><div class="pe-btns"><button class="pe-b" data-pe="ban">${I.img}${ban ? 'Changer la bannière' : 'Ajouter une bannière'}</button>${ban ? `<button class="pe-b" data-pe="banfit" title="Déplacer et zoomer la bannière">${I.move}Ajuster</button>` : ''}${ban ? `<button class="pe-b ic" data-pe="bandel" title="Retirer la bannière" aria-label="Retirer la bannière">${I.trash}</button>` : ''}</div></div>` +
      `<div class="pe-card"><h3>À propos</h3>${field('display', 'Nom affiché', D.display, 32)}${field('name', 'Pseudo', D.name, 24, '@')}${field('bio', 'Bio', D.bio, 300)}${field('qt', 'Phrase épinglée', D.qt, 160)}${field('qby', 'De (artiste, titre…)', D.qby, 60)}<div class="pe-err" role="alert">${esc(D.err || '')}</div></div>` +
      fontCard() +
      `<div class="pe-card"><h3>Intégrations</h3><div class="pe-int"><span class="pe-dic">${I.disc}</span><div><b>${au ? '@' + esc(au.username || au.name || 'Discord') : 'Discord'}</b><small>${au ? '● Connecté' : 'Non connecté'}</small></div><button class="pe-b" data-pe="disc">${au ? 'Reconnecter' : 'Connexion'}</button></div></div>` +
      `<div class="pe-foot"><button class="pe-cancel" data-pe="cancel">Annuler</button><button class="pe-save" data-pe="save"${saving ? ' disabled' : ''}>${saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>`;
  }
  function paint() { if (!box) return; const f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.peIn; box.innerHTML = html(); if (f) { const n = box.querySelector(`[data-pe-in="${f}"]`); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } place(); }
  // aperçu en direct dans le profil à gauche
  function preview() {
    const pr = document.getElementById('prof'); if (!pr) return;
    const h = pr.querySelector('.pr-id h2'); if (h) h.textContent = D.display || D.name || '';
    const b = pr.querySelector('.pr-bio'); if (b) { const inl = b.querySelector('.bd-inl'); b.textContent = D.bio; if (inl) { if (D.bio) { const d = document.createElement('i'); d.className = 'bd-dot'; b.appendChild(d); } b.appendChild(inl); } b.classList.toggle('empty', !D.bio && !inl); }
    const F = window.sonoraPFonts; if (F) { F.preview = { n: D.fn, b: D.fb }; if (h) h.style.cssText = F.css(D.fn, 'n'); if (b) b.style.cssText = F.css(D.fb, 'b'); }
    const ban = D.banner === undefined ? lsGet('sonora.banner') : D.banner; let bn = pr.querySelector('.pr-banner');
    if (ban) { if (!bn) { bn = document.createElement('div'); bn.className = 'pr-banner'; pr.prepend(bn); } bn.style.backgroundImage = `url('${ban}')`; } else if (bn) bn.remove();
    const av = pr.querySelector('.pr-av'); if (av && D.avatar !== undefined) av.innerHTML = avHTML().replace('pe-avi', '');
  }
  // texte noir sur un accent clair (thème blanc), blanc sur un accent foncé
  function onAccent() {
    try {
      const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000';
      c.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#a970ff'; c.fillRect(0, 0, 1, 1);
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data, L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      document.documentElement.style.setProperty('--on-acc', L > 0.6 ? '#0b0b0c' : '#fff');
    } catch (e) { /* ignoré */ }
  }
  window.sonoraOnAccent = onAccent;
  function open() {
    onAccent();
    if (box) return;
    if (window.sonoraBadges && window.sonoraBadges.closeSide) window.sonoraBadges.closeSide();
    const P = PF() && PF().get() || {};
    const pf = window.sonoraPFonts ? window.sonoraPFonts.get() : { n: '', b: '' };
    D = { display: P.display || P.name || '', name: P.name || '', bio: window.sonoraBadges ? window.sonoraBadges.getBio() : '', err: '', fn: pf.n, fb: pf.b, qt: (window.sonoraQuote && window.sonoraQuote.get() || {}).t || '', qby: (window.sonoraQuote && window.sonoraQuote.get() || {}).by || '' };
    box = document.createElement('div'); box.id = 'prof-edit'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Modifier le profil');
    document.body.appendChild(box); paint(); window.addEventListener('resize', place);
  }
  function close(silent) {
    if (!box) return; box.remove(); box = null; window.removeEventListener('resize', place);
    if (window.sonoraPFonts) window.sonoraPFonts.preview = null;
    const pr = document.getElementById('prof'); if (pr) pr.classList.remove('pr-editing');
    if (!silent && window.sonoraStats && window.sonoraStats.repaint) window.sonoraStats.repaint();
  }
  async function save() {
    if (saving) return; D.err = '';
    const P = PF().get() || {}, name = D.name.trim();
    if (name && name !== P.name) {
      saving = true; paint();
      const r = await PF().rename(name).catch(() => ({ ok: false, error: 'Impossible de changer le pseudo.' }));
      saving = false; if (!r.ok) { D.err = r.error || 'Pseudo refusé.'; paint(); return; }
    }
    // nom affiché resté sur l'ancien pseudo : il suit le nouveau pseudo
    let disp = D.display.trim(); if (name && name !== P.name && (!disp || disp === P.name || disp === P.display && P.display === P.name)) disp = name;
    const patch = { display: disp };
    if (D.avatar !== undefined) patch.avatar = D.avatar;
    PF().set(patch);
    if (window.sonoraBadges) window.sonoraBadges.setBio(D.bio.trim());
    if (window.sonoraPFonts) window.sonoraPFonts.set({ n: D.fn, b: D.fb });
    if (window.sonoraQuote) { const o = window.sonoraQuote.get() || {}, t = D.qt.trim(); window.sonoraQuote.set(t ? Object.assign({}, t === o.t ? o : {}, { t, by: D.qby.trim() }) : null); }
    if (D.banner !== undefined) { lsSet('sonora.banner', D.banner || ''); lsSet('sonora.bannerSm', D.banner ? await cover(D.banner, 900, 300, 0.7).catch(() => '') : ''); }
    if (window.sonoraPublish) window.sonoraPublish();
    close(); if (window.toast) toast('Profil enregistré');
  }
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.peIn; if (!k || !box) return;
    D[k] = k === 'name' ? e.target.value.replace(/\s+/g, '') : e.target.value; if (k === 'name' && e.target.value !== D[k]) e.target.value = D[k];
    const c = box.querySelector(`[data-cnt="${k}"]`); if (c) c.textContent = D[k].length + '/' + e.target.maxLength;
    preview();
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-pe]'); if (!b || !box) return;
    e.stopPropagation(); const a = b.dataset.pe;
    if (a === 'cancel') close();
    else if (a === 'save') save();
    else if (a === 'av') { try { const u = await pick(); if (u) { const v = PF().editPhoto ? await PF().editPhoto(u) : u; if (v && box) { D.avatar = v; paint(); preview(); } } } catch (err) { if (window.toast) toast('Image impossible à lire'); } }
    else if (a === 'font') { D[b.dataset.k === 'n' ? 'fn' : 'fb'] = b.dataset.f; box.querySelectorAll(`.pe-font[data-k="${b.dataset.k}"]`).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); preview(); }
    else if (a === 'avdel') { D.avatar = null; paint(); preview(); }
    else if (a === 'ban') { try { const u = await pick(); if (u) { BSRC = await shrink(u, 2400); const v = await cropBanner(BSRC); if (v && box) { D.banner = v; paint(); preview(); } } } catch (err) { if (window.toast) toast('Image impossible à lire'); } }
    else if (a === 'banfit') { try { const src = BSRC || (D.banner === undefined ? lsGet('sonora.banner') : D.banner); if (src) { const v = await cropBanner(src); if (v && box) { D.banner = v; paint(); preview(); } } } catch (err) { if (window.toast) toast('Image impossible à lire'); } }
    else if (a === 'bandel') { D.banner = ''; paint(); preview(); }
    else if (a === 'disc') { try { if (window.sonoraRpc) await window.sonoraRpc.login(); } catch (err) { /* ignoré */ } paint(); }
  }, true);
  document.addEventListener('keydown', (e) => { if (box && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);

  const css = document.createElement('style'); css.textContent = `
#prof.pr-editing{width:min(700px,calc(100vw - 500px));margin:auto auto auto calc(50vw - 540px);margin-left:max(20px,calc(50vw - 540px))}
#prof-edit{position:fixed;z-index:5001;width:360px;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:10px;border-radius:22px;background:rgba(27,27,29,.9);border:1px solid rgba(255,255,255,.1);-webkit-backdrop-filter:blur(26px);backdrop-filter:blur(26px);box-shadow:0 30px 80px -20px rgba(0,0,0,.75);color:var(--text,#fff);animation:peIn .24s cubic-bezier(.16,1,.3,1);scrollbar-width:none}
@keyframes peIn{from{opacity:0;transform:translateX(14px)}}
.pe-card{background:rgba(255,255,255,.045);border-radius:16px;padding:14px}
.crp.pe-crop .pe-bcard{width:540px;background:#1b1b1d}
.crp-view.pe-bview{width:480px;height:160px;border-radius:14px}
.pe-bgrid{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent calc(33.33% - .5px),rgba(255,255,255,.18) 33.33%,transparent calc(33.33% + .5px),transparent calc(66.66% - .5px),rgba(255,255,255,.18) 66.66%,transparent calc(66.66% + .5px)),linear-gradient(transparent calc(33.33% - .5px),rgba(255,255,255,.18) 33.33%,transparent calc(33.33% + .5px),transparent calc(66.66% - .5px),rgba(255,255,255,.18) 66.66%,transparent calc(66.66% + .5px));opacity:0;transition:opacity .15s}
.pe-bview.drag .pe-bgrid,.pe-bview:hover .pe-bgrid{opacity:1}
.pe-bz{display:flex;align-items:center;gap:10px;margin:0 6px 18px}.pe-bz input{flex:1;accent-color:#fff}.pe-bz svg{width:18px;height:18px;flex:none;fill:none;stroke:rgba(255,255,255,.6);stroke-width:2;stroke-linecap:round}
.crp.pe-crop .crp-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}.crp.pe-crop .crp-btns .pe-b{justify-content:center;height:44px}.crp.pe-crop .pe-save{height:44px}
.pe-fl{font:700 12.5px var(--font,system-ui);color:rgba(255,255,255,.6);margin:2px 2px 8px}
.pe-fonts{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-bottom:14px}.pe-fonts:last-child{margin-bottom:0}
.pe-font{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0;padding:10px 11px 8px;border:0;border-radius:12px;background:rgba(255,255,255,.05);color:#fff;cursor:pointer;box-shadow:inset 0 0 0 1px transparent;transition:background .15s,box-shadow .15s}
.pe-font:hover{background:rgba(255,255,255,.09)}.pe-font.on{background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1.5px #fff}
.pe-font:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pe-font b{font-size:19px;line-height:1.25;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pe-font small{font:600 10.5px var(--font,system-ui);color:rgba(255,255,255,.6);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pe-card h3{margin:0 0 10px;font:800 19px var(--disp,system-ui)}
.pe-row{display:flex;align-items:center;gap:12px}
.pe-row .pf-av{width:64px;height:64px;border-radius:14px;flex:none;background-size:cover;background-position:center;display:grid;place-items:center;font-size:26px;font-weight:800}
.pe-col small,.pe-int small{display:block;color:rgba(255,255,255,.5);font-size:12px;margin-top:6px}
.pe-btns{display:flex;gap:6px}
.pe-b{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 12px;border:0;border-radius:9px;background:rgba(255,255,255,.09);color:#fff;font:600 13px var(--disp,system-ui);cursor:pointer;white-space:nowrap}
.pe-b:hover{background:rgba(255,255,255,.15)}.pe-b svg{width:15px;height:15px}.pe-b.ic{width:32px;padding:0;justify-content:center}
.pe-ban{height:96px;border-radius:12px;background:rgba(255,255,255,.06) center/cover;margin-bottom:10px;display:grid;place-items:center;color:rgba(255,255,255,.4);font-size:13px}
.pe-f{display:block;background:rgba(255,255,255,.06);border-radius:12px;padding:9px 12px;margin-bottom:8px}
.pe-l{display:flex;justify-content:space-between;color:rgba(255,255,255,.6);font-size:12px;margin-bottom:4px}.pe-l em{font-style:normal}
.pe-in{display:flex;align-items:center;gap:2px}.pe-in i{font-style:normal;color:rgba(255,255,255,.55)}
.pe-f input,.pe-f textarea,.pe-f input:focus,.pe-f textarea:focus{width:100%;background:none;border:0;outline:none !important;box-shadow:none !important;color:#fff;font:600 14.5px var(--disp,system-ui);padding:0;resize:none}
.pe-f textarea{font-weight:500;line-height:1.4;min-height:60px}
.pe-f:focus-within{box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.pe-err{color:#ff7b7b;font-size:12.5px;min-height:0}
.pe-int{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.06);border-radius:12px;padding:8px 10px}
.pe-int>div{flex:1;min-width:0}.pe-int b{font-size:14px}.pe-int small{margin-top:2px}
.pe-dic{width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,.08);display:grid;place-items:center}.pe-dic svg{width:20px;height:20px}
.pe-foot{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto}
.pe-top{display:flex;align-items:center;justify-content:space-between;padding:6px 6px 2px 10px}.pe-top h2{margin:0;font:800 18px var(--disp,system-ui);color:#fff;letter-spacing:-.01em}
.pe-x{width:34px;height:34px;flex:none;display:grid;place-items:center;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;transition:background .15s,transform .15s}.pe-x:hover{background:rgba(255,255,255,.16);transform:rotate(90deg)}.pe-x:focus-visible{outline:2px solid #fff;outline-offset:2px}.pe-x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.pe-cancel,.pe-save{height:44px;border:0;border-radius:12px;font:700 14px var(--disp,system-ui);cursor:pointer;color:#fff}
.pe-cancel{background:rgba(255,255,255,.09)}.pe-save{background:var(--accent,#a970ff);color:var(--on-acc,#fff) !important}.pe-save:disabled{opacity:.6}
@media (max-width:1000px){#prof.pr-editing{width:calc(100vw - 420px);margin-left:20px}}`;
  document.head.appendChild(css);
  window.sonoraProfEdit = { open, close };
})();
