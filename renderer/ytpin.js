// Sonora — « Choisir la vidéo YouTube… » dans le menu ⋮ de chaque titre.
// Tu colles le lien YouTube du bon son : Sonora le lit directement en entier (plus besoin de le chercher, aucun quota).
// Connecté à ton compte Sonora : le serveur s'en souvient aussi pour tous tes potes.
(() => {
  'use strict';
  if (typeof showMenu !== 'function') return;
  const idOf = (s) => {
    s = String(s || '').trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/|\/v\/)([\w-]{11})/.exec(s);
    return m ? m[1] : '';
  };
  const token = () => { try { return (JSON.parse(localStorage.getItem('sonora.auth')) || {}).token || ''; } catch (e) { return ''; } };
  function pin(t) {
    askText('Lien YouTube de « ' + (t.title || 'ce titre') + ' »', 'https://www.youtube.com/watch?v=…', async (txt) => {
      const v = idOf(txt);
      if (!v) { toast('Ce lien ne ressemble pas à une vidéo YouTube'); return; }
      const V = window.sonoraVideo;
      if (V) { V.vload()[V.vkey(t)] = { v, d: 0, a: [v], manual: true }; V.vsave(); }
      // le même titre ailleurs dans l'appli (file d'attente, playlists…) utilise aussi cette vidéo
      const same = (x) => x && x.source !== 'local' && V && V.vkey(x) === V.vkey(t);
      const lists = [S.queue, S.liked, S.library, ...(S.playlists || []).map((p) => p.tracks)];
      lists.forEach((l) => (l || []).forEach((x) => { if (same(x) && x.source === 'youtube') { x.videoId = v; x.id = 'y:' + v; } }));
      try { persist(); } catch (e) { /* ignoré */ }
      let shared = false;
      if (token() && window.api && window.api.acct && V) {
        try { const r = await window.api.acct('ytpin', 'POST', { q: V.query(t), videoId: v, title: t.title, artist: t.artist, duration: t.duration || 0 }, token()); shared = r && r.status === 200;
          if (r && r.status === 422) { toast('Cette vidéo ne peut pas être lue en dehors de YouTube : choisis-en une autre (clip officiel, « Audio », ou chaîne « - Topic »)'); return; }
          if (r && r.status === 404 && r.body && r.body.error === 'video_not_found') { toast('Vidéo introuvable : vérifie le lien'); return; } } catch (e) { /* serveur injoignable */ }
      }
      toast(shared ? 'Vidéo enregistrée : ce titre se lira en entier, chez toi et chez tes potes' : 'Vidéo enregistrée : ce titre se lira en entier' + (token() ? '' : ' (connecte-toi à ton compte Sonora pour que tes potes en profitent)'));
      const c = S.queue[S.qi];
      if (c && same(c)) { try { if (c.source !== 'youtube' || c.preview30) { delete c.src; delete c.preview30; c.source = 'youtube'; c.lazy = true; } c.videoId = v; playIndex(S.qi); } catch (e) { /* ignoré */ } }
    });
  }
  window.sonoraPinVideo = pin;
  // vidéos choisies à la main, livrées avec l'appli (marchent pour tout le monde, même sans serveur)
  const BUILTIN = [
    { artist: 'La Mano 1.9', title: 'Sexy Woman', v: 'zbji-YpwgXc' },
    { artist: 'Aya Nakamura', title: 'Sexy Nana', v: 'MEKERDMnC48' },
    { artist: 'Aya Nakamura, La Rvfleuze', title: 'Sexy Nana', v: 'MEKERDMnC48' },
    { artist: 'Aya Nakamura & La Rvfleuze', title: 'Sexy Nana', v: 'MEKERDMnC48' }
  ];
  try {
    const V = window.sonoraVideo, m = V && V.vload(); let ch = false;
    if (m) for (const b of BUILTIN) { const k = V.vkey(b); if (!m[k] || (!m[k].manual && m[k].v !== b.v)) { m[k] = { v: b.v, d: 0, a: [b.v], manual: true }; ch = true; } }
    if (ch) V.vsave();
  } catch (e) { /* ignoré */ }
  // ajoute l'entrée à tous les menus de titre : on reconnaît un menu de titre à son « Lire ensuite », et on récupère le titre
  // en appelant cette action avec queueNext remplacé un instant (aucune action réelle n'est faite)
  const base = showMenu;
  showMenu = function (x, y, items) {
    try {
      const nx = (items || []).find((it) => it && it.label === 'Lire ensuite');
      if (nx && !items.some((it) => it && it.ytpin)) {
        let t = null; const q = queueNext;
        queueNext = (tr) => { t = tr; }; try { nx.fn(); } finally { queueNext = q; }
        if (t && t.source !== 'local' && !t.phone) items = items.concat([{ label: 'Choisir la vidéo YouTube…', ytpin: true, fn: () => pin(t) }]);
      }
    } catch (e) { /* menu normal */ }
    return base.call(this, x, y, items);
  };
})();
