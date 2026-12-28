// Sonora — 1) les petits messages deviennent des notifications en haut à droite (5 s, ou fermées avec la croix)
//          2) après une mise à jour : une page « Nouveautés » qui explique ce qui a changé (une seule fois par version)
(() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `
#toast { display: none !important; }
#sx-notifs { position: fixed; top: 64px; right: 18px; z-index: 9000; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; pointer-events: none; }
.sxn { pointer-events: auto; display: flex; align-items: center; gap: 12px; width: min(360px, calc(100vw - 36px)); padding: 10px 10px 10px 10px; border-radius: 18px;
  background: rgba(27, 27, 29, .86); border: 1px solid rgba(255, 255, 255, .1); color: #fff;
  -webkit-backdrop-filter: blur(26px) saturate(1.2); backdrop-filter: blur(26px) saturate(1.2); box-shadow: 0 24px 60px -18px rgba(0, 0, 0, .75);
  font-family: var(--font); font-weight: 700; font-size: 14px; line-height: 1.35; animation: sxnIn .32s cubic-bezier(.16, 1, .3, 1); }
.sxn.out { animation: sxnOut .22s ease-in forwards; }
@keyframes sxnIn { from { opacity: 0; transform: translateX(24px); } }
@keyframes sxnOut { to { opacity: 0; transform: translateX(24px); } }
.sxn i { width: 34px; height: 34px; border-radius: 11px; flex: none; display: grid; place-items: center; background: rgba(255, 255, 255, .08); color: #fff; }
.sxn i svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
.sxn.ok i { color: #6ee7a8; background: rgba(110, 231, 168, .12); } .sxn.err i { color: #ff7a93; background: rgba(255, 122, 147, .12); }
.sxn span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.sxn span small { display: block; margin-top: 2px; font-weight: 600; font-size: 12.5px; color: rgba(255, 255, 255, .6); }
.sxn i.pic { width: 40px; height: 40px; border-radius: 50%; background: #333 center / cover; font: 800 16px var(--font, system-ui); font-style: normal; color: #fff; }
.sxn.act { align-items: flex-start; } .sxn.act > button { margin-top: 2px; }
.sxn-acts { display: flex; gap: 6px; margin-top: 9px; font-style: normal; }
.sxn-acts b { height: 30px; padding: 0 14px; display: inline-flex; align-items: center; border-radius: 999px; font: 800 13px var(--disp, system-ui); background: rgba(255, 255, 255, .1); color: #fff; cursor: pointer; }
.sxn-acts b:hover { background: rgba(255, 255, 255, .18); } .sxn-acts b.main { background: #fff; color: #19191b; } .sxn-acts b.main:hover { background: #e9e9ea; }
.sxn-acts b:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.sxn button { width: 28px; height: 28px; flex: none; border-radius: 50%; display: grid; place-items: center; color: rgba(255, 255, 255, .7); background: transparent; }
.sxn button:hover { background: rgba(255, 255, 255, .12); color: #fff; }
.sxn button svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
[data-theme="clair"] .sxn { background: rgba(255, 255, 255, .75); color: #1a1030; border-color: rgba(0, 0, 0, .08); }
[data-theme="clair"] .sxn button { color: rgba(0, 0, 0, .55); }
@media (prefers-reduced-motion: reduce) { .sxn, .sxn.out { animation-duration: .01s; } }
/* notification « nouvelle version » : même style que les autres, rangée dans la même pile */
#sx-notifs #upd-notif { position: static !important; inset: auto !important; transform: none !important; margin: 0 !important; pointer-events: auto;
  display: flex; align-items: center; gap: 12px; width: min(400px, calc(100vw - 36px)); padding: 12px 10px 12px 12px; border-radius: 16px;
  background: rgba(27, 27, 29, .86) !important; border: 1px solid rgba(255, 255, 255, .1) !important; color: #fff !important; border-radius: 18px;
  -webkit-backdrop-filter: blur(26px) saturate(1.2) !important; backdrop-filter: blur(26px) saturate(1.2) !important;
  box-shadow: 0 24px 60px -18px rgba(0, 0, 0, .75) !important; animation: sxnIn .32s cubic-bezier(.16, 1, .3, 1); opacity: 1 !important; }
#sx-notifs #upd-notif.hidden { display: none !important; }
#upd-notif .upd-ic { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border-radius: 13px; background: rgba(255, 255, 255, .08) !important; color: #fff !important; }
#upd-notif .upd-ic svg { width: 20px; height: 20px; stroke-width: 2.4; }
#upd-notif .upd-tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
#upd-notif .upd-t { font-family: var(--disp); font-weight: 800; font-size: 15px; letter-spacing: -.2px; color: #fff; }
#upd-notif .upd-s { font-weight: 600; font-size: 13px; color: rgba(255, 255, 255, .6); }
#upd-notif .upd-bar { display: block; height: 4px; margin-top: 6px; border-radius: 4px; background: rgba(255, 255, 255, .12); overflow: hidden; }
#upd-notif .upd-bar u { display: block; height: 100%; border-radius: 4px; background: #fff; transition: width .3s; }
#upd-notif .upd-go { height: 36px; padding: 0 16px; border-radius: 999px; background: #fff !important; color: #19191b !important; font-family: var(--disp); font-weight: 800; font-size: 14px; flex: none; }
#upd-notif .upd-go.hidden { display: none; }
#upd-notif .upd-x { width: 28px; height: 28px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: 0 !important; color: rgba(255, 255, 255, .7); background: transparent !important; }
#upd-notif .upd-x::before { content: ""; width: 14px; height: 14px; background: currentColor;
  -webkit-mask: url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 6l12 12M18 6L6 18' stroke='black' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 6l12 12M18 6L6 18' stroke='black' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E") center / contain no-repeat; }
#upd-notif .upd-x:hover { background: rgba(255, 255, 255, .12) !important; color: #fff; }

/* ---- page Nouveautés ---- */
#sx-new { position: fixed; inset: 0; z-index: 360; display: grid; place-items: center; background: rgba(0, 0, 0, .5); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); animation: sxFade .2s ease-out; }
#sx-new.out { animation: sxFadeOut .18s ease-in forwards; }
@keyframes sxFade { from { opacity: 0; } } @keyframes sxFadeOut { to { opacity: 0; } }
.sxw { position: relative; width: min(580px, calc(100vw - 40px)); max-height: calc(100vh - 80px); overflow: auto; padding: 28px 28px 24px; border-radius: 24px;
  background: rgba(27, 27, 29, .84); border: 1px solid rgba(255, 255, 255, .1); color: var(--text, #fff);
  -webkit-backdrop-filter: blur(26px) saturate(1.2); backdrop-filter: blur(26px) saturate(1.2); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, .75);
  animation: sxPop .3s cubic-bezier(.16, 1, .3, 1); scrollbar-width: none; }
.sxw::-webkit-scrollbar { display: none; }
@keyframes sxPop { from { opacity: 0; transform: translateY(12px) scale(.97); } }
.sxw .k { font-family: var(--disp); font-weight: 800; font-size: 14px; color: rgba(255, 255, 255, .55); }
.sxw h2 { margin: 4px 0 8px; font-family: var(--disp); font-weight: 900; font-size: 40px; letter-spacing: -1.4px; line-height: 1; }
.sxw .why { margin: 0 0 20px; color: rgba(255, 255, 255, .72); font-weight: 600; font-size: 14.5px; line-height: 1.5; }
.sxw ul { list-style: none; margin: 0 0 22px; padding: 0; display: grid; gap: 8px; }
.sxw li { display: flex; gap: 14px; align-items: center; padding: 10px 12px; border-radius: 16px; background: rgba(255, 255, 255, .05); border: 1px solid rgba(255, 255, 255, .06); }
.sxw li em { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border-radius: 13px; font-style: normal; font-size: 21px; background: rgba(255, 255, 255, .08); }
.sxw li b { display: block; font-family: var(--disp); font-weight: 800; font-size: 15.5px; letter-spacing: -.2px; }
.sxw li span { display: block; margin-top: 2px; color: var(--muted, #bfbfc1); font-weight: 600; font-size: 13.5px; line-height: 1.4; }
.sxw .go { display: block; margin-left: auto; height: 46px; padding: 0 26px; border-radius: 999px; background: #fff; color: #19191b; font-family: var(--disp); font-weight: 800; font-size: 15.5px; }
.sxw .go:hover { transform: translateY(-1px); } .sxw .go:focus-visible { outline: 3px solid var(--hl, #d0d0d2); outline-offset: 3px; }
.sxw .x { position: absolute; top: 18px; right: 18px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .08); color: var(--text, #fff); }
.sxw .x:hover { background: rgba(255, 255, 255, .16); } .sxw .x svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
.ab-new { margin-top: 10px; }
`;
  document.head.appendChild(css);
  const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ICN = { ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', err: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>', '': '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>' };

  // ---------- notifications ----------
  const box = document.createElement('div'); box.id = 'sx-notifs'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
  document.body.appendChild(box);
  const kind = (m) => /impossible|introuvable|erreur|échec|refus|indisponible|expir|annul|aucun|pas de connexion/i.test(m) ? 'err'
    : /ajouté|importée?s?|enregistré|restauré|synchronisé|connecté|copié|exporté|terminé|créé|retiré|supprimé|envoyée?|épinglée?|débloqué|amis|modifié|atteint|nouveau rank/i.test(m) ? 'ok' : '';
  function dismiss(n) { if (!n || n.classList.contains('out')) return; clearTimeout(n._t); n.classList.add('out'); setTimeout(() => n.remove(), 230); }
  function arm(n) { clearTimeout(n._t); n._t = setTimeout(() => dismiss(n), n._time || 5000); }
  // opts (facultatif) : { pic: image ronde à la place de l'icône, sub: 2e ligne, actions: [{ label, fn, main }], time: durée en ms }
  function notify(msg, opts) {
    msg = String(msg == null ? '' : msg).trim(); if (!msg) return; opts = opts || {};
    const same = [...box.children].find((n) => !n.classList.contains('out') && n.dataset.m === msg);
    if (same) { arm(same); return; }                                   // même message répété : on prolonge celui qui est affiché
    const n = document.createElement('div'); n.className = 'sxn ' + (opts.kind != null ? opts.kind : kind(msg)) + (opts.actions ? ' act' : ''); n.dataset.m = msg; n._time = opts.time || 5000;
    const ic = opts.pic ? `<i class="pic" style="background-image:url('${esc(opts.pic)}')"></i>` : opts.ini ? `<i class="pic" style="background:${esc(opts.color || '#444')}">${esc(opts.ini)}</i>` : `<i>${ICN[opts.kind != null ? opts.kind : kind(msg)] || ICN['']}</i>`;
    n.innerHTML = `${ic}<span>${esc(msg)}${opts.sub ? `<small>${esc(opts.sub)}</small>` : ''}${opts.actions ? `<em class="sxn-acts">${opts.actions.map((a, k) => `<b role="button" tabindex="0" class="${a.main ? 'main' : ''}" data-k="${k}">${esc(a.label)}</b>`).join('')}</em>` : ''}</span><button type="button" title="Fermer" aria-label="Fermer la notification">${X}</button>`;
    n.querySelector('button').onclick = () => dismiss(n);
    n.querySelectorAll('.sxn-acts b').forEach((b) => { const go = () => { const a = opts.actions[+b.dataset.k]; dismiss(n); try { a.fn && a.fn(); } catch (e) { /* ignoré */ } }; b.onclick = go; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
    n.addEventListener('mouseenter', () => clearTimeout(n._t)); n.addEventListener('mouseleave', () => arm(n));   // pas de disparition pendant qu'on la lit
    box.appendChild(n); arm(n);
    const live = [...box.children].filter((x) => !x.classList.contains('out')); if (live.length > 4) dismiss(live[0]);
  }
  // la notification de mise à jour (updnotif.js) rejoint la pile, tout en haut
  const grabUpd = () => { const u = document.getElementById('upd-notif'); if (u && u.parentElement !== box) box.prepend(u); };
  new MutationObserver(grabUpd).observe(document.body, { childList: true }); grabUpd();
  try { toast = notify; } catch (e) { /* ignoré */ }
  window.toast = notify; window.sonoraNotify = notify;

  // ---------- page Nouveautés ----------
  const NOTES = {
    '1.1.7': {
      why: 'Ton profil devient vraiment le tien : bannière, typos, badges, rank et modules à placer où tu veux. Et tes amis voient tout ça chez eux.',
      items: [
        ['🖼️', 'Profil personnalisable', 'Bannière à recadrer et zoomer, bio, nom affiché et 28 typos au choix pour ton pseudo et ta bio.'],
        ['💎', 'Rank et badges', 'Monte du niveau 1 à 50 en écoutant (améthyste → diamant) et débloque 12 badges. Clique dessus pour voir où tu en es.'],
        ['🧩', 'Modules à glisser', 'Range tes modules en deux colonnes, cache ceux que tu veux. Nouveaux : son du moment, genres, carte du monde, heures d’écoute, phrase épinglée.'],
        ['📌', 'Épingle une phrase', 'Dans les paroles en plein écran, clique sur l’épingle à côté d’une ligne : elle s’affiche sur ton profil avec le son.'],
        ['👥', 'Amis', 'Recherche des vrais comptes avec leur photo, notification quand on te demande en ami, et ta compatibilité musicale avec eux.'],
        ['🔔', 'Nouveau style', 'Notifications, mise à jour et boutons du profil passent au gris sombre de Sonora.']
      ]
    },
    '1.1.6': {
      why: 'Un gros coup de neuf sur le design : l’accueil, le plein écran, les paroles, l’overlay et les pages d’artistes ont été revus.',
      items: [
        ['💿', 'Tes derniers sons à l’accueil', 'Les pochettes de tes titres récents en carrousel : clique pour les relancer, fais défiler avec les flèches ou la molette.'],
        ['🎤', 'Paroles mot par mot', 'Le plein écran suit la chanson mot par mot, avec un fond animé aux couleurs de la pochette. Tu peux aussi caler toi-même des paroles sans minutage.'],
        ['🪟', 'Nouvel overlay', 'Le mini lecteur a un fond qui bouge et la ligne de paroles qui défile en dessous (désactivable dans Paramètres › Overlay).'],
        ['🎨', 'Nouveau cadre et nouveaux boutons', 'Flèches retour / suivant en haut, volume en ligne, barres de son à la couleur de ton thème, bouton pour remonter en haut.'],
        ['👤', 'Pages d’artistes', 'Grande bannière, photo ronde et bouton « S’abonner » : tes artistes suivis arrivent dans ta bibliothèque.'],
        ['🔎', 'Recherche par catégories', 'Titres, artistes, albums, playlists et utilisateurs, avec un meilleur résultat en tête.']
      ]
    },
    '1.1.5': {
      why: 'Une correction importante : tes playlists et tes titres likés ne peuvent plus disparaître pendant une synchronisation. Et toutes les notifications passent au style de Sonora.',
      items: [
        ['🛟', 'Tes données protégées', 'Plus aucune perte pendant la synchro, et une sauvegarde chaque jour à restaurer dans Paramètres › Données.'],
        ['🔔', 'Nouvelles notifications', 'En haut à droite, en verre flou. Elles partent seules après 5 secondes ou avec la croix.'],
        ['⬇️', 'Mises à jour plus claires', 'La notification de nouvelle version suit le même style, et cette page t’explique ce qui change.'],
        ['🎨', 'Nouveau look', 'Thème violet avec fond animé, couleurs au choix dans Paramètres › Apparence.'],
        ['👤', 'Profil, amis et Ma musique', 'Tes tops, tes amis, et tes MP3 / FLAC hors ligne.']
      ]
    },
    '1.1.4': {
      why: 'Une correction importante : tes playlists et tes titres likés ne peuvent plus disparaître pendant une synchronisation. Et les petits messages de l’appli ont un nouveau look.',
      items: [
        ['🛟', 'Tes données protégées', 'Plus aucune perte pendant la synchro, et une sauvegarde chaque jour à restaurer dans Paramètres › Données.'],
        ['🔔', 'Nouvelles notifications', 'En haut à droite, elles partent seules après 5 secondes ou avec la croix.'],
        ['✨', 'Page Nouveautés', 'À chaque mise à jour, cette page t’explique ce qui a changé.'],
        ['🎨', 'Nouveau look', 'Thème violet avec fond animé, couleurs au choix dans Paramètres › Apparence.'],
        ['👤', 'Profil, amis et Ma musique', 'Tes tops, tes amis, et tes MP3 / FLAC hors ligne.']
      ]
    },
    '1.1.3': {
      why: 'Un gros coup de neuf sur le design, et une correction importante : tes playlists et tes titres likés ne peuvent plus disparaître pendant une synchronisation.',
      items: [
        ['🎨', 'Nouveau look', 'Thème violet avec un fond animé en pointillés. Choisis ses couleurs dans Paramètres › Apparence.'],
        ['🛟', 'Tes données protégées', 'Une sauvegarde chaque jour, à restaurer dans Paramètres › Données.'],
        ['👤', 'Ton profil', 'Tes tops artistes et titres, tes amis, et vos playlists à partager.'],
        ['➕', 'Tout à portée de clic', '+, ♥ et ⋯ partout, même dans le lecteur plein écran.'],
        ['📚', 'Ma musique', 'Écoute tes propres MP3 et FLAC, même sans connexion.'],
        ['📥', 'Import plus costaud', 'Plus de 1000 sons par lien, plus rapide, avec l’image de la playlist.'],
        ['🎮', 'Discord', 'Ton statut affiche le son en cours, comme Spotify.']
      ]
    }
  };
  // version vue, enregistrée seulement par l'appli installée (setup) : les essais avec « npm start » ne comptent pas
  const SEEN = 'sonora.seenVersion.pk';
  try { if (!localStorage.getItem(SEEN)) { const o = localStorage.getItem('sonora.seenVersion'); if (o && o !== '1.1.6') localStorage.setItem(SEEN, o); } } catch (e) { /* ignoré */ }
  let packed = true;
  let ver = '';
  function closeNew(save) {
    const o = document.getElementById('sx-new'); if (!o) return;
    if (save && ver && packed) { try { localStorage.setItem(SEEN, ver); } catch (e) { /* ignoré */ } }
    o.classList.add('out'); setTimeout(() => o.remove(), 190);
  }
  function openNew(v) {
    v = v || ver; const N = NOTES[v]; if (!N || document.getElementById('sx-new')) return false;
    const o = document.createElement('div'); o.id = 'sx-new'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'sx-new-t');
    o.innerHTML = `<div class="sxw"><button class="x" data-x title="Fermer" aria-label="Fermer">${X}</button><div class="k">Nouveautés</div><h2 id="sx-new-t">Sonora ${esc(v)}</h2>` +
      `<p class="why">${esc(N.why)}</p><ul>${N.items.map(([e, t, d]) => `<li><em aria-hidden="true">${e}</em><div><b>${esc(t)}</b><span>${esc(d)}</span></div></li>`).join('')}</ul>` +
      `<button class="go" data-x>C’est parti</button></div>`;
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-x]')) closeNew(true); });
    o.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeNew(true); } });
    document.body.appendChild(o); setTimeout(() => { const g = o.querySelector('.go'); if (g) g.focus(); }, 60);
    return true;
  }
  window.sonoraWhatsNew = openNew;
  (async () => {
    try { const i = window.api && window.api.appInfo ? await window.api.appInfo() : null; ver = (i && i.version) || ''; packed = !(i && i.packaged === false); } catch (e) { ver = ''; }
    if (!ver || !packed) return;   // pendant les essais (npm start), la page Nouveautés ne s'ouvre pas toute seule
    let seen = null; try { seen = localStorage.getItem(SEEN); } catch (e) { /* ignoré */ }
    const firstRun = !seen && !localStorage.getItem('sonora.profile');
    if (firstRun) { try { localStorage.setItem(SEEN, ver); } catch (e) { /* ignoré */ } return; }   // première installation : l'écran de bienvenue suffit
    if (seen === ver || !NOTES[ver]) return;   // pas de texte pour cette version : on ne la marque pas comme vue
    // on attend que l'écran de bienvenue / connexion soit fermé
    const tryOpen = (n) => { if (document.querySelector('.onb:not(.hidden), #onb:not(.hidden)') && n < 60) { setTimeout(() => tryOpen(n + 1), 2000); return; } openNew(ver); };
    setTimeout(() => tryOpen(0), 1600);
  })();
  // bouton « Voir les nouveautés » dans Paramètres › À propos
  let pend = false;
  new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; addBtn(); }); }).observe(document.body, { childList: true, subtree: true });
  function addBtn() {
    const ab = document.querySelector('.about'); if (!ab || ab.querySelector('.ab-new') || !NOTES[ver]) return;
    const b = document.createElement('button'); b.className = 'ab-btn ab-new'; b.textContent = 'Voir les nouveautés de la ' + ver; b.onclick = () => openNew(ver);
    const up = ab.querySelector('.ab-btn'); if (up) up.after(b); else ab.appendChild(b);
  }
})();
