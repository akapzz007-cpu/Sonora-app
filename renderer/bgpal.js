// Sonora — Paramètres › Apparence › « Couleurs du fond » : choisir les couleurs du dégradé animé et des points
// derrière l'appli (accueil « Ma Wave », mix, toutes les pages). Palettes toutes prêtes + couleurs au choix.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;
  // plus de choix Système / Clair / Sombre : l'appli est toujours en sombre, les couleurs se choisissent avec les palettes
  if (S.settings.theme !== 'sombre') { S.settings.theme = 'sombre'; try { applySettings(); persist(); } catch (e) { /* ignoré */ } }
  if (S.settings.homeLayout) { delete S.settings.homeLayout; try { persist(); } catch (e) { /* ignoré */ } }   // ancienne disposition « Scène » retirée
  const PRESETS = [
    { id: 'violet', name: 'Violet', c: ['#7924db', '#2473db', '#db24a4'], dot: '#e7def9' },
    { id: 'ocean', name: 'Océan', c: ['#1f6fe0', '#12b5c9', '#4a3fd6'], dot: '#c9efff' },
    { id: 'sunset', name: 'Coucher de soleil', c: ['#ff5e62', '#ff9f43', '#c2348f'], dot: '#ffe3cf' },
    { id: 'rose', name: 'Bonbon', c: ['#ff4fa3', '#a855f7', '#ff7ac6'], dot: '#ffdcef' },
    { id: 'aurora', name: 'Aurore', c: ['#1fcf98', '#6b34c9', '#2a8cff'], dot: '#d6fff0' },
    { id: 'forest', name: 'Forêt', c: ['#1fa37a', '#2f6fd0', '#6bbf3a'], dot: '#dbf7e6' },
    { id: 'ember', name: 'Braise', c: ['#e0392b', '#8e1f5c', '#ff7a1a'], dot: '#ffd5bf' },
    { id: 'night', name: 'Nuit', c: ['#3a3f9f', '#1b2a6c', '#6a3a9f'], dot: '#c3c9ff' }
  ];
  const hexOk = (h) => /^#[0-9a-f]{6}$/i.test(String(h || ''));
  const toRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  // réglage enregistré : { id: 'violet' } ou { id: 'custom', c: [h1, h2, h3], dot: h }
  function cur() {
    const v = S.settings.bgPal;
    if (v && v.id === 'custom' && Array.isArray(v.c) && v.c.length === 3 && v.c.every(hexOk) && hexOk(v.dot)) return v;
    return PRESETS.find((p) => p.id === (v && v.id)) || PRESETS[0];
  }
  let ver = 0;
  // lu par wave.js à chaque changement : couleurs des 3 nappes du dégradé + couleur des points
  window.sonoraBgPal = () => { const p = cur(); return { v: ver, a: toRgb(p.c[0]), b: toRgb(p.c[1]), d: toRgb(p.c[2]), dot: toRgb(p.dot) }; };

  // fond de base de la fenêtre (sous le dégradé) : la 1re couleur, très assombrie
  const base = document.createElement('style'); document.head.appendChild(base);
  function apply(save) {
    const p = cur(), b = toHex(mix(toRgb(p.c[0]), [8, 4, 20], 0.84));
    // couleur des mots mis en avant (« Wave », « mixes »…) : une version claire de la 1re couleur
    const on = toHex(mix(toRgb(p.c[0]), [255, 255, 255], 0.28));   // icônes activées (Aléatoire, Répéter…) : la couleur choisie, un peu éclaircie pour rester lisible
    const hl = toHex(mix(toRgb(p.c[0]), [255, 255, 255], 0.6)), hlc = toHex(mix(toRgb(p.c[0]), [0, 0, 0], 0.25));
    base.textContent = `:root:not([data-theme="clair"]), :root:not([data-theme="clair"]) body { background: ${b} !important; }` +
      `:root:not([data-theme="clair"]) { --hl: ${hl} !important; --sx-on: ${on} !important; } :root[data-theme="clair"] { --hl: ${hlc} !important; }`;
    ver++;
    if (save) { try { persist(); } catch (e) { /* ignoré */ } }
  }
  apply(false);

  // ---------- panneau des réglages ----------
  const css = document.createElement('style');
  css.textContent = `
.bgp-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 4px 0 6px; }
.bgp-card { background: none; border: 0; padding: 0; cursor: pointer; color: var(--text); text-align: left; font-family: var(--disp); font-weight: 800; font-size: 13.5px; }
.bgp-sw { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: 14px; margin-bottom: 7px; overflow: hidden; border: 2px solid transparent; transition: border-color .15s, transform .15s; }
.bgp-sw::after { content: ""; position: absolute; inset: 0; background-image: radial-gradient(circle, var(--dot) 1.1px, transparent 1.6px); background-size: 9px 9px; opacity: .55;
  -webkit-mask: linear-gradient(160deg, transparent 30%, #000 50%, transparent 72%); mask: linear-gradient(160deg, transparent 30%, #000 50%, transparent 72%); }
.bgp-card:hover .bgp-sw { transform: translateY(-2px); } .bgp-card.on .bgp-sw { border-color: #fff; }
.bgp-card:focus-visible { outline: none; } .bgp-card:focus-visible .bgp-sw { border-color: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.25); }
.bgp-ck { position: absolute; right: 7px; top: 7px; z-index: 2; width: 22px; height: 22px; border-radius: 50%; background: #fff; color: #140a2c; display: none; place-items: center; }
.bgp-card.on .bgp-ck { display: grid; } .bgp-ck svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
.bgp-cols { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
.bgp-col { position: relative; width: 40px; height: 40px; border-radius: 50%; overflow: hidden; border: 2px solid rgba(255,255,255,.25); cursor: pointer; flex: none; }
.bgp-col:hover { border-color: #fff; }
.bgp-col input { position: absolute; inset: -8px; width: calc(100% + 16px); height: calc(100% + 16px); border: 0; padding: 0; cursor: pointer; background: none; }
.bgp-col.dot::after { content: ""; position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(circle, rgba(0,0,0,.35) 1.4px, transparent 2px); background-size: 7px 7px; }
.bgp-reset { height: 36px; padding: 0 14px; border-radius: 999px; font-family: var(--disp); font-weight: 800; font-size: 13.5px; color: var(--text); background: rgba(255,255,255,.08); }
.bgp-reset:hover { background: rgba(255,255,255,.16); }
@media (max-width: 760px) { .bgp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`;
  document.head.appendChild(css);
  const swBg = (c) => `radial-gradient(circle at 80% 20%, ${c[0]} 0%, transparent 62%), radial-gradient(circle at 18% 80%, ${c[1]} 0%, transparent 60%), radial-gradient(circle at 50% 50%, ${c[2]}aa 0%, transparent 55%), ${toHex(mix(toRgb(c[0]), [8, 4, 20], 0.84))}`;
  const CK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function html() {
    const p = cur(), custom = p.id === 'custom';
    const card = (q) => `<button class="bgp-card${!custom && q.id === p.id ? ' on' : ''}" data-bgp="${q.id}" aria-pressed="${!custom && q.id === p.id}"><span class="bgp-sw" style="background:${swBg(q.c)};--dot:${q.dot}"><span class="bgp-ck">${CK}</span></span>${q.name}</button>`;
    const col = (i, v, label) => `<label class="bgp-col${i === 'dot' ? ' dot' : ''}" title="${label}" style="background:${v}"><input type="color" data-bgc="${i}" value="${v}" aria-label="${label}"></label>`;
    return `<div class="stg-h">Couleurs du fond</div>` +
      `<div class="sr-d" style="margin:0 2px 12px">Le dégradé animé et les points derrière l’appli (accueil, Ma Wave, mix…).</div>` +
      `<div class="bgp-grid">${PRESETS.map(card).join('')}</div>` +
      `<div class="sgroup"><div class="srow"><div class="sr-tx"><div class="sr-t">Mes couleurs${custom ? ' ✓' : ''}</div><div class="sr-d">Choisis toi-même les trois couleurs du dégradé, puis celle des points.</div></div>` +
      `<div class="sr-c"><div class="bgp-cols">${col(0, p.c[0], 'Couleur 1')}${col(1, p.c[1], 'Couleur 2')}${col(2, p.c[2], 'Couleur 3')}${col('dot', p.dot, 'Couleur des points')}` +
      `${custom ? '<button class="bgp-reset" data-bgp="violet">Réinitialiser</button>' : ''}</div></div></div></div>`;
  }
  window.sonoraBgUI = { html };
  const repaint = () => { if (window.sonoraSettings && window.sonoraSettings.repaint) window.sonoraSettings.repaint(); };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bgp]'); if (!b) return;
    const q = PRESETS.find((x) => x.id === b.dataset.bgp); if (!q) return;
    S.settings.bgPal = { id: q.id }; apply(true); repaint();
  });
  // pendant qu'on bouge le curseur de couleur : aperçu en direct sans redessiner le panneau (sinon le sélecteur se fermerait)
  const fromInput = (inp) => {
    const p = cur(), c = p.c.slice(); let dot = p.dot; const v = inp.value; if (!hexOk(v)) return;
    if (inp.dataset.bgc === 'dot') dot = v; else c[+inp.dataset.bgc] = v;
    S.settings.bgPal = { id: 'custom', c, dot };
    const l = inp.closest('.bgp-col'); if (l) l.style.background = v;
    document.querySelectorAll('.bgp-card.on').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
  };
  document.addEventListener('input', (e) => { const inp = e.target.closest && e.target.closest('input[data-bgc]'); if (!inp) return; fromInput(inp); apply(false); });
  document.addEventListener('change', (e) => { const inp = e.target.closest && e.target.closest('input[data-bgc]'); if (!inp) return; fromInput(inp); apply(true); repaint(); });
})();
