// Sonora : bouton volume avec curseur vertical (0 à 100 %), accessible partout dans la barre du bas.
// Survol ou clic sur le haut-parleur = le curseur s'ouvre ; molette = ±5 % ; clic sur l'icône = muet.
(() => {
  'use strict';
  const btn = document.getElementById('btn-mute'), vol = document.getElementById('volume');
  if (!btn || !vol || typeof audio === 'undefined') return;
  const pop = document.createElement('div'); pop.id = 'vol-pop'; pop.className = 'vol-pop hidden';
  pop.innerHTML = '<button class="vp-ic" title="Muet"></button><div class="vp-track" tabindex="0" role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="vp-fill"></div></div><div class="vp-pct">0%</div>';
  document.body.appendChild(pop);
  // curseur horizontal toujours visible à côté du haut-parleur (comme Liner)
  const hz = document.createElement('div'); hz.className = 'vh'; hz.innerHTML = '<div class="vh-track" tabindex="0" role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="vh-fill"></div><i class="vh-knob"></i></div>';
  btn.insertAdjacentElement('afterend', hz);
  const htr = hz.querySelector('.vh-track'), hfill = hz.querySelector('.vh-fill'), hknob = hz.querySelector('.vh-knob');
  const ic = pop.querySelector('.vp-ic'), track = pop.querySelector('.vp-track'), fillEl = pop.querySelector('.vp-fill'), pct = pop.querySelector('.vp-pct');
  // courbe naturelle : le pourcentage affiché suit ce qu'on entend. Le son réel = (pourcentage)², donc le bas du curseur
  // est beaucoup plus fin (10 % affiché = 1 % de puissance) et on peut vraiment mettre la musique tout bas.
  const toGain = (p) => (p / 100) * (p / 100), fromGain = (g) => Math.sqrt(Math.max(0, g)) * 100;
  const cur = () => (audio.muted ? 0 : Math.round(fromGain(audio.volume)));
  function paint() {
    const v = cur(); hfill.style.width = v + '%'; hknob.style.left = v + '%'; htr.setAttribute('aria-valuenow', v); htr.title = 'Volume : ' + v + ' %';
    fillEl.style.height = v + '%'; pct.textContent = v + '%'; track.setAttribute('aria-valuenow', v);
    const html = audio.muted || audio.volume === 0 ? I.volMute : audio.volume < 0.5 ? I.volLow : I.volHigh; if (ic.dataset.h !== html.length + '') { ic.innerHTML = html; ic.dataset.h = html.length + ''; }
  }
  function setVol(p) {
    p = Math.max(0, Math.min(100, Math.round(p)));
    if (p > 0 && audio.muted) { audio.muted = false; if (typeof ytReady !== 'undefined' && ytReady) ytPlayer.unMute(); }
    const g = toGain(p); audio.volume = g; vol.value = p;
    try { fill(vol); store('sonora.volume', g); sonoraVolIcon(); } catch (e) { /* ignoré */ }
    if (window.__rm) { try { window.__rm.cmd('vol', g); } catch (e) { /* ignoré */ } }
    if (typeof ytReady !== 'undefined' && ytReady) { try { ytPlayer.setVolume(p === 0 ? 0 : Math.max(1, Math.round(g * 100))); } catch (e) { /* ignoré */ } }
    paint();
  }
  const place = () => { const r = btn.getBoundingClientRect(); pop.style.left = Math.round(Math.max(8, Math.min(innerWidth - 72, r.left + r.width / 2 - 32))) + 'px'; pop.style.bottom = Math.round(innerHeight - r.top + 10) + 'px'; };
  let tOpen = 0, tClose = 0;
  const open = () => { clearTimeout(tClose); if (!pop.classList.contains('hidden')) return; paint(); place(); pop.classList.remove('hidden'); };
  const close = (d = 260) => { clearTimeout(tOpen); clearTimeout(tClose); tClose = setTimeout(() => { if (!drag) pop.classList.add('hidden'); }, d); };
  // (le curseur vertical au survol est remplacé par le curseur horizontal)
  btn.addEventListener('mouseleave', () => close()); pop.addEventListener('mouseenter', () => clearTimeout(tClose)); pop.addEventListener('mouseleave', () => close());
  btn.addEventListener('click', () => { setTimeout(paint, 0); });   // clic = muet           // le clic garde son rôle (muet) et ouvre aussi le curseur
  ic.addEventListener('click', () => { btn.click(); paint(); });
  const wheel = (e) => { e.preventDefault(); const c = cur(), st = c <= 10 && e.deltaY > 0 || c < 10 ? 1 : 5; setVol(c + (e.deltaY < 0 ? st : -st)); };   // pas de 1 % tout en bas
  btn.addEventListener('wheel', wheel, { passive: false }); hz.addEventListener('wheel', wheel, { passive: false }); pop.addEventListener('wheel', wheel, { passive: false });
  // curseur : glisser n'importe où sur la barre, de 0 % (bas) à 100 % (haut)
  let drag = false;
  const fromY = (y) => { const r = track.getBoundingClientRect(), p = (r.bottom - y) / r.height * 100; return p >= 98.5 ? 100 : p <= 0.8 ? 0 : Math.max(1, p); };   // seuls les tout derniers pixels collent à 100 % et 0 % : 1 %, 2 %, 3 %… sont possibles
  track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); setVol(fromY(e.clientY)); });
  track.addEventListener('pointermove', (e) => { if (drag) setVol(fromY(e.clientY)); });
  const end = () => { drag = false; close(900); }; track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  track.addEventListener('keydown', (e) => { const k = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 10, PageDown: -10 }[e.key]; if (k) { e.preventDefault(); setVol(cur() + k); } else if (e.key === 'Home') setVol(0); else if (e.key === 'End') setVol(100); });
  let hdrag = false;
  const fromX = (x) => { const r = htr.getBoundingClientRect(), p = (x - r.left) / r.width * 100; return p >= 98.5 ? 100 : p <= 0.8 ? 0 : Math.max(1, p); };
  htr.addEventListener('pointerdown', (e) => { hdrag = true; htr.setPointerCapture(e.pointerId); hz.classList.add('drag'); setVol(fromX(e.clientX)); });
  htr.addEventListener('pointermove', (e) => { if (hdrag) setVol(fromX(e.clientX)); });
  const hend = () => { hdrag = false; hz.classList.remove('drag'); }; htr.addEventListener('pointerup', hend); htr.addEventListener('pointercancel', hend);
  htr.addEventListener('keydown', (e) => { const k = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 10, PageDown: -10 }[e.key]; if (k) { e.preventDefault(); setVol(cur() + k); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.classList.add('hidden'); });
  audio.addEventListener('volumechange', paint); window.addEventListener('resize', () => { if (!pop.classList.contains('hidden')) place(); });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('#vol-pop') && !e.target.closest('#btn-mute')) pop.classList.add('hidden'); });
  vol.addEventListener('input', paint);
  paint();
})();
