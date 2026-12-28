// Cadre façon Liner : bord sombre autour de l'appli, contenu dans un panneau arrondi,
// barre de gauche et lecteur posés sur le cadre, icônes plus grandes, accueil plus épuré.
(() => {
  const P = 'html:not(#zf1):not(#zf2):not(#zf3)';
  const css = `
#app-frame{position:fixed;inset:0;z-index:0;pointer-events:none;background:#000;-webkit-mask-size:100% 100%;mask-size:100% 100%}
${P} #main{margin:0;scrollbar-width:none;border-radius:16px;overflow-x:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.055)}
${P} #main::-webkit-scrollbar{display:none !important;width:0 !important}
${P} #player{background:#070708 !important;border:0 !important;border-top:0 !important;border-radius:16px !important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.055) !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}
${P} #wctl,${P} #topbar .pillg{background:transparent !important;border:0 !important;box-shadow:none !important;gap:4px !important;height:30px !important;padding:0 !important}
/* boutons de fenêtre : petits, fermer en carré rouge arrondi serré autour de la croix (comme Liner) */
${P} #wctl button,${P} #topbar .pillg button{width:34px !important;height:28px !important;border-radius:7px !important;color:rgba(255,255,255,.78) !important}
${P} #wctl button svg,${P} #topbar .pillg button svg{width:19px !important;height:19px !important;stroke-width:1.8 !important}
${P} #wctl button:hover,${P} #topbar .pillg button:hover{background:rgba(255,255,255,.1) !important;color:#fff !important}
${P} #wctl .wc-x:hover,${P} #topbar .pillg .wc-x:hover{background:#e81123 !important;color:#fff !important}
/* plus de barre de recherche en haut : bande du haut réduite, la recherche apparaît seulement
   quand on clique sur la loupe à gauche (ou Ctrl+K), par-dessus le haut du panneau */
${P} #app,${P} body.np-open #app,${P} body.q-open #app{grid-template-rows:34px 1fr 76px !important;padding:2px 6px 6px 8px !important;row-gap:6px !important}
${P} #topbar{overflow:visible;align-items:center !important}
${P} #topbar #wctl{align-self:center}
/* fenêtre agrandie : Windows cache quelques pixels en haut d'une fenêtre sans bordure, on décale tout un peu */
${P} body.win-max #app{padding-top:8px !important}
${P} .tb-search{position:fixed !important;top:44px;left:calc(50% + 39px);transform:translate(-50%,-6px);z-index:60;width:min(640px,66vw) !important;height:42px !important;
  background:rgba(12,12,14,.88) !important;border:1px solid rgba(255,255,255,.12) !important;box-shadow:0 18px 50px rgba(0,0,0,.55) !important;
  -webkit-backdrop-filter:blur(24px) !important;backdrop-filter:blur(24px) !important;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
${P} #topbar{justify-content:flex-end !important;padding-right:8px !important}
${P} #topbar #wctl,${P} #topbar > .pillg{margin-left:auto !important}
${P} body.srch-on .tb-search{opacity:1;pointer-events:auto;transform:translate(-50%,0)}
${P} .tb-search:focus-within{border-color:rgba(255,255,255,.16) !important;box-shadow:0 18px 50px rgba(0,0,0,.55) !important;outline:none !important}
/* plus de contour de couleur autour des champs quand on clique dedans (toutes les couleurs de thème) */
${P} .tb-search input:focus,${P} .search-box:focus,${P} .lib-q:focus,${P} .plp-search:focus-within,${P} .set-q:focus-within{border-color:rgba(255,255,255,.22) !important;box-shadow:none !important;outline:none !important}

/* pochette du lecteur collée dans le coin du panneau, coins arrondis assortis (16 - 6 = 10 px) */
${P} #player{padding-left:6px !important}
${P} #np-art{border-radius:10px !important;overflow:hidden}
${P} #np-art img,${P} #np-art > *{border-radius:10px !important}

/* flèches précédent / suivant en haut à gauche (comme Liner), à la place du bouton « ← Bibliothèque » dans les pages */
${P} #topbar .pillg:has(> #nav-back){display:flex !important;position:absolute;left:4px;top:3px;gap:2px !important;height:28px !important;align-items:center;z-index:40;-webkit-app-region:no-drag !important}
${P} #topbar .pillg:has(> #nav-back) button{-webkit-app-region:no-drag !important}
${P} #sidebar .brand{padding-top:9px !important;height:auto !important;min-height:0 !important;padding-bottom:14px !important}
${P} #topbar .pillg:has(> #nav-back) button{width:30px !important;height:28px !important;color:rgba(255,255,255,.85) !important}
${P} #topbar .pillg:has(> #nav-back) button svg{width:17px !important;height:17px !important;stroke-width:2 !important}
${P} #topbar .pillg:has(> #nav-back) button:disabled{opacity:.3 !important;background:none !important}
${P} #main .row:has(> .btn.ghost.small[data-act="goto"][data-view="collection"]:only-child){display:none !important}
${P} #main .btn.ghost.small[data-act="goto"][data-view="collection"]{display:none !important}
/* plus aucun bouton « ← Retour / Accueil / Bibliothèque / Ma musique » dans les pages : les flèches du haut les remplacent */
${P} #main .btn.ghost.small[data-act="goto"],${P} #main [data-lv="back"],${P} #main .btn.ghost.small[data-lm="back"],${P} #main .sx-backrow{display:none !important}
${P} #main .row:has(> .btn.ghost.small[data-act="goto"]:only-child),${P} #main .row:has(> .btn.ghost.small[data-lm="back"]:only-child){display:none !important}

/* plus de bouton flottant « ← Accueil » ; à la place, un bouton en bas à droite pour remonter en haut */
#home-fab{display:none !important}
#to-top{position:fixed;z-index:35;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.09);background:rgba(18,18,20,.82);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);color:rgba(255,255,255,.85);box-shadow:0 10px 30px rgba(0,0,0,.45);opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .2s,transform .2s,background .15s;cursor:pointer;-webkit-app-region:no-drag}
#to-top.on{opacity:1;transform:none;pointer-events:auto}
#to-top:hover{background:rgba(34,34,38,.92);color:#fff}
#to-top svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}

/* droite du lecteur : sans le bouton paroles, volume horizontal, icônes alignées et régulières */
${P} #player .right{display:flex !important;align-items:center;justify-content:flex-end;gap:6px !important}
${P} #player .right #btn-lyrics{display:none !important}
${P} #btn-eq{order:1} ${P} #btn-queue{order:2} ${P} #btn-conn{order:3} ${P} #btn-view{order:4} ${P} #btn-mute{order:5} ${P} #player .right .vh{order:6} ${P} #btn-full{order:7;margin-left:6px}
${P} #player .right .icon-btn{width:34px !important;height:34px !important;border-radius:9px !important;display:grid !important;place-items:center;color:rgba(255,255,255,.78)}
${P} #player .right .icon-btn:hover{background:rgba(255,255,255,.08) !important;color:#fff}
${P} #player .right .icon-btn svg,${P} #player .right .icon-btn svg.i{width:19px !important;height:19px !important}
${P} #player .right .vh{width:110px;height:34px;display:flex;align-items:center;padding:0 6px 0 2px;cursor:pointer}
${P} .vh-track{position:relative;flex:1;height:4px;border-radius:6px;background:rgba(255,255,255,.16);outline:none;transition:height .15s,background .15s}
${P} .vh-fill{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:var(--accent)}
${P} .vh-knob{display:none}
${P} .vh:hover .vh-track,${P} .vh.drag .vh-track,${P} .vh-track:focus-visible{height:8px;background:rgba(255,255,255,.3)}

/* volume du plein écran (paroles / pochette) : même style que le volume du lecteur */
${P} #fs .fs-vrange{-webkit-appearance:none;appearance:none;height:16px;background:transparent;cursor:pointer}
${P} #fs .fs-vrange::-webkit-slider-runnable-track{height:4px;border-radius:6px;border:0;background:linear-gradient(to right,var(--accent) var(--fill,0%),rgba(255,255,255,.18) var(--fill,0%)) !important;transition:height .15s}
${P} #fs .fs-vrange:hover::-webkit-slider-runnable-track,${P} #fs .fs-vrange:active::-webkit-slider-runnable-track{height:8px;background:linear-gradient(to right,var(--accent) var(--fill,0%),rgba(255,255,255,.3) var(--fill,0%)) !important}
${P} #fs .fs-vrange::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:0 !important;height:0 !important;border:0 !important;box-shadow:none !important;background:transparent !important;opacity:0}

/* toutes les barres à glisser (progression du son, réglages, égaliseur) : même style que le volume
   remplissage couleur du thème, barre qui s'épaissit au survol, sans rond */
${P} input[type=range]{-webkit-appearance:none;appearance:none;background:transparent;cursor:pointer}
${P} input[type=range]::-webkit-slider-runnable-track{height:4px !important;border-radius:6px !important;border:0 !important;background:linear-gradient(to right,var(--accent) var(--fill,0%),rgba(255,255,255,.18) var(--fill,0%)) !important;transition:height .15s}
${P} input[type=range]:hover::-webkit-slider-runnable-track,${P} input[type=range]:active::-webkit-slider-runnable-track,${P} input[type=range]:focus-visible::-webkit-slider-runnable-track{height:8px !important;background:linear-gradient(to right,var(--accent) var(--fill,0%),rgba(255,255,255,.3) var(--fill,0%)) !important}
${P} input[type=range]::-webkit-slider-thumb{-webkit-appearance:none !important;appearance:none !important;width:0 !important;height:0 !important;border:0 !important;box-shadow:none !important;background:transparent !important;opacity:0 !important;margin:0 !important}
/* égaliseur : barres verticales */
${P} .eq-b input[type=range],${P} .eqs-b input[type=range]{-webkit-appearance:none !important;appearance:none !important;writing-mode:vertical-lr;direction:rtl;width:18px !important;accent-color:auto}
${P} .eq-b input[type=range]::-webkit-slider-runnable-track,${P} .eqs-b input[type=range]::-webkit-slider-runnable-track{height:100% !important;width:4px !important;margin:0 auto;background:linear-gradient(to top,var(--accent) var(--fill,50%),rgba(255,255,255,.18) var(--fill,50%)) !important;transition:width .15s}
${P} .eq-b input[type=range]:hover::-webkit-slider-runnable-track,${P} .eqs-b input[type=range]:hover::-webkit-slider-runnable-track,${P} .eq-b input[type=range]:active::-webkit-slider-runnable-track,${P} .eqs-b input[type=range]:active::-webkit-slider-runnable-track{height:100% !important;width:8px !important;background:linear-gradient(to top,var(--accent) var(--fill,50%),rgba(255,255,255,.3) var(--fill,50%)) !important}

/* page artiste : grande bannière qui se fond dans le noir, nom par-dessus, bouton S'abonner */
${P} #lv-page .art-hero{position:relative;display:block !important;margin:-22px -38px 0 -34px;height:min(540px,62vh);min-height:360px;overflow:hidden;border-radius:16px 16px 0 0;padding:0 !important;gap:0 !important}
${P} .art-hero .art-bg{position:absolute;inset:0;background:#111 center 20%/cover no-repeat}
${P} .art-hero .art-wall{position:absolute;inset:0;overflow:hidden;filter:brightness(.62) saturate(1.1)}
${P} .art-hero .art-wall.in{animation:awin .5s ease both}
@keyframes awin{from{opacity:0}to{opacity:1}}
${P} .art-hero .aw-t{display:flex;gap:4px;width:max-content;animation:awscroll 160s linear infinite;will-change:transform}
${P} .art-hero .aw-g{display:grid;grid-auto-flow:column;grid-template-rows:repeat(4,136px);grid-auto-columns:136px;gap:4px}
${P} .art-hero .aw-g i{display:block;background:#151515 center/cover;border-radius:2px}
@keyframes awscroll{from{transform:translateX(0)}to{transform:translateX(calc(-50% - 2px))}}
${P} .art-hero .art-fade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,7,8,.18) 0%,rgba(7,7,8,0) 18%,rgba(7,7,8,0) 34%,rgba(7,7,8,.45) 58%,rgba(7,7,8,.82) 78%,#070708 96%)}
${P} .art-hero .art-pic{display:none !important}
${P} .art-hero .art-txt{position:absolute;left:34px;right:34px;bottom:96px}
${P} .art-hero h1{font-size:clamp(48px,7.4vw,110px) !important;line-height:.95 !important;margin:0 0 10px !important;letter-spacing:-.02em;text-shadow:0 4px 30px rgba(0,0,0,.4)}
${P} .art-hero .mut{color:rgba(255,255,255,.86) !important;text-shadow:0 1px 10px rgba(0,0,0,.5)}
${P} .art-hero .art-row{position:absolute;left:34px;right:34px;bottom:92px;display:flex;align-items:center;gap:24px}
${P} .art-hero .art-row .art-txt{position:static !important;min-width:0}
${P} .art-hero .art-ava{flex:none;width:clamp(110px,11vw,160px);aspect-ratio:1;border-radius:50%;background:#222 center/cover no-repeat;box-shadow:0 10px 40px rgba(0,0,0,.5)}
${P} .art-hero .art-row h1{font-size:clamp(40px,5.6vw,84px) !important;margin:0 0 8px !important;display:flex;align-items:center;gap:.22em;flex-wrap:wrap}
${P} .art-hero .art-badge{display:inline-grid;width:.42em;height:.42em;color:#fff;flex:none}
${P} .art-hero .art-badge svg{width:100%;height:100%}
${P} .art-hero .art-row .mut{font-size:16px !important;margin-top:2px}
${P} .art-hero.has-banner .art-bg{background-position:center 40%}
/* recherche : meilleur résultat (artiste) en grand */
${P} .lv-top{display:flex;align-items:center;gap:18px;padding:14px 16px;margin:4px 0 10px;border-radius:14px;background:rgba(255,255,255,.045);cursor:pointer}
${P} .lv-top:hover{background:rgba(255,255,255,.08)}
${P} .lv-top-img{width:84px;height:84px;border-radius:50%;flex:none;background:#222 center/cover no-repeat}
${P} .lv-top-n{font-size:22px;font-weight:700;display:flex;align-items:center;gap:6px}
${P} .lv-top-n .vf{width:18px;height:18px}
${P} #lv-page .art-hero + .sx-acts{position:relative;z-index:2;margin-top:-80px !important;margin-bottom:22px}
${P} #main .sx-follow{border:1px solid rgba(255,255,255,.35) !important;background:transparent !important;color:#fff !important;padding:0 18px !important;font-weight:600}
${P} #main .sx-follow:hover{border-color:#fff !important}
${P} #main .sx-follow.on{border-color:var(--accent) !important;color:var(--accent) !important}
${P} .lib-cover.round{border-radius:50% !important}

/* accueil : trame de points animée */
${P} #main .wv .wv-cf{position:absolute;right:20px;top:-14px;width:640px;height:300px;z-index:1;perspective:1100px;outline:none}
${P} #main .wv .cf-stage{position:absolute;inset:0;transform-style:preserve-3d}
${P} #main .wv .cf-c{position:absolute;left:50%;top:50%;width:228px;height:228px;border-radius:12px;overflow:hidden;cursor:pointer;background:#111;
  box-shadow:0 26px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.06);transition:transform .7s cubic-bezier(.22,1,.3,1),opacity .45s,filter .3s;outline:none;user-select:none}
${P} #main .wv .cf-c.on{box-shadow:0 32px 72px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.1)}
${P} #main .wv .cf-c:not(.on){filter:brightness(.72)} ${P} #main .wv .cf-c:not(.on):hover{filter:brightness(.9)}
${P} #main .wv .cf-c:focus-visible{box-shadow:0 0 0 3px #fff}
${P} #main .wv .cf-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
${P} #main .wv .cf-shine{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;mix-blend-mode:soft-light;
  background:radial-gradient(circle at var(--mx,50%) var(--my,30%),rgba(255,255,255,.75),rgba(255,255,255,.18) 28%,transparent 58%),linear-gradient(115deg,transparent 30%,rgba(255,255,255,.22) 46%,transparent 60%)}
${P} #main .wv .cf-c:hover .cf-shine{opacity:1}
${P} #main .wv .cf-c.on:hover{box-shadow:0 34px 80px rgba(0,0,0,.72),0 0 0 1px rgba(255,255,255,.22),0 0 40px color-mix(in srgb,var(--accent) 30%,transparent)}

${P} #main .wv .cf-nav{position:absolute;top:50%;margin-top:-17px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:20;transition:background .15s,opacity .15s}
${P} #main .wv .cf-nav svg{width:16px;height:16px}
${P} #main .wv .cf-nav:hover{background:rgba(0,0,0,.8)} ${P} #main .wv .cf-nav:disabled{opacity:0;pointer-events:none}
${P} #main .wv .cf-prev{left:0} ${P} #main .wv .cf-next{right:0}
@media (max-width:1150px){${P} #main .wv .wv-cf{transform:scale(.82);transform-origin:right top}}
@media (max-width:950px){${P} #main .wv .wv-cf{display:none}}
${P} #main .wv .wv-ht{position:absolute;right:40px;top:10px;width:min(720px,58%);height:min(400px,135%);pointer-events:none;z-index:-1}
@media (max-width:900px){${P} #main .wv .wv-ht{opacity:.5;width:70%}}

/* barre de gauche : icônes plus grandes */
${P} #sidebar nav{gap:8px !important}
${P} #sidebar .nav{width:48px !important;height:48px !important;border-radius:14px !important}
${P} #sidebar .nav svg,${P} #sidebar .nav svg.i{width:27px !important;height:27px !important}
${P} #sidebar .nav .pl-cover{width:40px !important;height:40px !important;border-radius:9px !important}
${P} #sidebar .nav .pl-cover.liked svg.i{width:20px !important;height:20px !important}
${P} .ad-btn .pf-av.sm{width:40px !important;height:40px !important;font-size:16px !important}

/* lecteur : boutons plus grands, bouts arrondis, triangle de lecture centré */
${P} #player .icon-btn svg{stroke-linecap:round !important;stroke-linejoin:round !important}
${P} #btn-prev,${P} #btn-next{width:44px !important;height:44px !important}
${P} #btn-prev svg,${P} #btn-next svg{width:26px !important;height:26px !important}
${P} #btn-shuffle,${P} #btn-repeat{width:40px !important;height:40px !important;border-radius:12px !important}
${P} #btn-shuffle svg,${P} #btn-repeat svg{width:22px !important;height:22px !important}
${P} #btn-play{width:40px !important;height:40px !important;border-radius:50% !important;display:grid !important;place-items:center !important;padding:0 !important}
${P} #btn-play svg{width:19px !important;height:19px !important}
${P} #btn-play svg,${P} #btn-play svg.i{transform:none !important;margin:0 !important}
${P} #btn-prev svg *,${P} #btn-next svg *,${P} #btn-play svg *{stroke:currentColor !important;stroke-width:2.4px !important;stroke-linejoin:round !important;stroke-linecap:round !important;paint-order:stroke}

/* logo et mixes : couleur du thème choisi */
${P} #sidebar .logo,${P} #sidebar .logo svg{color:var(--accent) !important;fill:var(--accent) !important}
${P} #sidebar .logo svg *{fill:var(--accent) !important}
${P} .gxc{--mc:var(--accent) !important}
${P} .gxc .gx-t small{color:var(--accent) !important}

/* filtres de recherche avec icônes (Tout, Titres, Artistes, Albums, Playlists, Utilisateurs) */
${P} .lv-chips{display:flex;flex-wrap:wrap;gap:4px !important}
${P} .chip.lvc{display:inline-flex;align-items:center;gap:7px;padding:8px 11px;white-space:nowrap;border-radius:10px;background:transparent !important;color:rgba(255,255,255,.72) !important;font-weight:500;font-size:13.5px}
${P} .chip.lvc svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${P} .chip.lvc:hover{background:rgba(255,255,255,.06) !important;color:#fff !important;filter:none}
${P} .chip.lvc.on{background:rgba(255,255,255,.1) !important;color:#fff !important}

/* photo de l'artiste à gauche de son nom, dans le lecteur */
${P} #np-artist.has-aph{position:relative;padding-left:22px}
${P} #np-artist.has-aph::before{content:"";position:absolute;left:0;top:50%;width:16px;height:16px;margin-top:-8px;border-radius:50%;background:var(--aph) center/cover no-repeat}

/* pochettes en mosaïque (4 pochettes) : les cases avaient une hauteur nulle et la pochette restait vide */
${P} .pl-cover.mosaic,${P} .plp-cover.mosaic,${P} .ph-cover.mosaic,${P} .lib-cover.mosaic{display:grid !important;grid-template-columns:1fr 1fr !important;grid-template-rows:1fr 1fr !important}
${P} .pl-cover.mosaic > b,${P} .plp-cover.mosaic > i,${P} .ph-cover.mosaic > i,${P} .lib-cover.mosaic > i{display:block !important;width:100% !important;height:100% !important;min-width:0;min-height:0;background-size:cover !important;background-position:center !important}

/* fond : le dégradé animé seulement sur l'accueil ; ailleurs un fond noir assorti au lecteur */
#flow-bg{transition:opacity .35s}
${P} body:not(.v-home) #flow-bg{opacity:0}
${P} body:not(.v-home) #main{background-color:#070708 !important}
/* page d'une playlist : dégradé de la couleur du thème en haut, qui défile avec la page */
${P} body.v-playlist #main{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 42%,#070708) 0,color-mix(in srgb,var(--accent) 14%,#070708) 230px,#070708 430px) #070708 no-repeat !important;background-attachment:local !important}
/* barre de la playlist : boutons rectangulaires */
${P} .plp-bar{gap:10px !important;align-items:center}
${P} .plp-cta{display:inline-flex;align-items:center;gap:9px;height:38px;padding:0 20px 0 16px;border-radius:9px;background:var(--accent);color:var(--accent-text,#fff);font-weight:600;font-size:14px}
${P} .plp-cta svg{width:15px;height:15px;fill:currentColor}
${P} .plp-cta:hover{filter:brightness(1.08)}
${P} .plp-sq,${P} .plp-rect{display:inline-grid;place-items:center;height:38px;min-width:42px;padding:0 11px;border-radius:9px;background:rgba(255,255,255,.07);color:rgba(255,255,255,.88);border:0}
${P} .plp-rect{display:inline-flex;gap:8px;padding:0 15px;font-weight:500;font-size:13.5px;white-space:nowrap}
${P} .plp-sq svg,${P} .plp-rect svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${P} .plp-sq:hover,${P} .plp-rect:hover{background:rgba(255,255,255,.12);color:#fff}
${P} .plp-bar .plp-search{height:38px !important;border-radius:9px !important;background:rgba(255,255,255,.07) !important;border:0 !important;min-width:240px}

/* survol : plus de fond qui s'allume ni de bouton lecture, seule la pochette / l'icône s'éclaircit très légèrement */
${P} .lib-card:hover,${P} .card:hover,${P} .h-card:hover,${P} .lv-card:hover{background:transparent !important}
${P} .lib-play,${P} .h-play{display:none !important}
${P} .lib-grid:not(.list) .lib-card .lib-cover,${P} .hm-cover,${P} .hm-mixc,${P} .hm-dmc,${P} .gxc,${P} .card .cover,${P} .h-card .h-img,${P} .lv-card .lv-img{transition:filter .2s}
${P} .lib-card:hover .lib-cover,${P} .hm-album:hover .hm-cover,${P} .hm-artist:hover .hm-cover,${P} .hm-mix:hover .hm-mixc,${P} .hm-mix:hover .gxc,${P} .hm-dm:hover .hm-dmc,${P} .card:hover .cover,${P} .h-card:hover .h-img,${P} .lv-card:hover .lv-img{filter:brightness(1.1) !important;box-shadow:none !important;transform:none !important}
${P} .hm-dm:hover .hm-dmc::after,${P} .hm-mix:hover .hm-mixc::after{background:transparent !important}

/* accueil façon Liner */
${P} .hm-h h2{font-weight:650 !important;letter-spacing:-.01em}
${P} #home-root .hm-tracks{background:none !important;border:0 !important;padding:0 !important;gap:2px 22px !important;box-shadow:none !important}
${P} #home-root .hm-trow{padding:7px 8px !important;border-radius:10px !important}
${P} #home-root .hm-trow:hover,${P} #home-root .hm-trow.sel{background:rgba(255,255,255,.055) !important}
${P} #home-root .hm-img{width:50px !important;height:50px !important;border-radius:7px !important}
${P} #home-root .hm-t{font-weight:500 !important;font-size:15.5px !important;color:#f4f4f5}
${P} #home-root .hm-s{font-size:14px !important;color:rgba(255,255,255,.5) !important}
${P} #home-root .hm-trow .t-add{display:none !important}
${P} #home-root .hm-d{color:rgba(255,255,255,.55)}
${P} #home-root .hm-cover{border-radius:9px !important}
${P} #home-root .hm-ct{font-weight:500 !important;font-size:15px !important;color:#f4f4f5}
${P} #home-root .hm-cs{font-size:13.5px !important;color:rgba(255,255,255,.48) !important}
`;
  const st = document.createElement('style'); st.id = 'sonora-frame'; st.textContent = css; document.head.appendChild(st);

  const fr = document.createElement('div'); fr.id = 'app-frame'; fr.setAttribute('aria-hidden', 'true');
  const place = () => { const app = document.getElementById('app'); if (app && fr.parentNode !== document.body) document.body.insertBefore(fr, app); };

  const R = 16;
  const rr = (b) => { const r = Math.min(R, b.width / 2, b.height / 2), { left: x, top: y, right: X, bottom: Y } = b;
    return `M${x + r},${y}H${X - r}A${r},${r} 0 0 1 ${X},${y + r}V${Y - r}A${r},${r} 0 0 1 ${X - r},${Y}H${x + r}A${r},${r} 0 0 1 ${x},${Y - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`; };
  let raf = 0;
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      place();
      const W = innerWidth, H = innerHeight, m = document.getElementById('main');
      if (!m) return;
      let d = `M0,0H${W}V${H}H0Z`;
      const b = m.getBoundingClientRect(); if (b.width > 0 && b.height > 0) d += ' ' + rr(b);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path fill-rule="evenodd" d="${d}"/></svg>`;
      const u = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      fr.style.webkitMaskImage = u; fr.style.maskImage = u;
    });
  }
  // recherche : s'affiche quand le champ prend le focus (loupe de gauche, Ctrl+K), se range quand on en sort
  document.addEventListener('focusin', (e) => { if (e.target && e.target.id === 'search-input') document.body.classList.add('srch-on'); });
  document.addEventListener('focusout', (e) => {
    if (!e.target || e.target.id !== 'search-input') return;
    setTimeout(() => {
      const box = document.querySelector('.tb-search'), pop = document.getElementById('search-pop');
      if ((box && box.contains(document.activeElement)) || (pop && pop.matches(':hover'))) return;
      document.body.classList.remove('srch-on');
    }, 180);
  });
  // clic n'importe où ailleurs, ou menu de résultats refermé (résultat choisi) : la recherche se range
  const srchOff = () => { const i = document.getElementById('search-input'); if (i && document.activeElement === i) i.blur(); document.body.classList.remove('srch-on'); };
  document.addEventListener('mousedown', (e) => { if (!document.body.classList.contains('srch-on')) return; if (e.target.closest('.tb-search, #search-pop, #nav-search, .menu, #menu')) return; srchOff(); }, true);
  const watchPop = () => { const pop = document.getElementById('search-pop'); if (!pop) return; new MutationObserver(() => { if (pop.classList.contains('hidden') && document.activeElement !== document.getElementById('search-input')) document.body.classList.remove('srch-on'); }).observe(pop, { attributes: true, attributeFilter: ['class'] }); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('srch-on')) { const i = document.getElementById('search-input'); if (i) i.blur(); document.body.classList.remove('srch-on'); } });
  // photo de l'artiste dans le lecteur
  let aphName = '';
  function aph() {
    const a = document.getElementById('np-artist'); if (!a) return;
    const name = (a.textContent || '').trim(), main = name.split(/\s*(?:,|&|feat\.?|ft\.?|x)\s+/i)[0];
    if (name === aphName) return; aphName = name;
    a.classList.remove('has-aph'); a.style.removeProperty('--aph');
    if (main) { a.dataset.aopen = main; a.title = 'Voir ' + main; a.style.cursor = 'pointer'; } else { delete a.dataset.aopen; a.title = ''; }   // clic sur l'artiste : sa page
    if (!main || !window.dzArtist) return;
    window.dzArtist(main).then((u) => { if (u && aphName === name) { a.style.setProperty('--aph', `url("${String(u).replace(/"/g, '%22')}")`); a.classList.add('has-aph'); } }).catch(() => {});
  }
  // classe de la page affichée (accueil, bibliothèque, playlist…) sur <body>
  let lastV = '';
  function markView() { const v = (typeof S !== 'undefined' && S && S.view) || 'home'; if (v === lastV) return; if (lastV) document.body.classList.remove('v-' + lastV); document.body.classList.add('v-' + v); lastV = v; }
  // bouton « remonter en haut »
  function toTop() {
    const m = document.getElementById('main'); if (!m) return;
    const b = document.createElement('button'); b.id = 'to-top'; b.type = 'button'; b.title = 'Remonter en haut'; b.setAttribute('aria-label', 'Remonter en haut');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    document.body.appendChild(b);
    let t = 0;
    const upd = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => {
      const r = m.getBoundingClientRect(); b.style.left = Math.round(r.right - 58) + 'px'; b.style.top = Math.round(r.bottom - 58) + 'px';
      b.classList.toggle('on', m.scrollTop > 400);
    }); };
    m.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd);
    new MutationObserver(upd).observe(m, { childList: true }); if (window.ResizeObserver) new ResizeObserver(upd).observe(m);
    b.addEventListener('click', () => { m.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
    upd();
  }
  // triangle de lecture vraiment centré dans le rond : on décale le cadre de dessin du triangle (le symbole pause, lui, est déjà centré)
  function centerPlay() {
    const b = document.getElementById('btn-play'); if (!b) return;
    const fix = () => { const sv = b.querySelector('svg'), pa = sv && sv.querySelector('path'); if (!sv || !pa) return; const vb = /^M8\.2/.test(pa.getAttribute('d') || '') ? '3.3 0 24 24' : '0 0 24 24'; if (sv.getAttribute('viewBox') !== vb) sv.setAttribute('viewBox', vb); };
    new MutationObserver(fix).observe(b, { childList: true, subtree: true }); fix();
  }
  // remplissage des barres à glisser (certaines, comme l'égaliseur, ne le calculaient pas)
  const setFill = (el) => { const mn = +el.min || 0, mx = el.max === '' ? 100 : +el.max, v = +el.value; el.style.setProperty('--fill', (mx > mn ? (v - mn) / (mx - mn) * 100 : 0) + '%'); };
  document.addEventListener('input', (e) => { if (e.target && e.target.type === 'range') setFill(e.target); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#eq-pop, .eqs-pre, .eq-presets, .eq-reset, .set-modal')) setTimeout(() => scanFill(), 40); }, true);
  let fRaf = 0; const scanFill = () => { cancelAnimationFrame(fRaf); fRaf = requestAnimationFrame(() => document.querySelectorAll('.eq-b input[type=range], .eqs-b input[type=range], .set-row input[type=range]').forEach(setFill)); };
  document.addEventListener('click', (e) => { const nb = e.target.closest && e.target.closest('#nav-back'); if (!nb) return; const lm = document.querySelector('#main [data-lm="back"]'); if (lm) { e.preventDefault(); e.stopImmediatePropagation(); lm.click(); } }, true);
  // bouton plein écran (en bas à droite) : ouvre / ferme le lecteur plein écran avec les paroles
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#btn-full'); if (!b || !window.sonoraFS) return;
    e.preventDefault();
    const fs = document.getElementById('fs');
    if (fs && !fs.classList.contains('hidden')) window.sonoraFS.close(); else window.sonoraFS.open('lyrics');
  });
  { const A = window.api || {}, setM = (v) => { document.body.classList.toggle('win-max', !!v); draw(); };
    if (A.winIsMax) A.winIsMax().then(setM).catch(() => {}); if (A.onWinState) A.onWinState(setM); }
  // ---------- accueil : trame de points animée en haut à droite de « Mon Flow », à la couleur du thème ----------
  const HT = { cv: null, raf: 0, last: 0, t: 0, col: [255, 74, 58], colAt: 0 };
  const ssm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  function htField(u, v, t) {
    const r = Math.hypot(u, v), a = Math.atan2(v, u);
    const ring = Math.abs(r - (0.38 + 0.16 * Math.sin(t * 0.9))) - 0.16;
    const wave = Math.sin(u * 5.5 + Math.sin(v * 2.2 + t * 0.8) * 1.6 + t * 1.3) * 0.5 + v * 0.15;
    const bars = Math.sin(u * 9 - t * 1.6);
    const blob = Math.hypot(u - 0.35 * Math.sin(t * 0.7), v - 0.25 * Math.cos(t * 0.9)) - 0.28 + 0.06 * Math.sin(a * 3 + t * 2);
    const cyc = t * 0.25; let w0 = 0, w1 = 0, w2 = 0, w3 = 0;
    w0 = Math.max(0, Math.cos(cyc)) ** 2; w1 = Math.max(0, Math.cos(cyc - Math.PI / 2)) ** 2; w2 = Math.max(0, Math.cos(cyc - Math.PI)) ** 2; w3 = Math.max(0, Math.cos(cyc - 3 * Math.PI / 2)) ** 2;
    const d = (w0 * (-ring * 6) + w1 * (wave * 1.6 - 0.4) + w2 * (bars * 1.2 - 0.5) + w3 * (-blob * 5)) / (w0 + w1 + w2 + w3 || 1);
    return ssm(-0.15, 0.55, d);
  }
  // couleur « pétante » : on pousse la saturation au maximum en gardant la même clarté (pas de blanc ajouté)
  function htPop(c) {
    const mx = Math.max(...c), mn = Math.min(...c), g = (mx + mn) / 2; if (mx - mn < 8) return c;
    let k = 1.9; for (let i = 0; i < 3; i++) { const d = c[i] - g; if (d > 0) k = Math.min(k, (255 - g) / d); else if (d < 0) k = Math.min(k, g / -d); }
    return c.map((v) => Math.round(g + (v - g) * k));
  }
  // couleur d'un point : les teintes du fond, en vif
  function htCol(u, v, e, t) {
    let col;
    if (HT.pal) { const L = HT.pal, w = 0.5 + 0.5 * Math.sin(u * 2.2 + v * 1.6 + t * 0.35), q = Math.min(1, (1 - e) * 1.3);
      const A = L[1].map((c, i) => c + (L[2][i] - c) * w); col = A.map((c, i) => Math.round(L[0][i] + (c - L[0][i]) * (0.35 + 0.65 * q))); }
    else col = htPop(HT.col);
    return `rgb(${col[0]},${col[1]},${col[2]})`;
  }
  function htColor() {
    const now = performance.now(); if (now - HT.colAt < 1000) return; HT.colAt = now;
    try { const fp = window.sonoraFlowPal && window.sonoraFlowPal(); if (fp && fp.st) { HT.pal = [fp.st[1], fp.st[2], fp.st[3]].map((h) => htPop([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))); } } catch (e) { HT.pal = null; }
    try { const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); const k = document.createElement('canvas').getContext('2d'); k.fillStyle = '#ff4a3a'; k.fillStyle = v || '#ff4a3a'; const h = k.fillStyle; if (/^#[0-9a-f]{6}$/i.test(h)) HT.col = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); } catch (e) { /* ignoré */ }
  }
  function htDraw() {
    const cv = HT.cv, x = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr); if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    x.clearRect(0, 0, W, H); htColor();
    // voile sombre doux derrière la trame (ovale, qui s'efface bien avant les bords du dessin) : les points ressortent sans être trop clairs
    { x.save(); x.translate(W * .5, H * .5); x.scale(1, (H * .5) / (W * .5)); const g = x.createRadialGradient(0, 0, 0, 0, 0, W * .5);
      g.addColorStop(0, 'rgba(4,4,5,.5)'); g.addColorStop(.55, 'rgba(4,4,5,.42)'); g.addColorStop(1, 'rgba(4,4,5,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, W * .5, 0, 6.2832); x.fill(); x.restore(); }
    x.font = `700 ${Math.round(7 * dpr * 1.1)}px ui-monospace, Consolas, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const C = HT.col, cell = 7 * dpr, cx = W * .5, cy = H * .5, rx = W * .46, ry = H * .42, t = HT.t;
    for (let py = cell / 2, row = 0; py < H; py += cell, row++) {
      for (let px = cell / 2; px < W; px += cell) {   // grille droite : de vrais points ronds, bien séparés
        const u = (px - cx) / rx, v = (py - cy) / ry, an = Math.atan2(v, u);
        // contour qui ondule doucement (les bords bougent aussi)
        const e = Math.hypot(u, v) * (1 + 0.09 * Math.sin(an * 3 + t * 0.8) + 0.06 * Math.sin(an * 5 - t * 1.1) + 0.04 * Math.sin(an * 2 + t * 0.5)), m = 1; if (e >= 1) continue;
        // comme l'animation de référence : rien n'est au hasard. Chaque case a une « densité » (1 = plein, 0 = vide) et son signe
        // dépend de ce niveau, dans un ordre fixe : point plein → 1 → 0 → x → astérisque → vide. Les signes forment donc des bandes
        // bien rangées le long de chaque bord, qui avancent avec la forme quand elle bouge.
        const fv = ssm(0.25, 0.75, htField(u * 0.5, v * 0.5, t));   // bord plus net : 4–5 cases de signes, pas de grandes zones floues
        // les signes ne viennent que des formes intérieures ; le bord extérieur, lui, s'efface en douceur (pas de contour visible)
        const s = 1 - fv, mo = 1 - ssm(0.5, 1.0, e);
        if (s < 0.14 || mo < 0.02) continue;
        // bord extérieur façon Liner : tramage ordonné (matrice de Bayer 4×4). Plus on s'éloigne, moins il y a de points allumés,
        // dans un motif régulier (un sur deux, puis un sur quatre…) : pas de hasard, pas de contour, la forme reste nette au centre
        const col = Math.round((px - cell / 2) / cell), BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        if (mo < 0.98 && mo * 1.05 < (BY[(row & 3) * 4 + (col & 3)] + 0.5) / 16) continue;
        const C2 = htCol(u, v, e, t); x.fillStyle = C2; x.strokeStyle = C2; x.globalAlpha = (s > 0.72 ? 1 : 0.55 + 0.45 * ((s - 0.14) / 0.58)) * (0.55 + 0.45 * mo);
        if (s > 0.72) { x.beginPath(); x.arc(px, py, cell * 0.4 * (0.7 + 0.3 * mo), 0, 6.2832); x.fill(); }
        else if (s > 0.58) x.fillText('1', px, py + 0.5 * dpr);
        else if (s > 0.44) x.fillText('0', px, py + 0.5 * dpr);
        else if (s > 0.29) { const k = cell * 0.26; x.lineWidth = Math.max(1, cell * 0.14); x.lineCap = 'round';
          x.beginPath(); x.moveTo(px - k, py - k); x.lineTo(px + k, py + k); x.moveTo(px + k, py - k); x.lineTo(px - k, py + k); x.stroke(); }
        else { const k = cell * 0.38, d = k * 0.7071; x.lineWidth = Math.max(1, cell * 0.12); x.lineCap = 'round';   // astérisque dessiné (8 branches)
          x.beginPath(); x.moveTo(px - k, py); x.lineTo(px + k, py); x.moveTo(px, py - k); x.lineTo(px, py + k);
          x.moveTo(px - d, py - d); x.lineTo(px + d, py + d); x.moveTo(px + d, py - d); x.lineTo(px - d, py + d); x.stroke(); }
      }
    }
    x.globalAlpha = 1;
  }
  function htLoop(now) {
    HT.raf = 0;
    if (!HT.cv || !HT.cv.isConnected || document.hidden) return;
    HT.raf = requestAnimationFrame(htLoop);
    if (now - HT.last < 33) return;                                    // 30 images/s
    const dt = HT.last ? Math.min(100, now - HT.last) : 0; HT.last = now;
    HT.t += dt / 1000;   // (pas d'arrêt avec « réduire les animations » de Windows : sinon la trame reste figée)
    htDraw();
  }
  // ---------- haut de l'accueil : carrousel des titres récemment écoutés (carte du milieu en grand, les autres inclinées) ----------
  const CF = { key: '', cur: 0, list: [], wheelAt: 0, pos: {} };   // pos : dernière place de chaque pochette (même si l'accueil a été redessiné)
  const fesc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHEV = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function cfLayout(box) {
    box.querySelectorAll('.cf-c').forEach((c) => {
      const n = CF.list.length; let d = +c.dataset.k - CF.cur;
      if (n > 2) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; }   // en boucle : après le dernier, on revient au premier
      const a = Math.abs(d), sg = Math.sign(d);
      // une pochette qui passe d'un bout à l'autre ne traverse pas l'écran : elle disparaît et réapparaît de l'autre côté
      if (c._d !== undefined && Math.abs(d - c._d) > 2) { c.style.transition = 'none'; c.style.opacity = '0'; c.style.transform = cfT(d, c.dataset.id); void c.offsetWidth; c.style.transition = ''; }
      c._d = d;
      c.style.transform = cfT(d, c.dataset.id); CF.pos[c.dataset.id] = { tf: c.style.transform, op: a > 2 ? '0' : a === 2 ? '.75' : '1' };
      c.style.zIndex = String(10 - a); c.style.opacity = a > 2 ? '0' : a === 2 ? '.75' : '1';
      c.style.pointerEvents = a > 2 ? 'none' : ''; c.classList.toggle('on', a === 0); c.tabIndex = a === 0 ? 0 : -1;
      c.setAttribute('aria-hidden', a > 2 ? 'true' : 'false');
    });
    const pv = box.querySelector('.cf-prev'), nx = box.querySelector('.cf-next'), one = CF.list.length < 2;
    if (pv) pv.disabled = one; if (nx) nx.disabled = one;
  }
  // un peu de désordre : chaque pochette a sa petite inclinaison et son décalage, toujours les mêmes pour un même titre
  const cfJit = (id) => { let h = 2166136261; for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } const r = (n) => (((h >>> (n * 5)) & 1023) / 1023) * 2 - 1; return { r: r(0), y: r(1), x: r(2) }; };
  function cfT(d, id) {
    const a = Math.abs(d), sg = Math.sign(d), j = cfJit(id), m = a === 0 ? 0.35 : 1;
    return `translate(-50%,-50%) translateX(${sg * (a === 0 ? 0 : a === 1 ? 150 : 262) + j.x * 12 * m}px) translateY(${j.y * 18 * m}px) translateZ(${-a * 110}px) rotateY(${-sg * Math.min(a, 2) * 14}deg) rotate(${j.r * 7 * m}deg) scale(${a === 0 ? 1 : a === 1 ? .84 : .72})`;
  }
  function cfGo(box, k) {
    const n = CF.list.length; if (n < 2) return; k = ((k % n) + n) % n; if (k === CF.cur) return;
    CF.cur = k; cfLayout(box);
  }
  function fanMount() {
    const wv = document.querySelector('#main .wv'); if (!wv) return;
    const old = wv.querySelector('.wv-ht'); if (old) old.remove();
    const rec = (typeof S !== 'undefined' && Array.isArray(S.recent)) ? S.recent : [];
    const items = rec.map((t, i) => ({ t, i })).filter((o) => o.t && o.t.image).slice(0, 7);
    const key = items.map((o) => o.t.id + '|' + o.t.image).join(',');
    let box = wv.querySelector('.wv-cf');
    if (box && key === CF.key) return;
    const keepId = box && CF.list[CF.cur] ? CF.list[CF.cur].t.id : null, prevFirst = CF.first;
    const was = CF.pos; CF.pos = {};
    CF.key = key; if (box) box.remove();
    if (!items.length) return;
    // le plus récent au milieu, puis les suivants en alternant à droite et à gauche : les deux côtés sont remplis dès l'arrivée
    const L = [], R = [];
    items.forEach((o, n) => { if (n === 0) return; (n % 2 ? R : L).push(o); });
    CF.list = [...L.reverse(), items[0], ...R];
    CF.cur = L.length;
    CF.first = items[0].t.id;
    if (keepId && prevFirst === CF.first) { const k = CF.list.findIndex((o) => o.t.id === keepId); if (k >= 0) CF.cur = k; }   // nouveau son écouté : on revient sur lui, au milieu
    box = document.createElement('div'); box.className = 'wv-cf';
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Écoutés récemment');
    box.innerHTML = `<div class="cf-stage">${CF.list.map((o, k) => {
      const t = o.t;
      return `<div class="cf-c" data-k="${k}" data-ri="${o.i}" data-id="${fesc(t.id)}" role="button" title="${fesc(t.title)} — ${fesc(t.artist)}" aria-label="${fesc(t.title)} de ${fesc(t.artist)}"><img class="cf-img" src="${fesc(t.image)}" alt="" draggable="false"></div>`;
    }).join('')}</div>
    <button class="cf-nav cf-prev" aria-label="Titre précédent">${CHEV(-1)}</button><button class="cf-nav cf-next" aria-label="Titre suivant">${CHEV(1)}</button>`;
    box.querySelectorAll('.cf-c').forEach((c) => {
      c.insertAdjacentHTML('beforeend', '<i class="cf-shine"></i>');
      c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%'); });
    });
    wv.appendChild(box);
    // départ : les pochettes déjà affichées repartent de leur ancienne place, la nouvelle tombe d'en haut en tournant
    const hadOld = Object.keys(was).length > 0;
    box.querySelectorAll('.cf-c').forEach((c) => {
      const w = was[c.dataset.id];
      c.style.transition = 'none';
      if (w) { c.style.transform = w.tf; c.style.opacity = w.op; }
      else if (hadOld) { const d = +c.dataset.k - CF.cur; c.style.transform = cfT(d, c.dataset.id).replace('translate(-50%,-50%)', 'translate(-50%,-50%) translateY(-120px)') + ' rotate(-14deg)'; c.style.opacity = '0'; }
    });
    if (hadOld) { void box.offsetWidth; box.querySelectorAll('.cf-c').forEach((c) => { c.style.transition = ''; }); requestAnimationFrame(() => cfLayout(box)); }
    else { box.querySelectorAll('.cf-c').forEach((c) => { c.style.transition = ''; }); cfLayout(box); }
    box.addEventListener('wheel', (e) => { const n = performance.now(); if (n - CF.wheelAt < 260) { e.preventDefault(); return; } const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 8) return; e.preventDefault(); CF.wheelAt = n; cfGo(box, CF.cur + (d > 0 ? 1 : -1)); }, { passive: false });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); cfGo(box, CF.cur - 1); box.querySelector('.cf-c.on').focus(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cfGo(box, CF.cur + 1); box.querySelector('.cf-c.on').focus(); }
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('cf-c')) { e.preventDefault(); cfPlay(+e.target.dataset.ri); }
    });
    // glisser à la souris pour faire défiler
    let dx0 = null, moved = false;
    box.addEventListener('pointerdown', (e) => { if (e.button === 0) { dx0 = e.clientX; moved = false; } });
    window.addEventListener('pointermove', (e) => { if (dx0 == null) return; const d = e.clientX - dx0; if (Math.abs(d) > 60) { moved = true; cfGo(box, CF.cur + (d < 0 ? 1 : -1)); dx0 = e.clientX; } });
    window.addEventListener('pointerup', () => { dx0 = null; setTimeout(() => { moved = false; }, 0); });
    box.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); return; }
      const nav = e.target.closest('.cf-nav'); if (nav) { e.stopPropagation(); cfGo(box, CF.cur + (nav.classList.contains('cf-prev') ? -1 : 1)); return; }
      const c = e.target.closest('.cf-c'); if (!c) return; e.stopPropagation();
      if (c.classList.contains('on')) cfPlay(+c.dataset.ri); else cfGo(box, +c.dataset.k);   // carte de côté : elle vient au milieu
    });
  }
  function cfPlay(i) { try { if (typeof playFrom === 'function') playFrom(S.recent, i); } catch (err) { /* ignoré */ } }
  setInterval(() => { if (!document.hidden) fanMount(); }, 1500);   // un nouveau titre écouté arrive dans le carrousel
  document.addEventListener('sonora:hist', () => { CF.key = ''; fanMount(); });
  function htMount() { fanMount(); }
  function htMountOld() {
    const wv = document.querySelector('#main .wv'); if (!wv) return;
    if (!wv.querySelector('.wv-ht')) { const cv = document.createElement('canvas'); cv.className = 'wv-ht'; cv.setAttribute('aria-hidden', 'true'); wv.appendChild(cv); HT.cv = cv; }
    else HT.cv = wv.querySelector('.wv-ht');
    if (!HT.raf) { HT.last = 0; HT.raf = requestAnimationFrame(htLoop); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) htMount(); });
  // couleur du thème changée : la trame suit tout de suite (sans attendre la vérification toutes les secondes)
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-flp]')) { HT.colAt = 0; if (HT.cv && HT.cv.isConnected) htDraw(); } });
  const start = () => {
    centerPlay(); htMount(); { const m = document.getElementById('main'); if (m) new MutationObserver(() => htMount()).observe(m, { childList: true }); } scanFill(); new MutationObserver(scanFill).observe(document.body, { childList: true, subtree: true });
    place(); draw(); markView(); watchPop(); toTop();
    { const m = document.getElementById('main'); if (m) new MutationObserver(markView).observe(m, { childList: true }); }
    { const a = document.getElementById('np-artist'); if (a) { new MutationObserver(aph).observe(a, { childList: true, characterData: true, subtree: true }); aph(); } }
    const m = document.getElementById('main'); if (m && window.ResizeObserver) new ResizeObserver(draw).observe(m);
    addEventListener('resize', draw);
    new MutationObserver(draw).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
