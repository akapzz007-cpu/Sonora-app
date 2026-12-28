// Import de playlists longues (Spotify, Apple Music) : la page publique n'envoie que ~100 titres d'un coup.
// On ouvre la page du lien dans une fenêtre invisible, on la fait défiler et on relève tous les titres affichés.
// Rien n'est envoyé nulle part : c'est la même page que tu verrais dans ton navigateur.
const { BrowserWindow, session } = require('electron');

// script exécuté DANS la page (renvoie une promesse de liste {title, artist, duration})
function pageScript(svc) {
  return `(async () => {
    const SVC = ${JSON.stringify(svc)};
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = new Map(); let seq = 0;
    const prog = () => { try { document.title = 'SNRPROG:' + out.size + '/' + (total > out.size ? total : 0); } catch (e) { /* ignoré */ } };
    const txt = (el) => (el && el.textContent || '').replace(/\\s+/g, ' ').trim();
    const dur = (s) => { const m = /^(?:(\\d+):)?(\\d{1,2}):(\\d{2})$/.exec(s || ''); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : 0; };
    // Spotify ajoute sous la playlist une section « titres recommandés » avec le même balisage : on ne lit que la 1re liste (la vraie)
    function mainRows() {
      const all = [...document.querySelectorAll('[data-testid="tracklist-row"]')]; if (!all.length) return [];
      const grid = all[0].closest('[role="grid"], [data-testid="playlist-tracklist"], [data-testid="track-list"]');
      return grid ? all.filter((r) => r.closest('[role="grid"], [data-testid="playlist-tracklist"], [data-testid="track-list"]') === grid && !r.closest('[data-testid*="recommend" i]')) : all.filter((r) => !r.closest('[data-testid*="recommend" i]'));
    }
    function grab() {
      if (SVC === 'spotify') {
        mainRows().forEach((row) => {
          const title = txt(row.querySelector('a[data-testid="internal-track-link"]') || row.querySelector('a[href*="/track/"]'));
          if (!title) return;
          const artist = [...row.querySelectorAll('a[href*="/artist/"]')].map(txt).filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
          let d = 0; row.querySelectorAll('div,span').forEach((n) => { if (!n.children.length) { const v = dur(txt(n)); if (v) d = v; } });
          // position dans la playlist : l'attribut aria-rowindex est sur la ligne parente ; sinon le numéro affiché en 1re colonne
          const rr = row.closest('[aria-rowindex]'); let pos = rr ? parseInt(rr.getAttribute('aria-rowindex'), 10) : NaN;
          if (!isFinite(pos)) { const c1 = row.querySelector('[aria-colindex="1"]') || row.firstElementChild; const n = parseInt(txt(c1), 10); if (isFinite(n)) pos = n; }
          const idx = isFinite(pos) ? 'p' + pos : 't' + title + '|' + artist;
          if (!out.has(idx)) out.set(idx, { title, artist, duration: d, pos: isFinite(pos) ? pos : 1e6 + (seq++) });
        });
      } else {
        const rows = document.querySelectorAll('.songs-list-row, [data-testid="track-list-item"]');
        rows.forEach((row, i) => {
          const title = txt(row.querySelector('.songs-list-row__song-name, [data-testid="track-title"]'));
          if (!title) return;
          const a = row.querySelectorAll('.songs-list__col--artist a, [data-testid="track-title-by-line"] a, .songs-list-row__by-line a');
          const artist = (a.length ? [...a].map(txt) : [txt(row.querySelector('.songs-list__col--artist, [data-testid="track-title-by-line"]'))]).filter((v, k, z) => v && z.indexOf(v) === k).join(', ');
          const d = dur(txt(row.querySelector('.songs-list-row__length, [data-testid="track-duration"]')));
          const key = title + '|' + artist + '|' + (row.getAttribute('aria-rowindex') || i);
          if (!out.has(key)) out.set(key, { title, artist, duration: d });
        });
      }
    }
    function scroller() {
      const probe = document.querySelector(SVC === 'spotify' ? '[data-testid="tracklist-row"]' : '.songs-list-row, [data-testid="track-list-item"]');
      let el = probe;
      while (el && el !== document.body) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 20) return el; el = el.parentElement; }
      return document.scrollingElement || document.documentElement;
    }
    // bandeau cookies (Europe) : on refuse, sinon il peut gêner le défilement
    const consent = () => { const b = document.querySelector('#onetrust-reject-all-handler, #onetrust-accept-btn-handler, button[data-testid="cookie-banner-reject"], button[aria-label*="Refuser" i]'); if (b) { try { b.click(); } catch (e) { /* ignoré */ } } };
    consent(); setTimeout(consent, 1500); setTimeout(consent, 4000);
    const rowSel = SVC === 'spotify' ? '[data-testid="tracklist-row"]' : '.songs-list-row, [data-testid="track-list-item"]';
    for (let w = 0; w < 40 && !document.querySelector(rowSel); w++) await sleep(500);
    // nombre de titres annoncé par la page (« 523 titres » / « 523 songs »)
    let total = 0;
    { const m = /(\d[\d\s.,\u202f\u00a0]*)\s*(titres?|songs?|morceaux|tracks?)\b/i.exec(document.body.innerText || ''); if (m) total = parseInt(m[1].replace(/\D/g, ''), 10) || 0; if (total > 20000) total = 0; }
    // pour la barre de progression seulement : le nombre de lignes annoncé par la liste (jamais utilisé pour s'arrêter, il peut ne compter que les lignes déjà chargées)
    let hint = total;
    if (!hint) { const g = document.querySelector('[role="grid"][aria-rowcount]'); const rc = g ? parseInt(g.getAttribute('aria-rowcount'), 10) : 0; if (rc > 1 && rc < 20000) hint = rc - 1; }
    const t0 = Date.now(), MAXMS = 300000;   // jusqu'à 5 min : assez pour plusieurs milliers de titres
    // plusieurs passages de haut en bas : les lignes se remplissent au fil du défilement, un second passage rattrape celles qui étaient encore vides
    for (let pass = 0; pass < 5 && Date.now() - t0 < MAXMS; pass++) {
      const sizeAtStart = out.size;
      const sc0 = scroller(); sc0.scrollTop = 0; window.scrollTo(0, 0); await sleep(pass ? 300 : 150);
      let idle = 0, lastTop = -1, bottomWait = 0;
      for (let i = 0; i < 2000 && Date.now() - t0 < MAXMS; i++) {
        grab(); prog();
        if (total && out.size >= total) break;
        const sc = scroller(), before = out.size;
        sc.scrollTop = sc.scrollTop + Math.max(400, sc.clientHeight * 0.85);
        const rows = SVC === 'spotify' ? mainRows() : document.querySelectorAll(rowSel); if (rows.length) { try { rows[rows.length - 1].scrollIntoView({ block: 'end' }); } catch (e) { /* ignoré */ } }
        window.scrollBy(0, 600);
        await sleep(idle === 0 ? 170 : 280);   // ça charge : on enchaîne vite ; sinon on laisse un peu plus de temps
        grab();
        const atBottom = Math.abs(sc.scrollTop - lastTop) < 2; lastTop = sc.scrollTop;
        if (out.size > before) { idle = 0; bottomWait = 0; } else idle++;
        if (atBottom) { bottomWait++; if (bottomWait > 9) break; } else bottomWait = 0;   // au fond de la page : on attend ~2 s les derniers chargements
        if (idle > 40) break;
      }
      grab();
      if (total && out.size >= total * 0.98) break;            // quelques titres indisponibles ne comptent pas : on ne refait pas tout pour eux
      if (!total && pass >= 1) break;
      if (pass >= 1 && out.size - sizeAtStart < 3) break;      // un passage qui n'apporte presque rien : inutile de recommencer
    }
    let res;
    if (SVC === 'spotify') res = [...out.values()].sort((x, y) => x.pos - y.pos).map(({ pos, ...t }) => t);   // dans l'ordre exact de la playlist
    else res = [...out.values()];
    return total && res.length > total ? res.slice(0, total) : res;
  })()`;
}

// fenêtre d'import : on ne charge ni images, ni vidéos, ni polices (seulement le texte des titres) → page beaucoup plus rapide
let fast = false;
function lightSession() {
  const ses = session.fromPartition('sonora-import');
  if (!fast) { fast = true; ses.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => cb({ cancel: d.resourceType === 'image' || d.resourceType === 'media' || d.resourceType === 'font' })); }
  return ses;
}
const ALLOWED = { spotify: /^https:\/\/open\.spotify\.com\//, apple: /^https:\/\/music\.apple\.com\// };
async function scrape(svc, url, onProgress) {
  if (!ALLOWED[svc] || !ALLOWED[svc].test(String(url || ''))) throw new Error('lien non autorisé');
  const win = new BrowserWindow({ show: false, width: 1300, height: 6000, webPreferences: { backgroundThrottling: false, sandbox: true, contextIsolation: true, nodeIntegration: false, images: false, session: lightSession() } });
  const timer = setTimeout(() => { try { win.destroy(); } catch (e) { /* ignoré */ } }, 330000);
  try {
    win.webContents.setAudioMuted(true);
    win.webContents.on('page-title-updated', (_e, t) => { const m = /^SNRPROG:(\d+)\/(\d+)$/.exec(t || ''); if (m && onProgress) { try { onProgress(+m[1], +m[2]); } catch (e) { /* ignoré */ } } });
    await win.loadURL(String(url), { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
    const list = await win.webContents.executeJavaScript(pageScript(svc), true);
    return Array.isArray(list) ? list : [];
  } finally { clearTimeout(timer); try { if (!win.isDestroyed()) win.destroy(); } catch (e) { /* ignoré */ } }
}
module.exports = { scrape, pageScript };
