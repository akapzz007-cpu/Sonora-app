// Sonora — accessibilité, d'après l'audit du skill UI UX Pro Max :
// anneau de focus bien visible au clavier, et cartes (mixes, albums, artistes) utilisables avec Tab + Entrée.
(() => {
  'use strict';
  const st = document.createElement('style'); st.id = 'a11y-css';
  st.textContent = `
:focus-visible { outline: 2px solid var(--accent) !important; outline-offset: 2px; }
input:focus-visible, textarea:focus-visible { outline-offset: 0; }
[data-hm="mix"]:focus-visible, [data-lv]:focus-visible, [data-hm="apal"]:focus-visible { outline-offset: 4px; border-radius: 12px; }
[data-hm="mix"], [data-lv], [data-hm="apal"], [data-hm="hist"] { cursor: pointer; }`;
  document.head.appendChild(st);

  // les cartes sont des <div> cliquables : on les rend atteignables au clavier et annoncées comme boutons
  const SEL = '#main [data-hm="mix"], #main [data-lv="album"], #main [data-lv="artist"], #main [data-hm="apal"], #main [data-hm="hist"]';
  const label = (el) => { const t = el.querySelector('.hm-ct, .rs-n'), s = el.querySelector('.hm-cs, .rs-s'); return [t && t.textContent, s && s.textContent].filter(Boolean).join(', '); };
  function mark() {
    document.querySelectorAll(SEL).forEach((el) => {
      if (el.tabIndex >= 0 || el.closest('button')) return;
      el.tabIndex = 0; el.setAttribute('role', 'button');
      const l = label(el); if (l) el.setAttribute('aria-label', l);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target; if (!el || !el.matches || !el.matches(SEL)) return;
    e.preventDefault(); el.click();
  });
  const main = document.getElementById('main'); let pend = false;
  if (main) new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; mark(); }); }).observe(main, { childList: true, subtree: true });
  mark();
})();
