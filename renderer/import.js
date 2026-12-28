// Sonora : importer une playlist (ou un album) Spotify / Apple Music à partir de son lien public.
// Le lien est lu depuis le processus principal (main.js) ; les titres sont ensuite retrouvés sur YouTube à la lecture.
(() => {
  'use strict';
  const NAMES = { spotify: 'Spotify', apple: 'Apple Music', deezer: 'Deezer' };

  function detect(txt) {
    txt = (txt || '').trim();
    if (!txt) return null;
    let m = txt.match(/deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(playlist|album)\/(\d+)/i);
    if (m) return { svc: 'deezer', type: m[1].toLowerCase(), id: m[2] };
    m = txt.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album)\/([A-Za-z0-9]+)/i) || txt.match(/^spotify:(playlist|album):([A-Za-z0-9]+)$/i);
    if (m) return { svc: 'spotify', type: m[1].toLowerCase(), id: m[2] };
    m = txt.match(/https?:\/\/(?:embed\.)?music\.apple\.com\/[^\s"']+/i);
    if (m && /\/(playlist|album)\//i.test(m[0])) return { svc: 'apple', type: /\/playlist\//i.test(m[0]) ? 'playlist' : 'album', url: m[0].replace(/^http:/i, 'https:').replace('embed.music.apple.com', 'music.apple.com') };
    return null;
  }

  const isoSec = (s) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
  const unesc = (s) => String(s || '').replace(/\u00a0/g, ' ').trim();

  function parseSpotify(html) {
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) throw new Error('format');
    const find = (o, d = 0) => {
      if (!o || typeof o !== 'object' || d > 14) return null;
      if (Array.isArray(o.trackList) && o.trackList.length) return o;
      for (const k in o) { const r = find(o[k], d + 1); if (r) return r; }
      return null;
    };
    const ent = find(JSON.parse(m[1]));
    if (!ent) throw new Error('vide');
    // image de la playlist / de l'album (la plus grande disponible)
    let cover = '', coverW = 0;
    try {
      const srcs = (ent.coverArt && ent.coverArt.sources) || (ent.visualIdentity && ent.visualIdentity.image) || ent.images || [];
      const best = [...srcs].filter((x) => x && x.url).sort((a, b) => (b.width || b.maxWidth || 0) - (a.width || a.maxWidth || 0))[0];
      if (best) { cover = best.url; coverW = best.width || best.maxWidth || 0; }
      if (!cover) { const { trackList, ...rest } = ent; const m2 = JSON.stringify(rest).match(/https:\/\/(?:i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[a-z0-9-]+\.spotifycdn\.com)\/[^"\\]+/); if (m2) cover = m2[0]; }
      if (!cover) { const og = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i); if (og) cover = og[1]; }
    } catch (e) { /* pas d'image */ }
    return {
      name: unesc(ent.name || ent.title), cover, coverW,
      tracks: ent.trackList.map((t) => ({ title: unesc(t.title), artist: unesc(t.subtitle), duration: t.duration ? Math.round(t.duration / 1000) : 0 })).filter((t) => t.title)
    };
  }

  function parseApple(html) {
    const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    for (const b of blocks) {
      let j; try { j = JSON.parse(b[1]); } catch { continue; }
      for (const o of (Array.isArray(j) ? j : [j])) {
        if (!o || !Array.isArray(o.track) || !o.track.length) continue;
        const who = (a) => Array.isArray(a) ? a.map((x) => x.name).filter(Boolean).join(', ') : (a && a.name) || (typeof a === 'string' ? a : '');
        let cover = typeof o.image === 'string' ? o.image : (o.image && (o.image.url || o.image.contentUrl)) || '';
        if (!cover) { const og = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i); if (og) cover = og[1]; }
        cover = String(cover || '').replace(/\{w\}x\{h\}(bb|cc)?/, '600x600bb').replace(/\/\d+x\d+[a-z]{0,3}(-\d+)?\.(jpg|png|webp)$/i, '/600x600bb.jpg');
        return {
          name: unesc(o.name), cover,
          tracks: o.track.map((t) => ({ title: unesc(t.name), artist: unesc(who(t.byArtist) || who(o.byArtist)), duration: isoSec(t.duration) })).filter((t) => t.title)
        };
      }
    }
    throw new Error('format');
  }

  // ajoute des titres à une playlist existante (sans doublons) ou en crée une nouvelle
  function commit(name, list, label, into, cover) {
    const seen = new Set(), keep = (t) => { const k = ((t.title || '') + '|' + (t.artist || '')).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; };
    const target = into && S.playlists.find((p) => p.id === into);
    if (target) {
      target.tracks.forEach(keep);
      const add = list.filter(keep).slice(0, Math.max(0, 20000 - target.tracks.length)).map((t) => ({ ...t, addedAt: Date.now() }));
      target.tracks.push(...add); persist(); renderPlaylists(); render(); if (window.sonoraCover) window.sonoraCover.warm(target.tracks);
      toast(add.length + ' titre' + (add.length > 1 ? 's' : '') + ' ajouté' + (add.length > 1 ? 's' : '') + ' à « ' + target.name + ' »' + (list.length - add.length > 0 ? ' (' + (list.length - add.length) + ' déjà présents)' : ''));
      return target;
    }
    const base = Date.now(), tracks = list.slice(0, 20000).map((t, i) => ({ addedAt: base + i, ...t }));   // même ordre que dans l'appli d'origine
    if (!tracks.length) throw new Error('vide');
    let nm = name || 'Playlist importée'; if (S.playlists.some((p) => p.name === nm)) nm += ' (' + label + ')';
    const p = { id: uid(), name: nm, tracks }; if (cover && /^https:\/\//.test(cover)) p.cover = cover; S.playlists.push(p); persist(); renderPlaylists(); go('playlist', p.id);
    toast('« ' + nm + ' » importée : ' + tracks.length + ' titres');
    if (window.sonoraCover) window.sonoraCover.warm(p.tracks);
    return p;
  }

  // ---------- pochette en grand : Spotify renvoie souvent une version 300 px, on demande la 640 px (si elle existe) ----------
  const BIG = [[/mosaic\.scdn\.co\/(60|300)\//, 'mosaic.scdn.co/640/'], [/ab67616d0000(1e02|4851)/, 'ab67616d0000b273'], [/ab67706c0000(da84|d72c)/, 'ab67706c0000bebb'], [/ab6761610000(e5eb|f178)/, 'ab6761610000e5eb']];
  const loads = (u) => new Promise((res) => { const im = new Image(); const t = setTimeout(() => res(false), 6000); im.onload = () => { clearTimeout(t); res(im.naturalWidth >= 400); }; im.onerror = () => { clearTimeout(t); res(false); }; im.src = u; });
  async function bigger(u) {
    let v = String(u || ''); for (const [re, to] of BIG) v = v.replace(re, to);
    if (v !== u && await loads(v)) return v;
    return u;
  }
  // playlists déjà importées avec une petite image : on la remplace par la grande, une fois
  setTimeout(async () => {
    let ch = false;
    for (const p of (S.playlists || [])) {
      if (typeof p.cover !== 'string' || !/scdn\.co|spotifycdn\.com/.test(p.cover)) continue;
      const v = await bigger(p.cover); if (v !== p.cover) { p.cover = v; ch = true; }
    }
    if (ch) { try { persist(); renderPlaylists(); render(); } catch (e) { /* ignoré */ } }
  }, 4000);
  const lazyOf = (t) => ({ id: 'imp:' + uid(), title: t.title, artist: t.artist, duration: t.duration || undefined, source: 'youtube', lazy: true });
  // Deezer : l'API publique donne la liste complète (par pages), avec les vraies pochettes
  let jobRef = null;
  async function runDeezer(d, into) {
    const DZ = window.sonoraDZ; if (!DZ) throw new Error('dz');
    const base = 'https://api.deezer.com/' + d.type + '/' + d.id;
    const head = await window.api.fetchJson(base);
    if (!head || head.error) throw new Error('privé');
    const out = []; let index = 0, total = head.nb_tracks || head.nb_tracks === 0 ? head.nb_tracks : 20000;
    while (index < Math.min(total, 20000)) {
      let page; try { page = await window.api.fetchJson(base + '/tracks?limit=200&index=' + index); } catch (e) { if (out.length) break; throw e; }
      const data = (page && page.data) || []; if (!data.length) break;
      data.forEach((r) => { if (r && r.id) out.push(DZ.mk(r, d.type === 'album' ? head : undefined)); });
      index += data.length;
      if (!page.next) break;
      if (jobRef) job.set(jobRef, { name: head.title, pct: 10 + 85 * Math.min(1, index / Math.max(1, total)), sub: index + ' / ' + total + ' titres' });
    }
    return { name: head.title, tracks: out, cover: head.picture_xl || head.cover_xl || head.picture_big || head.cover_big || '' };
  }

  // ---------- carte « importation en cours » dans la Bibliothèque : cadre qui se remplit, la playlist apparaît à 100 % ----------
  const JOBS = [];
  const jcss = document.createElement('style');
  jcss.textContent = `
.lib-card.sx-imp { cursor: default; }
.sx-imp .lib-cover { position: relative; overflow: visible !important; background: rgba(255, 255, 255, .05) center / cover !important; }
.sx-imp .sx-imp-img { position: absolute; inset: 0; border-radius: inherit; background: center / cover; opacity: .35; }
.sx-imp .sx-imp-m { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; border-radius: inherit; overflow: hidden; opacity: .35; } .sx-imp .sx-imp-m i { background: center / cover; }
.sx-imp svg.sx-ring { position: absolute; inset: -3px; width: calc(100% + 6px); height: calc(100% + 6px); overflow: visible; pointer-events: none; }
.sx-ring path { fill: none; stroke-width: 2; }
.sx-ring .fg { stroke: var(--sx-on, var(--hl, #d0d0d2)); stroke-linecap: round; filter: drop-shadow(0 0 6px var(--sx-on, var(--hl, #d0d0d2))); }
.sx-imp .sx-pct { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--disp); font-weight: 900; font-size: 34px; letter-spacing: -1px; color: #fff; text-shadow: 0 2px 14px rgba(0, 0, 0, .5); }
.sx-imp .lib-s { font-variant-numeric: tabular-nums; }
`;
  document.head.appendChild(jcss);
  const escH = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const jobHTML = (j) => {
    const p = j.pct == null ? null : Math.max(0, Math.min(100, Math.round(j.shown || 0)));
    const img = j.cover ? `<span class="sx-imp-img" style="background-image:url('${escH(j.cover)}')"></span>` : (j.imgs && j.imgs.length >= 4 ? `<span class="sx-imp-m">${j.imgs.slice(0, 4).map((u) => `<i style="background-image:url('${escH(u)}')"></i>`).join('')}</span>` : '');
    return `<div class="lib-card sx-imp${p == null ? ' wait' : ''}" data-job="${j.id}" aria-busy="true"><div class="lib-cover">${img}` +
      `<svg class="sx-ring" viewBox="0 0 100 100" aria-hidden="true"><path class="fg" d="M1 92V8A7 7 0 0 1 8 1H92A7 7 0 0 1 99 8V92A7 7 0 0 1 92 99H8A7 7 0 0 1 1 92" pathLength="100" style="stroke-dasharray:${(j.shown || 0).toFixed(2)} 100"/></svg>` +
      `<b class="sx-pct" role="progressbar" aria-valuemin="0" aria-valuemax="100"${p == null ? '' : ` aria-valuenow="${p}"`}>${p == null ? '' : p + ' %'}</b></div>` +
      `<div class="lib-txt"><div class="lib-t">${escH(j.name || 'Importation…')}</div><div class="lib-s">${escH(j.sub || 'Importation en cours…')}</div></div></div>`;
  };
  function paintJobs() {
    const grid = document.querySelector('#main .lib-grid'); if (!grid) return;
    grid.querySelectorAll('.sx-imp').forEach((c) => { if (!JOBS.some((j) => String(j.id) === c.dataset.job)) c.remove(); });
    JOBS.forEach((j) => {
      let c = grid.querySelector(`.sx-imp[data-job="${j.id}"]`);
      if (!c) {   // la nouvelle playlist apparaîtra juste après Titres aimés et Ma musique : la carte d'import se met là
        const pins = grid.querySelectorAll('.lib-card[data-id="liked"], .lib-card[data-id="local"]'), after = pins[pins.length - 1];
        if (after) after.insertAdjacentHTML('afterend', jobHTML(j)); else grid.insertAdjacentHTML('afterbegin', jobHTML(j));
        return;
      }
      const p = j.pct == null ? null : Math.max(0, Math.min(100, Math.round(j.shown || 0)));
      c.classList.toggle('wait', p == null);
      const fg = c.querySelector('.sx-ring .fg'); if (fg) fg.style.strokeDasharray = p == null ? '' : (j.shown || 0).toFixed(2) + ' 100';
      const pc = c.querySelector('.sx-pct'); if (pc) { pc.textContent = p == null ? '' : p + ' %'; if (p != null) pc.setAttribute('aria-valuenow', p); }
      const t = c.querySelector('.lib-t'); if (t) t.textContent = j.name || 'Importation…';
      const sb = c.querySelector('.lib-s'); if (sb) sb.textContent = j.sub || 'Importation en cours…';
      if (j.cover && !c.querySelector('.sx-imp-img')) { const cv = c.querySelector('.lib-cover'); cv.insertAdjacentHTML('afterbegin', `<span class="sx-imp-img" style="background-image:url('${escH(j.cover)}')"></span>`); }
    });
  }
  let jid = 0;
  // animation continue : le cadre et le chiffre glissent vers la vraie valeur, et avancent doucement entre deux nouvelles,
  // sans jamais reculer ni dépasser 94 % avant la fin
  let raf = 0;
  function tick() {
    if (raf) return;
    const step = () => {
      raf = 0; if (!JOBS.length) return;
      JOBS.forEach((j) => {
        if (j.pct == null) return;
        if (j.pct >= 100) { j.shown += (100 - j.shown) * 0.25; if (100 - j.shown < 0.3) j.shown = 100; return; }
        j.creep = Math.min(j.creep + 0.012, Math.max(0, 94 - j.pct), 7);          // ~0,7 %/s quand rien de neuf n'arrive
        const goal = Math.max(j.shown, Math.min(94, j.pct + j.creep));
        j.shown += (goal - j.shown) * 0.09;
      });
      paintJobs(); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  const job = {
    start() { const j = { id: ++jid, name: '', sub: '', pct: 3, shown: 0, creep: 0 }; JOBS.push(j); paintJobs(); tick(); return j; },   // une seule ligne qui part de la gauche et fait le tour, dès le début
    set(j, o) { const old = j.pct; Object.assign(j, o); if (o.pct != null && o.pct !== old) j.creep = 0; tick(); },
    end(j) { const i = JOBS.indexOf(j); if (i >= 0) JOBS.splice(i, 1); paintJobs(); }
  };
  { const mn = document.getElementById('main'); let pend = false; if (mn) new MutationObserver(() => { if (pend || !JOBS.length) return; pend = true; requestAnimationFrame(() => { pend = false; paintJobs(); }); }).observe(mn, { childList: true, subtree: true }); }
  let scrapeJob = null;
  if (window.api && window.api.onImportProgress) window.api.onImportProgress((d) => {
    if (!scrapeJob || !d) return;
    const t = d.t || 0, n = d.n || 0;
    job.set(scrapeJob, { pct: t ? 15 + 78 * Math.min(1, n / t) : 15 + 70 * (1 - Math.exp(-n / 350)), sub: t ? `${n} / ${t} titres` : `${n} titres trouvés` });   // total inconnu : la barre avance quand même
  });
  async function run(text, into) {
    const d = detect(text);
    if (!d) { toast('Lien non reconnu : colle un lien Spotify, Deezer ou Apple Music.'); return; }
    if (!window.api || !window.api.fetchJson) { toast('Import indisponible.'); return; }
    const J = into ? null : job.start(); jobRef = J;
    if (!J) toast('Import depuis ' + NAMES[d.svc] + '…');
    else if (S.view !== 'library' && !document.querySelector('#main .lib-grid')) { try { go('collection'); } catch (e) { /* ignoré */ } }   // on montre la Bibliothèque pour voir la carte se remplir   // la carte n'apparaît que pour une nouvelle playlist
    const done = async () => { if (!J) return; job.set(J, { pct: 100, sub: 'Terminé' }); await new Promise((r) => setTimeout(r, 750)); job.end(J); };
    try {
      if (d.svc === 'deezer') { const r = await runDeezer(d, into); if (J) job.set(J, { cover: r.cover }); await done(); commit(r.name, r.tracks, 'Deezer', into, r.cover); return; }
      const r = await window.api.fetchJson(d.svc === 'spotify' ? `https://open.spotify.com/embed/${d.type}/${d.id}` : d.url);
      if (!r || !r.__text) throw new Error('vide');
      const info = d.svc === 'spotify' ? parseSpotify(r.__text) : parseApple(r.__text);
      let tracks = info.tracks, full = true;
      if (J) job.set(J, { name: info.name, pct: 15, sub: tracks.length + ' titres', cover: info.coverW >= 300 ? info.cover : '', imgs: typeof mosaicImgs === 'function' ? mosaicImgs(tracks) : [] });
      // la page publique ne donne que ~100 titres : pour les playlists plus longues, on fait défiler la page pour tout relever
      if (tracks.length >= 95 && window.api.scrapeImport && d.type !== 'track') {
        if (!J) toast('Playlist longue : récupération de tous les titres… (jusqu’à quelques minutes pour 1000 sons et plus)');
        full = false; scrapeJob = J; if (J) job.set(J, { sub: 'Lecture de toute la playlist…' });
        try {
          const sr = await window.api.scrapeImport(d.svc, d.svc === 'spotify' ? `https://open.spotify.com/${d.type}/${d.id}` : d.url);
          if (sr && sr.ok && sr.tracks && sr.tracks.length > tracks.length) {
            // garde-fou : les 100 premiers lus sur la page doivent être ceux du lien (même titres, même ordre), sinon on ne prend rien d'étranger
            const nk = (x) => String(x.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
            const head = tracks.map(nk), got = sr.tracks.slice(0, head.length).map(nk);
            const same = head.filter((k, i) => k && k === got[i]).length;
            if (same >= head.length * 0.8) { tracks = tracks.concat(sr.tracks.slice(head.length)); full = true; }
            else {
              // ordre différent (playlist triée autrement sur la page) : on accepte si les titres du lien sont bien presque tous dans la liste lue
              // on garde l'ordre du lien pour les premiers, puis la suite de la page, sans doublon
              const all = new Set(sr.tracks.map(nk)), found = head.filter((k) => k && all.has(k)).length;
              if (found >= head.length * 0.8) { const hs = new Set(head); tracks = tracks.concat(sr.tracks.filter((x) => !hs.has(nk(x)))); full = true; }
            }
          }
        } catch (e) { /* on garde les 100 premiers */ }
        scrapeJob = null;
      }
      if (J) job.set(J, { pct: 95, sub: tracks.length + ' titres' });
      // image : Spotify donne l'image officielle de la playlist par son service oEmbed (public, sans clé)
      let cover = info.coverW >= 500 ? info.cover : '';
      if (!cover && d.svc === 'spotify') { try { const o = await window.api.fetchJson('https://open.spotify.com/oembed?url=' + encodeURIComponent(`https://open.spotify.com/${d.type}/${d.id}`)); if (o && o.thumbnail_url) cover = o.thumbnail_url; } catch (e) { /* on essaie la page */ } }
      if (!cover) cover = info.cover || '';
      if (cover) cover = await bigger(cover);
      if (!cover) toast('Image de la playlist introuvable : la mosaïque des pochettes est utilisée.');
      if (J) job.set(J, { cover });
      await done();
      commit(info.name, tracks.map(lazyOf), NAMES[d.svc], into, cover);
      if (!full) setTimeout(() => toast('Seuls les 100 premiers titres ont pu être lus. Pour toute la playlist : exporte-la en CSV (Exportify) puis Importer › Fichier.'), 2600);
      if (window.sonoraUpgrade) setTimeout(window.sonoraUpgrade, 400);
    } catch (e) {
      scrapeJob = null; if (J) job.end(J);
      toast(d.svc === 'deezer' ? 'Import Deezer impossible : la playlist doit être publique.' : 'Import impossible : la playlist doit être publique (lien de partage).');
    }
  }

  // ---------- import depuis un fichier (CSV Exportify/TuneMyMusic, M3U, TXT, JSON) : jusqu'à 20 000 titres ----------
  function csvRows(txt) {
    const rows = []; let row = [], cell = '', q = false;
    const h0 = txt.split('\n')[0], n = (r) => (h0.match(r) || []).length, sep = n(/\t/g) > Math.max(n(/;/g), n(/,/g)) ? '\t' : n(/;/g) > n(/,/g) ? ';' : ',';
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function parseFile(name, txt) {
    txt = String(txt || '').replace(/^\uFEFF/, '');
    const base = name.replace(/\.[^.]+$/, '');
    const split = (l) => { const m = l.split(/\s+[-–—]\s+/); return m.length >= 2 ? { artist: m[0].trim(), title: m.slice(1).join(' - ').trim() } : { artist: '', title: l.trim() }; };
    let tracks = [];
    if (/\.json$/i.test(name) || /^\s*[\[{]/.test(txt)) {
      let j = JSON.parse(txt); if (!Array.isArray(j)) j = j.tracks || j.items || [];
      tracks = j.map((t) => ({ title: t.title || t.name || t.track || t.trackName, artist: Array.isArray(t.artists) ? t.artists.map((a) => a.name || a).join(', ') : (t.artist || t.artistName || ''), duration: t.duration ? (t.duration > 10000 ? Math.round(t.duration / 1000) : t.duration) : 0 }));
    } else if (/\.m3u8?$/i.test(name) || /^#EXTM3U/.test(txt)) {
      const L = txt.split(/\r?\n/);
      for (let i = 0; i < L.length; i++) { const m = L[i].match(/^#EXTINF:(-?\d+)[^,]*,(.*)$/); if (m) { const x = split(m[2]); tracks.push({ ...x, duration: Math.max(0, +m[1]) }); } }
      if (!tracks.length) tracks = L.filter((l) => l && l[0] !== '#').map((l) => split(l.split(/[\\/]/).pop().replace(/\.[a-z0-9]+$/i, '')));
    } else if (/\.csv$/i.test(name) || /^[^\n]*(,|;|\t)[^\n]*\n/.test(txt) && /(track|titre|title|name|artist|artiste)/i.test(txt.split('\n')[0])) {
      const rows = csvRows(txt), h = rows[0].map((x) => x.trim().toLowerCase());
      const col = (re) => h.findIndex((x) => re.test(x));
      const ti = col(/^(track name|track|title|titre|name|nom|song)/), ai = col(/^(artist|artiste|artists)/), di = col(/duration|dur[ée]e/);
      if (ti < 0) throw new Error('colonnes');
      tracks = rows.slice(1).filter((r) => r[ti]).map((r) => ({ title: r[ti], artist: ai >= 0 ? r[ai] : '', duration: di >= 0 ? (+r[di] > 10000 ? Math.round(+r[di] / 1000) : +r[di] || 0) : 0 }));
    } else tracks = txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l[0] !== '#').map(split);
    return { name: base || 'Playlist importée', tracks: tracks.map((t) => ({ title: unesc(t.title), artist: unesc(String(t.artist || '').replace(/;/g, ', ')), duration: t.duration || 0 })).filter((t) => t.title) };
  }
  function addPlaylist(info, label, into) { commit(info.name, info.tracks.map(lazyOf), label, into); }
  // l'export Apple Music (Musique/iTunes) est en UTF-16 : on lit les octets et on détecte l'encodage
  async function readText(f) {
    const u = new Uint8Array(await f.arrayBuffer());
    if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(u);
    if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(u);
    return new TextDecoder('utf-8').decode(u);
  }
  function pickFile(into) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.m3u,.m3u8,.txt,.json'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      try { addPlaylist(parseFile(f.name, await readText(f)), 'fichier', into); } catch (e) { toast('Fichier non reconnu : CSV (titre, artiste), M3U, TXT « Artiste - Titre » ou JSON.'); }
    };
    inp.click();
  }

  window.sonoraImport = { pickFile, parseFile, detect, run, parseSpotify, parseApple };
})();
