// Sonora — animations d'interface, d'après le skill Transitions.dev (jetons de mouvement + transitions menu, fenêtre, notification, j'aime).
// Le reste de l'appli continue d'afficher / masquer avec la classe .hidden : ce fichier intercepte ces changements pour animer
// l'ouverture et retarder le masquage le temps de l'animation de fermeture.
(() => {
  'use strict';
  const CSS = `
:root {
  --duration-stagger: 40ms; --duration-micro: 80ms; --duration-quick: 150ms; --duration-fast: 250ms;
  --duration-medium: 350ms; --duration-slow: 400ms; --duration-very-slow: 500ms;
  --ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1); --ease-in-out: ease-in-out; --ease-out: ease-out;
  --distance-micro: 4px; --distance-base: 8px; --distance-medium: 12px;
  --scale-large: 0.96; --scale-medium: 0.97; --scale-tiny: 0.99; --blur-small: 2px; --blur-medium: 3px;
  --dropdown-open-dur: 250ms; --dropdown-close-dur: 150ms; --dropdown-pre-scale: 0.97; --dropdown-closing-scale: 0.99; --dropdown-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --modal-open-dur: 250ms; --modal-close-dur: 150ms; --modal-scale: 0.96; --modal-scale-close: 0.96; --modal-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --toast-open: 350ms; --toast-close: 250ms; --toast-distance: 16px; --toast-blur: 2px; --toast-scale: 0.97; --toast-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --like-fill: 150ms; --like-pop: 350ms; --like-pop-ease: cubic-bezier(0.16, 1, 0.3, 1); --like-particle-dur: 600ms; --like-particle-dist: 20px; --like-particle-size: 2.5px; --like-ease: cubic-bezier(0.22, 1, 0.36, 1);
}
/* les anciennes animations d'apparition sont remplacées par celles-ci */
.modal .box, .set-win, .menu:not(.hidden) { animation: none !important; }

/* Menu (menu déroulant qui grandit depuis le point cliqué) */
.menu.t-dropdown { transform-origin: top left; transform: scale(var(--dropdown-pre-scale)); opacity: 0; pointer-events: none;
  transition: transform var(--dropdown-open-dur) var(--dropdown-ease), opacity var(--dropdown-open-dur) var(--dropdown-ease); will-change: transform, opacity; }
.menu.t-dropdown[data-origin="top-right"] { transform-origin: top right; }
.menu.t-dropdown[data-origin="bottom-left"] { transform-origin: bottom left; }
.menu.t-dropdown[data-origin="bottom-right"] { transform-origin: bottom right; }
.menu.t-dropdown.is-open { transform: scale(1); opacity: 1; pointer-events: auto; }
.menu.t-dropdown.is-closing { transform: scale(var(--dropdown-closing-scale)); opacity: 0; pointer-events: none;
  transition: transform var(--dropdown-close-dur) var(--dropdown-ease), opacity var(--dropdown-close-dur) var(--dropdown-ease); }

/* Fenêtres (fond qui s'assombrit + boîte qui grandit depuis le centre) */
.modal.t-mwrap { opacity: 0; transition: opacity var(--modal-close-dur) var(--modal-ease); }
.modal.t-mwrap.is-open { opacity: 1; transition: opacity var(--modal-open-dur) var(--modal-ease); }
.modal.t-mwrap .box, .modal.t-mwrap .set-win { transform-origin: center; transform: scale(var(--modal-scale)); opacity: 0;
  transition: transform var(--modal-open-dur) var(--modal-ease), opacity var(--modal-open-dur) var(--modal-ease); will-change: transform, opacity; }
.modal.t-mwrap.is-open .box, .modal.t-mwrap.is-open .set-win { transform: scale(1); opacity: 1; }
.modal.t-mwrap.is-closing .box, .modal.t-mwrap.is-closing .set-win { transform: scale(var(--modal-scale-close)); opacity: 0;
  transition: transform var(--modal-close-dur) var(--modal-ease), opacity var(--modal-close-dur) var(--modal-ease); }
.modal.t-mwrap.is-closing { pointer-events: none; }

/* Notification (monte depuis le bas, plus lente à l'arrivée qu'au départ) */
.toast.t-toast { transform: none; translate: -50% 0; }
.toast.t-toast { opacity: 0; transform: translateY(var(--toast-distance)) scale(var(--toast-scale)); filter: blur(var(--toast-blur)); will-change: transform, opacity, filter;
  transition: opacity var(--toast-close) var(--toast-ease), transform var(--toast-close) var(--toast-ease), filter var(--toast-close) var(--toast-ease); }
.toast.t-toast.is-open { opacity: 1; transform: translateY(0) scale(1); filter: blur(0);
  transition: opacity var(--toast-open) var(--toast-ease), transform var(--toast-open) var(--toast-ease), filter var(--toast-open) var(--toast-ease); }

/* J'aime : petit rebond + éclats (seulement quand on aime, pas quand on retire) */
#np-like { position: relative; }
#np-like.t-like-pop { animation: t-like-pop var(--like-pop) var(--like-pop-ease); }
@keyframes t-like-pop { 0% { transform: scale(1); } 30% { transform: scale(0.82); } 100% { transform: scale(1); } }
.t-like-particles { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; color: var(--accent); }
.t-like-particles i { position: absolute; left: calc(var(--like-particle-size) * var(--psize, 1) / -2); top: calc(var(--like-particle-size) * var(--psize, 1) / -2);
  width: calc(var(--like-particle-size) * var(--psize, 1)); height: calc(var(--like-particle-size) * var(--psize, 1)); border-radius: 50%; background: currentColor; opacity: 0; }
@keyframes t-like-burst {
  0% { opacity: 0; transform: translate(0, 0) scale(0.4); }
  20% { opacity: 1; transform: translate(calc(var(--px) * 0.25), calc(var(--py) * 0.25)) scale(1); }
  100% { opacity: 0; transform: translate(var(--px), var(--py)) scale(var(--p-end-scale, 0.6)); } }
.t-like-particles.is-bursting i { animation: t-like-burst var(--pdur, var(--like-particle-dur)) ease-out var(--pdelay, 0ms) forwards; }

/* Accueil : le titre « Ma Wave » et ses boutons montent en fondu, une seule fois au lancement */
.t-st { opacity: 0; transform: translateY(var(--distance-medium)); filter: blur(var(--blur-medium));
  animation: t-rise var(--duration-very-slow) var(--ease-smooth-out) forwards; animation-delay: calc(var(--i, 0) * 80ms); }
@keyframes t-rise { to { opacity: 1; transform: none; filter: blur(0); } }

@media (prefers-reduced-motion: reduce) {
  .menu.t-dropdown, .modal.t-mwrap, .modal.t-mwrap .box, .modal.t-mwrap .set-win, .toast.t-toast { transition: none !important; }
  #np-like.t-like-pop, .t-like-particles i, .t-st { animation: none !important; opacity: 1 !important; transform: none !important; filter: none !important; }
}`;
  const st = document.createElement('style'); st.id = 'motion-css'; st.textContent = CSS; document.head.appendChild(st);

  // ---------- ouverture / fermeture animées autour de .hidden ----------
  function animate(el, cls, closeMs, onOpen) {
    if (!el) return;
    el.classList.add(cls);
    let state = el.classList.contains('hidden') ? 'closed' : 'open', timer = 0, self = false;
    if (state === 'open') el.classList.add('is-open');
    const mine = (fn) => { self = true; fn(); };
    const open = () => {
      clearTimeout(timer); state = 'open';
      mine(() => { el.classList.remove('is-closing'); el.classList.remove('is-open'); });
      if (onOpen) onOpen(el);
      void el.offsetWidth;                                        // relance la transition depuis l'état de départ
      mine(() => el.classList.add('is-open'));
    };
    new MutationObserver((recs) => {
      if (self) { self = false; return; }                         // nos propres changements de classe
      for (const r of recs) {
        if (r.type === 'attributes') {
          const hidden = el.classList.contains('hidden');
          if (hidden && state === 'open') {
            state = 'closing';
            mine(() => { el.classList.remove('hidden'); el.classList.remove('is-open'); el.classList.add('is-closing'); });
            timer = setTimeout(() => { state = 'closed'; mine(() => { el.classList.add('hidden'); el.classList.remove('is-closing'); }); }, closeMs);
          } else if (hidden && state === 'closing') { clearTimeout(timer); state = 'closed'; mine(() => el.classList.remove('is-closing')); }
          else if (!hidden && state === 'closed') open();
        } else if (r.type === 'childList' && state === 'closing' && el.childNodes.length) open();   // rouvert pendant sa fermeture
      }
    }).observe(el, { attributes: true, attributeFilter: ['class'], childList: true });
  }
  const $ = (s) => document.querySelector(s);
  let lastPt = { x: 0, y: 0 };
  document.addEventListener('pointerdown', (e) => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  document.addEventListener('contextmenu', (e) => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  // le menu grandit depuis le coin le plus proche du clic
  animate($('#menu'), 't-dropdown', 150, (m) => requestAnimationFrame(() => {
    const r = m.getBoundingClientRect(), up = r.top < lastPt.y - 4, left = r.left < lastPt.x - 4;   // décalé à gauche / au-dessus du clic
    m.dataset.origin = (up ? 'bottom' : 'top') + '-' + (left ? 'right' : 'left');
  }));
  animate($('#modal'), 't-mwrap', 150);
  animate($('#settings-modal'), 't-mwrap', 150);
  animate($('#toast'), 't-toast', 250);

  // ---------- j'aime ----------
  const like = $('#np-like');
  if (like) {
    like.addEventListener('click', () => setTimeout(() => {
      if (!like.classList.contains('on')) return;                 // seulement quand on vient d'aimer
      like.classList.remove('t-like-pop'); void like.offsetWidth; like.classList.add('t-like-pop');
      let p = like.querySelector('.t-like-particles');
      if (!p) { p = document.createElement('span'); p.className = 't-like-particles'; p.innerHTML = '<i></i>'.repeat(8); }
      like.appendChild(p);                                        // le bouton est redessiné à chaque mise à jour : on le remet
      [...p.children].forEach((d, i) => {
        const a = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.5, dist = 20 * (0.7 + Math.random() * 0.6);
        d.style.setProperty('--px', (Math.cos(a) * dist).toFixed(1) + 'px'); d.style.setProperty('--py', (Math.sin(a) * dist).toFixed(1) + 'px');
        d.style.setProperty('--psize', (0.8 + Math.random() * 0.6).toFixed(2)); d.style.setProperty('--pdelay', Math.round(Math.random() * 40) + 'ms');
        d.style.setProperty('--pdur', Math.round(500 + Math.random() * 200) + 'ms');
      });
      p.classList.remove('is-bursting'); void p.offsetWidth; p.classList.add('is-bursting');
      setTimeout(() => { p.classList.remove('is-bursting'); like.classList.remove('t-like-pop'); }, 800);
    }, 0));
  }

  // ---------- entrée du titre de l'accueil (une fois par lancement) ----------
  // l'accueil est redessiné plusieurs fois pendant le chargement : chaque nouvelle copie reprend l'animation là où elle en était
  let t0 = 0;
  window.sonoraMotionIntro = (root) => {
    if (!root) return;
    const now = performance.now(); if (!t0) t0 = now;
    const el = now - t0; if (el > 1200) return;
    [...root.querySelectorAll('.wv-t span, .wv-t b, .wv-b')].forEach((e, i) => { e.style.animationDelay = (i * 80 - el) + 'ms'; e.classList.add('t-st'); });
  };
})();
