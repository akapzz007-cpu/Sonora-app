// Sonora — thème « Mon Flow » : appli en noir profond, fond Mesh en dégradé (12 couleurs au choix dans
// Paramètres › Apparence), couleur d'accent assortie, pochettes de mix en trame de points dans la couleur du thème.
(() => {
  'use strict';
  if (typeof S === 'undefined') return;
  window.sonoraFlowOn = true;   // wave.js ne lance plus son ancien fond animé

  // stops du dégradé (du plus sombre au plus clair), accent, texte sur l'accent
  const PALS = [
    { id: 'rouge', name: 'Rouge', st: ['#1a0508', '#6a0f1a', '#d0302a', '#ff6a3a', '#ffc28a'], acc: '#ff4a3a', on: '#fff' },
    { id: 'braise', name: 'Braise', st: ['#1a0a04', '#6a2a0a', '#e0601a', '#ff9a3a', '#ffd8a0'], acc: '#ff7a2a', on: '#fff' },
    { id: 'or', name: 'Or', st: ['#140f04', '#5a400a', '#c8901a', '#f0c04a', '#fff0c0'], acc: '#f0b43a', on: '#08080a' },
    { id: 'rose', name: 'Rose', st: ['#1a0410', '#6a0f3a', '#e0246a', '#ff6a9a', '#ffc8dc'], acc: '#ff3d7f', on: '#fff' },
    { id: 'corail', name: 'Corail', st: ['#1a0806', '#7a2018', '#ff5a4a', '#ff9a7a', '#ffd8c8'], acc: '#ff6a55', on: '#fff' },
    { id: 'emeraude', name: 'Émeraude', st: ['#03140e', '#0a4a34', '#10a070', '#4ae0a8', '#c8ffe8'], acc: '#2ee6a0', on: '#08080a' },
    { id: 'acide', name: 'Acide', st: ['#0e1404', '#3a5a0a', '#8ad01a', '#c8ff4a', '#f0ffc8'], acc: '#b8ff3a', on: '#08080a' },
    { id: 'cyan', name: 'Cyan', st: ['#03121a', '#0a3a5a', '#10a0d0', '#5ae0ff', '#d0f6ff'], acc: '#3ad8ff', on: '#08080a' },
    { id: 'bleu', name: 'Bleu', st: ['#040a1e', '#0a1f6a', '#2a5aff', '#6a9aff', '#d0e0ff'], acc: '#4a7dff', on: '#fff' },
    { id: 'glace', name: 'Glace', st: ['#08080a', '#2a2e36', '#7a8496', '#c4ccda', '#ffffff'], acc: '#e8ecf2', on: '#0a0a0b' },
    { id: 'sunset', name: 'Sunset', st: ['#14040e', '#6a0f3a', '#e0302a', '#ff8a2a', '#ffd08a'], acc: '#ff5a3a', on: '#fff', t2: 'linear-gradient(90deg,#ff3d6a,#ffa03a)' },
    { id: 'aurore', name: 'Aurore', st: ['#020e14', '#0a4a4a', '#10b0a0', '#3a8aff', '#c0e8ff'], acc: '#2ee0c8', on: '#08080a', t2: 'linear-gradient(90deg,#2ee0c8,#4a8aff)' }
  ];
  const cur = () => PALS.find((p) => p.id === (S.settings && S.settings.flowPal)) || PALS[0];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  window.sonoraFlowPal = () => cur();   // la trame de l'accueil reprend les couleurs du fond

  // ---------- fond Mesh (calculé une fois par couleur, en petit, puis étiré : il est flou de toute façon) ----------
  const cache = {};
  function mesh(p) {
    if (cache[p.id]) return cache[p.id];
    const W = 480, H = 300, k = 1440 / W, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data, st = p.st.map(rgb);
    const fbm = (a, b, s) => { let v = 0, m = 1; for (let o = 0; o < 4; o++) { v += m * Math.sin(a * Math.pow(1.7, o) + s * o) * Math.cos(b * Math.pow(1.9, o) - s * o * 0.7); m *= 0.5; } return v; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const X = i * k, Y = j * k, a = X / 300, b = Y / 300, q = fbm(a, b, 1.3), r = fbm(a + q * 1.5, b + q * 1.2, 2.1);
      let t = Math.pow(Math.min(1, Math.max(0, 0.5 + 0.45 * r)), 1.3) * 4;
      const mk = Math.exp(-(Math.pow((X - 1150) / 620, 2) + Math.pow((Y - 170) / 430, 2)) * 1.6);
      const n = Math.min(3, Math.floor(t)), f = t - n, A = st[n], B = st[n + 1], o = (j * W + i) * 4;
      for (let ch = 0; ch < 3; ch++) { const base = [5, 5, 6][ch]; d[o + ch] = base + ((A[ch] + (B[ch] - A[ch]) * f) - base) * mk; }
      d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return (cache[p.id] = c.toDataURL('image/jpeg', 0.92));
  }
  const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";
  const bg = document.createElement('div'); bg.id = 'flow-bg'; bg.setAttribute('aria-hidden', 'true');
  bg.innerHTML = '<i class="fm"></i><i class="fv1"></i><i class="fv2"></i><i class="fg"></i>';
  document.body.prepend(bg);

  // ---------- style ----------
  const P = 'html:not(#zf1):not(#zf2)';   // priorité au-dessus des anciens thèmes
  const style = document.createElement('style'); style.id = 'flow-css'; document.head.appendChild(style);
  function apply(save) {
    const p = cur(), a = p.acc, on = p.on;
    bg.querySelector('.fm').style.backgroundImage = `url(${mesh(p)})`;
    const t2 = p.t2 ? `background:${p.t2} !important;-webkit-background-clip:text !important;background-clip:text !important;-webkit-text-fill-color:transparent !important;` : `color:${a} !important;-webkit-text-fill-color:${a} !important;background:none !important;`;
    style.textContent = `
#flow-bg{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:#050506}
#flow-bg i{position:absolute;inset:0}
#flow-bg .fm{background:center/100% 100% no-repeat}
#flow-bg .fv1{background:linear-gradient(90deg,rgba(5,5,6,.75) 0%,rgba(5,5,6,.25) 45%,rgba(5,5,6,0) 100%)}
#flow-bg .fv2{background:linear-gradient(180deg,rgba(5,5,6,0) 40%,rgba(5,5,6,.6) 72%,rgba(5,5,6,.9) 100%)}
#flow-bg .fg{background-image:${GRAIN};opacity:.05;mix-blend-mode:overlay}
canvas.wv-bg,#bg{display:none !important}
#app{position:relative;z-index:1}
${P},${P} body{background:#050506 !important}
${P}{--accent:${a} !important;--accent-text:${on} !important;--hl:${a} !important;--sx-on:${a} !important}
${P} #sidebar{background:transparent !important;border:0 !important;box-shadow:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}
${P} #player{background:rgba(8,8,9,.78) !important;border:0 !important;border-top:1px solid rgba(255,255,255,.06) !important;box-shadow:none !important;backdrop-filter:blur(24px) !important}
${P} #np-panel,${P} #queue-panel{background:rgba(10,10,11,.86) !important;border:1px solid rgba(255,255,255,.06) !important}
${P} #main{background:transparent !important;border:0 !important}
${P} .tb-search,${P} .pillg,${P} #wctl{background:#141416 !important;border:1px solid rgba(255,255,255,.07) !important;backdrop-filter:none !important}
${P} .search-pop{background:#141416 !important;border:1px solid rgba(255,255,255,.08) !important;backdrop-filter:none !important}
${P} #home-root .hm-tracks,${P} #main .tracks,${P} .rs-t{background:rgba(16,16,18,.72) !important;border:1px solid rgba(255,255,255,.05) !important}
${P} .hm-arrow{background:rgba(20,20,22,.88) !important;border:1px solid rgba(255,255,255,.08) !important}
${P} .hm-arrow:hover{background:rgba(40,40,44,.95) !important}
${P} .wv-t span{color:#f4f4f5 !important;-webkit-text-fill-color:#f4f4f5 !important;background:none !important}
${P} .wv-t b{${t2}}
${P} .hl{color:${a} !important;-webkit-text-fill-color:${a} !important;background:none !important}
${P} .hm-h h2{color:#f4f4f5 !important}
${P} .wv-play{background:${a} !important;color:${on} !important;box-shadow:0 10px 30px -12px ${a} !important}
${P} .wv-play svg{fill:${on} !important}
${P} .wv-cfg{background:rgba(255,255,255,.07) !important;border:0 !important}
${P} #btn-play{background:${a} !important;color:${on} !important}
${P} #btn-play svg{fill:${on} !important;color:${on} !important}
${P} .nav.active{color:${a} !important;background:rgba(255,255,255,.06) !important}
/* logo des titres likés : toujours le même, quelle que soit la couleur du thème */
${P} .nav .pl-cover.liked,${P} .lib-cover.liked,${P} .ph-cover.liked{background:linear-gradient(135deg,#4b2bff,#a78bfa) !important;color:#fff !important}
@font-face{font-family:Unbounded;src:url(fonts/unbounded-latin.woff2) format("woff2");font-weight:200 900;font-display:swap}
/* réglages */
.flp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:4px 0 6px}
.flp-card{background:none;border:0;padding:0;cursor:pointer;color:var(--text);text-align:left;font-family:var(--disp);font-weight:800;font-size:13.5px}
.flp-sw{position:relative;display:block;aspect-ratio:16/10;border-radius:14px;margin-bottom:7px;overflow:hidden;border:2px solid transparent;background:#050506 center/cover;transition:border-color .15s,transform .15s}
.flp-sw b{position:absolute;left:10px;bottom:8px;width:34%;height:9px;border-radius:5px}
.flp-card:hover .flp-sw{transform:translateY(-2px)} .flp-card.on .flp-sw{border-color:#fff}
.flp-card:focus-visible{outline:none} .flp-card:focus-visible .flp-sw{border-color:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.25)}
@media (max-width:760px){.flp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
    if (save) { try { persist(); } catch (e) { /* ignoré */ } }
  }
  apply(false);

  // ---------- Paramètres › Apparence ----------
  function html() {
    const p = cur();
    const card = (q) => `<button class="flp-card${q.id === p.id ? ' on' : ''}" data-flp="${q.id}" aria-pressed="${q.id === p.id}"><span class="flp-sw" style="background-image:url(${mesh(q)})"><b style="background:${q.acc}"></b></span>${q.name}</button>`;
    return `<div class="stg-h">Couleur du thème</div>` +
      `<div class="sr-d" style="margin:0 2px 12px">Le fond en dégradé, « Mon Flow », les boutons et les pochettes de mix prennent cette couleur.</div>` +
      `<div class="flp-grid">${PALS.map(card).join('')}</div>`;
  }
  window.sonoraBgUI = { html };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-flp]'); if (!b) return;
    S.settings.flowPal = b.dataset.flp; apply(true);
    document.querySelectorAll('.flp-card').forEach((c) => { const on = c.dataset.flp === b.dataset.flp; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  });
})();
