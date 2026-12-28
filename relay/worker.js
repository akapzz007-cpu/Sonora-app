// Relais YouTube pour Sonora — à déployer sur Cloudflare Workers (gratuit). Voir relay/README.md.
// La clé YouTube reste secrète sur le serveur : les utilisateurs de l'appli n'ont rien à configurer.
// - une même recherche n'est payée qu'une fois pour TOUS les utilisateurs du monde (mémoire partagée KV, si elle est branchée) ;
// - 60 recherches non déjà en cache par heure et par adresse IP, pour protéger ton quota.
// Les règles de l'API YouTube interdisent de conserver ses données plus de 30 jours : la mémoire est donc limitée à 25 jours.

const MAX_PER_HOUR = 200;   // recherches neuves par heure et par adresse (celles déjà en mémoire ne comptent pas)
const CACHE_SECONDS = 7 * 24 * 3600;      // cache local au serveur Cloudflare le plus proche
const KV_SECONDS = 25 * 24 * 3600;        // mémoire partagée (KV), toujours sous la limite des 30 jours
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { ...HEADERS, ...extra } });


// ---------- Comptes Sonora (facultatif, nécessite la mémoire KV « CACHE ») ----------
// Un compte = pseudo + e-mail + mot de passe. Le mot de passe n'est jamais stocké : seulement une empreinte PBKDF2 salée.
// L'e-mail n'est stocké que sous forme d'empreinte (SHA-256) : il sert d'identifiant de connexion, on ne peut pas le relire.
// Les données (titres aimés, playlists, réglages…) sont sauvegardées pour être retrouvées après une réinstallation.
const enc = new TextEncoder();
const toB64 = (buf) => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sha = async (s) => toB64(await crypto.subtle.digest('SHA-256', enc.encode(s))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
const hashPw = async (pw, salt) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return toB64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, k, 256));
};
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const NAME_RE = /^[\p{L}\p{N}_.\- ]{3,24}$/u, MAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const MAX_AVATAR = 4200000, MAX_DATA = 12 * 1024 * 1024, TOKEN_TTL = 120 * 24 * 3600;

async function newSession(env, id) {
  const raw = crypto.getRandomValues(new Uint8Array(32)), token = toB64(raw).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
  await env.CACHE.put('acct:t:' + await sha(token), id, { expirationTtl: TOKEN_TTL });
  return token;
}
const userOf = (u, id) => ({ id, name: u.name, color: u.color || null, hasAv: !!u.hasAv });

async function account(request, env, url) {
  if (!env.CACHE) return json({ error: 'no_storage' }, 501);
  const route = url.pathname.slice('/auth/'.length);
  const ip = request.headers.get('CF-Connecting-IP') || 'x';
  const bearer = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const sessionId = async () => bearer ? env.CACHE.get('acct:t:' + await sha(bearer)) : null;
  let body = {};
  let rawBody = '';
  if (request.method === 'POST' || request.method === 'PUT') {
    const txt = await request.text();
    if (route === 'avatar') rawBody = txt;                   // la photo (GIF compris) arrive brute : pas de JSON, pour rester léger
    else {
      if (txt.length > MAX_DATA + 200000) return json({ error: 'too_big' }, 413);
      try { body = JSON.parse(txt || '{}'); } catch { return json({ error: 'bad_json' }, 400); }
    }
  }

  if (route === 'register' || route === 'login') {          // limite : 20 essais par heure et par adresse IP
    const rk = 'acct:rl:' + await sha(ip) + ':' + Math.floor(Date.now() / 3600000);
    const n = parseInt((await env.CACHE.get(rk)) || '0', 10) || 0;
    if (n >= 20) return json({ error: 'rate_limited' }, 429);
    await env.CACHE.put(rk, String(n + 1), { expirationTtl: 3700 });
  }

  if (route === 'register') {
    const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '');
    if (!NAME_RE.test(name)) return json({ error: 'bad_name' }, 400);
    if (!MAIL_RE.test(email)) return json({ error: 'bad_email' }, 400);
    if (pw.length < 8 || pw.length > 128) return json({ error: 'bad_password' }, 400);
    const ek = 'acct:e:' + await sha(email), nk = 'acct:n:' + await sha(name.toLowerCase());
    if (await env.CACHE.get(ek)) return json({ error: 'email_taken' }, 409);
    if (await env.CACHE.get(nk)) return json({ error: 'name_taken' }, 409);
    const id = toB64(crypto.getRandomValues(new Uint8Array(12))).replace(/[+/=]/g, 'x'), salt = crypto.getRandomValues(new Uint8Array(16));
    const u = { name, salt: toB64(salt), hash: await hashPw(pw, salt), color: body.color || null, hasAv: false, eh: await sha(email), created: Date.now() };
    await env.CACHE.put('acct:u:' + id, JSON.stringify(u));
    await env.CACHE.put(ek, id); await env.CACHE.put(nk, id); await idxSet(env, name, id);
    return json({ token: await newSession(env, id), user: userOf(u, id) });
  }

  if (route === 'login') {
    const ident = String(body.identifier || '').trim().toLowerCase(), pw = String(body.password || '');
    if (!ident || !pw || pw.length > 128) return json({ error: 'bad_credentials' }, 401);
    const id = await env.CACHE.get(ident.includes('@') ? 'acct:e:' + await sha(ident) : 'acct:n:' + await sha(ident));
    const raw = id ? await env.CACHE.get('acct:u:' + id) : null;
    const u = raw ? JSON.parse(raw) : null;
    const h = await hashPw(pw, u ? fromB64(u.salt) : new Uint8Array(16));   // même durée que le compte existe ou non
    if (!u || !same(h, u.hash)) return json({ error: 'bad_credentials' }, 401);
    const data = await env.CACHE.get('acct:d:' + id);
    return json({ token: await newSession(env, id), user: userOf(u, id), data: data ? JSON.parse(data) : null });
  }

  const id = await sessionId();
  if (!id) return json({ error: 'unauthorized' }, 401);

  if (route === 'dataprev' && request.method === 'GET') {
    const p = await env.CACHE.get('acct:dprev:' + id);
    return json(p ? JSON.parse(p) : { at: 0, data: null });
  }
  if (route === 'data' && request.method === 'GET') {
    const data = await env.CACHE.get('acct:d:' + id);
    return json({ data: data ? JSON.parse(data) : null });
  }
  if (route === 'data' && request.method === 'PUT') {
    const s = JSON.stringify(body.data || {});
    if (s.length > MAX_DATA) return json({ error: 'too_big' }, 413);
    try {   // garde-fou : si on perd plus de la moitié des playlists ou des titres aimés d'un coup, l'ancienne version est gardée 60 jours
      const old = await env.CACHE.get('acct:d:' + id);
      if (old) {
        const cnt = (txt) => { let o; try { o = typeof txt === 'string' ? JSON.parse(txt) : txt; } catch { return [0, 0]; } const n = (k) => { try { const a = JSON.parse((o || {})[k] || '[]'); return Array.isArray(a) ? a.length : 0; } catch { return 0; } }; return [n('sonora.playlists'), n('sonora.liked')]; };
        const [op, ol] = cnt(old), [np, nl] = cnt(s);
        if ((op >= 1 && np < op * 0.5) || (ol >= 3 && nl < ol * 0.5)) {
          const prev = JSON.parse((await env.CACHE.get('acct:dprev:' + id)) || 'null');
          const [pp, pl] = prev ? cnt(prev.data) : [0, 0];
          if (!prev || op + ol >= pp + pl || Date.now() - prev.at > 7 * 24 * 3600 * 1000)
            await env.CACHE.put('acct:dprev:' + id, JSON.stringify({ at: Date.now(), data: JSON.parse(old) }), { expirationTtl: 60 * 24 * 3600 });
        }
      }
    } catch { /* la sauvegarde passe quand même */ }
    await env.CACHE.put('acct:d:' + id, s);
    if (body.profile) {                                   // pseudo/couleur/photo suivent le compte
      const u = JSON.parse(await env.CACHE.get('acct:u:' + id));
      if (body.profile.color) u.color = String(body.profile.color).slice(0, 12);
      await env.CACHE.put('acct:u:' + id, JSON.stringify(u));
    }
    return json({ ok: true });
  }
  if (route === 'profile' && request.method === 'PUT') {   // pseudo, couleur, photo (GIF possible)
    const u = JSON.parse(await env.CACHE.get('acct:u:' + id) || 'null'); if (!u) return json({ error: 'unauthorized' }, 401);
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!NAME_RE.test(name)) return json({ error: 'bad_name' }, 400);
      if (name.toLowerCase() !== u.name.toLowerCase()) {
        const nk = 'acct:n:' + await sha(name.toLowerCase());
        const owner = await env.CACHE.get(nk);
        if (owner && owner !== id) return json({ error: 'name_taken' }, 409);
        await env.CACHE.delete('acct:n:' + await sha(u.name.toLowerCase())); await env.CACHE.put(nk, id);
        await idxSet(env, name, id, u.name);
      }
      u.name = name;
    }
    if (body.color) u.color = String(body.color).slice(0, 12);
    await env.CACHE.put('acct:u:' + id, JSON.stringify(u));
    return json({ user: userOf(u, id) });
  }
  if (route === 'avatar') {
    if (request.method === 'GET') {
      const a = await env.CACHE.get('acct:a:' + id);
      return a ? new Response(a, { headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } }) : json({ error: 'none' }, 404);
    }
    const u = JSON.parse(await env.CACHE.get('acct:u:' + id) || 'null'); if (!u) return json({ error: 'unauthorized' }, 401);
    if (request.method === 'PUT') {
      if (!/^data:image\/(png|jpe?g|gif|webp);base64,/.test(rawBody.slice(0, 40))) return json({ error: 'bad_image' }, 400);
      if (rawBody.length > MAX_AVATAR) return json({ error: 'too_big' }, 413);
      await env.CACHE.put('acct:a:' + id, rawBody); u.hasAv = true;
    } else { await env.CACHE.delete('acct:a:' + id); u.hasAv = false; }
    await env.CACHE.put('acct:u:' + id, JSON.stringify(u));
    return json({ ok: true });
  }
  if (route === 'logout') { if (bearer) await env.CACHE.delete('acct:t:' + await sha(bearer)); return json({ ok: true }); }
  if (route === 'delete') {                               // suppression définitive du compte
    const u = JSON.parse(await env.CACHE.get('acct:u:' + id) || 'null');
    if (u) { await env.CACHE.delete('acct:n:' + await sha(u.name.toLowerCase())); if (u.eh) await env.CACHE.delete('acct:e:' + u.eh); await idxSet(env, null, id, u.name); }
    await env.CACHE.delete('acct:u:' + id); await env.CACHE.delete('acct:d:' + id); await env.CACHE.delete('acct:a:' + id);
    await env.CACHE.delete('soc:f:' + id); await env.CACHE.delete('soc:p:' + id);
    if (bearer) await env.CACHE.delete('acct:t:' + await sha(bearer));
    return json({ ok: true });
  }
  if (route === 'social') return social(env, id, body);
  if (route === 'ytpin') return ytPin(env, body);
  return json({ error: 'not_found' }, 404);
}

// ---------- Vidéo choisie à la main : un membre colle le lien YouTube d'un titre ----------
// Elle remplace le résultat de recherche pour ce titre, pour tout le monde (même clé que la recherche « /yt »).
async function ytPin(env, body) {
  const q = String(body.q || '').trim().slice(0, 150), v = String(body.videoId || '');
  if (!q || !/^[\w-]{11}$/.test(v)) return json({ error: 'bad_request' }, 400);
  let item = { videoId: v, title: String(body.title || '').slice(0, 200), artist: String(body.artist || '').slice(0, 120), cover: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg', duration: Math.max(0, Math.min(36000, +body.duration || 0)) };
  if (env.YT_KEY) {                                               // vérification officielle (1 unité de quota) : la vidéo existe et peut être lue dans une autre appli
    try {
      const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=' + v + '&key=' + encodeURIComponent(env.YT_KEY));
      if (r.ok) {
        const x = ((await r.json()).items || [])[0];
        if (!x) return json({ error: 'video_not_found' }, 404);
        if (x.status && x.status.embeddable === false) return json({ error: 'not_embeddable' }, 422);
        const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec((x.contentDetails && x.contentDetails.duration) || '');
        item = { videoId: v, title: x.snippet.title, artist: x.snippet.channelTitle, cover: (x.snippet.thumbnails && x.snippet.thumbnails.medium && x.snippet.thumbnails.medium.url) || item.cover, duration: m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : item.duration };
      }
    } catch (e) { /* vérification impossible : on garde le lien tel quel */ }
  }
  if (env.CACHE) await env.CACHE.put('yt2:' + q.toLowerCase().replace(/\s+/g, ' '), JSON.stringify([item]));
  return json({ ok: true, video: item });
}

// ---------- Amis : demandes, liste, profil partagé ----------
// soc:f:<id> = { friends: [ids], in: [ids reçues], out: [ids envoyées] } ; soc:p:<id> = carte publique (ce que la personne choisit de montrer)
const MAX_FRIENDS = 300, MAX_CARD = 600000;
const getRel = async (env, id) => Object.assign({ friends: [], in: [], out: [] }, JSON.parse((await env.CACHE.get('soc:f:' + id)) || '{}'));
const putRel = (env, id, r) => env.CACHE.put('soc:f:' + id, JSON.stringify(r));
const without = (a, x) => a.filter((y) => y !== x);
const pub = async (env, id) => { const u = JSON.parse((await env.CACHE.get('acct:u:' + id)) || 'null'); return u ? { id, name: u.name, color: u.color || null, hasAv: !!u.hasAv } : null; };
// ---------- Annuaire des pseudos (pour chercher un ami) : acct:idx = { pseudo en minuscules: id } ----------
let IDX = null, IDXT = 0; const IDX_SEEN = new Set();
async function idxGet(env, fresh) { if (!fresh && IDX && Date.now() - IDXT < 60000) return IDX; IDX = JSON.parse((await env.CACHE.get('acct:idx', { cacheTtl: 30 })) || '{}'); IDXT = Date.now(); return IDX; }
async function idxSet(env, name, id, oldName) {
  const x = await idxGet(env, true);
  if (oldName && x[oldName.toLowerCase()] === id) delete x[oldName.toLowerCase()];
  if (name) x[name.toLowerCase()] = id;
  await env.CACHE.put('acct:idx', JSON.stringify(x)); IDX = x; IDXT = Date.now();
}
// les comptes créés avant l'annuaire s'y ajoutent tout seuls à leur prochaine connexion aux amis
async function idxEnsure(env, me) {
  if (IDX_SEEN.has(me)) return; IDX_SEEN.add(me);
  const u = JSON.parse((await env.CACHE.get('acct:u:' + me)) || 'null'); if (!u) return;
  const x = await idxGet(env); if (x[u.name.toLowerCase()] !== me) await idxSet(env, u.name, me);
}
async function social(env, me, body) {
  const op = String(body.op || ''), other = String(body.id || '');
  await idxEnsure(env, me).catch(() => {});
  if (op === 'search') {                                           // seulement des comptes qui existent vraiment
    const q = String(body.q || '').trim().toLowerCase().slice(0, 24); if (q.length < 2) return json({ users: [] });
    const x = await idxGet(env, true), ids = [];   // annuaire relu à chaque recherche : un pseudo changé à l'instant est trouvé tout de suite
    const exact = await env.CACHE.get('acct:n:' + await sha(q)); if (exact) ids.push(exact);
    const names = Object.keys(x);
    names.filter((n) => n.startsWith(q)).sort((a, b) => a.length - b.length).forEach((n) => { if (!ids.includes(x[n])) ids.push(x[n]); });
    names.filter((n) => !n.startsWith(q) && n.includes(q)).forEach((n) => { if (!ids.includes(x[n])) ids.push(x[n]); });
    const r = await getRel(env, me);
    const users = (await Promise.all(ids.filter((i) => i !== me).slice(0, 12).map(async (i) => { const p = await pub(env, i); if (!p || !p.name.toLowerCase().includes(q)) return null; /* ancien pseudo : on ne le montre plus */ p.state = r.friends.includes(i) ? 'friends' : r.out.includes(i) ? 'sent' : r.in.includes(i) ? 'incoming' : 'none'; return p; }))).filter(Boolean);
    return json({ users: users.slice(0, 8) });
  }
  if (op === 'pavatar') {                                          // photo d'un compte trouvé dans la recherche
    if (!other || !(await env.CACHE.get('acct:u:' + other))) return json({ error: 'not_found' }, 404);
    return json({ avatar: (await env.CACHE.get('acct:a:' + other)) || null });
  }
  if (op === 'list') {
    const r = await getRel(env, me);
    const map = async (ids, card) => (await Promise.all(ids.slice(0, MAX_FRIENDS).map(async (x) => {
      const p = await pub(env, x); if (!p) return null;
      if (card) { const c = JSON.parse((await env.CACHE.get('soc:p:' + x)) || 'null'); p.discord = c && c.vis && c.vis.discord ? c.discord || null : null; p.listening = c && c.vis && c.vis.recent && c.recent && c.recent[0] ? c.recent[0] : null; }
      return p;
    }))).filter(Boolean);
    return json({ friends: await map(r.friends, true), incoming: await map(r.in), outgoing: await map(r.out) });
  }
  if (op === 'request') {
    const name = String(body.name || '').trim().toLowerCase(); if (!name && !other) return json({ error: 'bad_name' }, 400);
    const to = other ? ((await env.CACHE.get('acct:u:' + other)) ? other : null) : await env.CACHE.get('acct:n:' + await sha(name));
    if (!to) return json({ error: 'not_found' }, 404);
    if (to === me) return json({ error: 'self' }, 400);
    const a = await getRel(env, me), b = await getRel(env, to);
    if (a.friends.includes(to)) return json({ ok: true, state: 'friends' });
    if (a.friends.length >= MAX_FRIENDS) return json({ error: 'too_many' }, 400);
    if (a.in.includes(to)) {                                       // elle m'avait déjà demandé : on devient amis tout de suite
      a.in = without(a.in, to); b.out = without(b.out, me); a.friends.push(to); b.friends.push(me);
      await putRel(env, me, a); await putRel(env, to, b); return json({ ok: true, state: 'friends' });
    }
    if (!a.out.includes(to)) a.out.push(to); if (!b.in.includes(me)) b.in.push(me);
    if (b.in.length > 200) b.in = b.in.slice(-200);
    await putRel(env, me, a); await putRel(env, to, b); return json({ ok: true, state: 'sent' });
  }
  if (op === 'accept' || op === 'decline' || op === 'cancel' || op === 'remove') {
    if (!other) return json({ error: 'bad_id' }, 400);
    const a = await getRel(env, me), b = await getRel(env, other);
    if (op === 'accept') { if (!a.in.includes(other)) return json({ error: 'no_request' }, 404); a.in = without(a.in, other); b.out = without(b.out, me); if (!a.friends.includes(other)) a.friends.push(other); if (!b.friends.includes(me)) b.friends.push(me); }
    if (op === 'decline') { a.in = without(a.in, other); b.out = without(b.out, me); }
    if (op === 'cancel') { a.out = without(a.out, other); b.in = without(b.in, me); }
    if (op === 'remove') { a.friends = without(a.friends, other); b.friends = without(b.friends, me); }
    await putRel(env, me, a); await putRel(env, other, b); return json({ ok: true });
  }
  if (op === 'publish') {                                          // la carte publique : seulement ce que la personne a choisi de montrer
    const s = JSON.stringify(body.card || {}); if (s.length > MAX_CARD) return json({ error: 'too_big' }, 413);
    await env.CACHE.put('soc:p:' + me, s); return json({ ok: true });
  }
  // ---- Discord (connexion officielle OAuth, depuis le téléphone) ----
  if (op === 'dcstart') {
    if (!env.DISCORD_SECRET) return json({ error: 'discord_not_configured' }, 501);
    const st = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await env.CACHE.put('dcst:' + st, me, { expirationTtl: 600 });
    const q = new URLSearchParams({ client_id: DISCORD_APP_ID, response_type: 'code', scope: 'identify', redirect_uri: DC_REDIRECT, state: st, prompt: 'consent' });
    return json({ url: 'https://discord.com/oauth2/authorize?' + q.toString() });
  }
  if (op === 'dcget') { const d = JSON.parse((await env.CACHE.get('acct:dc:' + me)) || 'null'); return json({ discord: d }); }
  if (op === 'dcunlink') { await env.CACHE.delete('acct:dc:' + me); return json({ ok: true }); }
  if (op === 'mine') {                                             // ta propre carte (pour la reprendre sur un autre appareil)
    const c = JSON.parse((await env.CACHE.get('soc:p:' + me)) || 'null'); return json({ card: c });
  }
  if (op === 'view' || op === 'avatar') {                          // réservé aux amis
    const a = await getRel(env, me); if (!a.friends.includes(other)) return json({ error: 'not_friends' }, 403);
    if (op === 'avatar') { const av = await env.CACHE.get('acct:a:' + other); return json({ avatar: av || null }); }
    const c = JSON.parse((await env.CACHE.get('soc:p:' + other)) || 'null'), p = await pub(env, other);
    if (!p) return json({ error: 'not_found' }, 404);
    const v = (c && c.vis) || {};
    // toute la carte (bannière, bio, badges, typos, modules…), sauf ce que la personne a choisi de cacher
    return json({ user: p, card: c ? Object.assign({}, c, { vis: v, discord: v.discord ? c.discord : null, stats: v.tops ? c.stats : null, artists: v.tops ? c.artists : null, tracks: v.tops ? c.tracks : null, recent: v.recent ? c.recent : null, playlists: v.playlists ? c.playlists : null, updated: c.updated }) : null });
  }
  return json({ error: 'bad_op' }, 400);
}

// ---------- Passerelle pour la version web (iPhone) : un navigateur n'a pas le droit d'appeler ces sites directement (CORS) ----------
const PROXY_HOSTS = new Set(['api.deezer.com', 'lrclib.net', 'itunes.apple.com', 'rss.applemarketingtools.com', 'www.youtube.com', 'archive.org', 'api.jamendo.com', 'open.spotify.com', 'music.apple.com']);
const PCORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization', 'Access-Control-Expose-Headers': 'Content-Type' };
async function proxy(request, url) {
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method' }, 405);
  let t; try { t = new URL(url.searchParams.get('u') || ''); } catch { return json({ error: 'bad_url' }, 400); }
  if (t.protocol !== 'https:' || !PROXY_HOSTS.has(t.hostname)) return json({ error: 'host_not_allowed' }, 403);
  const h = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' };
  const ct = request.headers.get('Content-Type'); if (ct && request.method === 'POST') h['Content-Type'] = ct;
  if (t.hostname === 'www.youtube.com') { h['Cookie'] = 'SOCS=CAI; CONSENT=YES+cb'; h['X-YouTube-Client-Name'] = '1'; h['X-YouTube-Client-Version'] = '2.20250101.00.00'; }
  let r; try { r = await fetch(t.toString(), { method: request.method, headers: h, body: request.method === 'POST' ? await request.text() : undefined, redirect: 'follow' }); } catch { return json({ error: 'upstream' }, 502); }
  return new Response(await r.arrayBuffer(), { status: r.status, headers: { ...PCORS, 'Content-Type': r.headers.get('Content-Type') || 'text/plain' } });
}

// ---------- Sonora Connect : les appareils d'un même compte se voient et se contrôlent ----------
// Un « Hub » (Durable Object) par compte : il ne garde rien, il relaie les messages entre les appareils connectés.
async function connect(request, env, url) {
  if (!env.CACHE || !env.HUB) return json({ error: 'no_hub' }, 501);
  if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'ws_only' }, 426);
  const t = url.searchParams.get('t') || '';
  const id = t ? await env.CACHE.get('acct:t:' + await sha(t)) : null;
  if (!id) return json({ error: 'unauthorized' }, 401);
  const room = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (url.searchParams.has('room') && room.length < 4) return json({ error: 'bad_room' }, 400);
  return env.HUB.get(env.HUB.idFromName(room ? 'jam:' + room : id)).fetch(request);
}

export class Hub {
  constructor(state) {
    this.state = state;
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (e) { /* ignoré */ }
  }
  open() { return this.state.getWebSockets().filter((w) => w.readyState === 1); }
  devs() {
    const list = this.open().map((w) => w.deserializeAttachment()).filter(Boolean);
    const m = JSON.stringify({ t: 'devs', list });
    for (const w of this.open()) { try { w.send(m); } catch (e) { /* ignoré */ } }
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('ws', { status: 426 });
    const u = new URL(request.url), id = (u.searchParams.get('id') || '').replace(/[^\w-]/g, '').slice(0, 24) || 'x';
    for (const w of this.state.getWebSockets()) {
      const a = w.deserializeAttachment();
      if (a && a.id === id) { try { w.close(1000, 'remplace'); } catch (e) { /* ignoré */ } }
    }
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id, name: (u.searchParams.get('name') || 'Appareil').slice(0, 40), kind: u.searchParams.get('kind') === 'phone' ? 'phone' : 'pc' });
    this.devs();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 65536) return;
    let o; try { o = JSON.parse(msg); } catch (e) { return; }
    if (!o || ['state', 'cmd', 'handoff', 'xfer'].indexOf(o.t) < 0) return;
    const me = ws.deserializeAttachment() || {};
    o.from = me.id;
    const out = JSON.stringify(o);
    for (const w of this.open()) {
      if (w === ws) continue;
      const a = w.deserializeAttachment() || {};
      if (o.to && o.to !== a.id) continue;
      try { w.send(out); } catch (e) { /* ignoré */ }
    }
  }
  webSocketClose(ws, code) { try { ws.close(code && code !== 1005 ? code : 1000); } catch (e) { /* ignoré */ } this.devs(); }
  webSocketError() { this.devs(); }
}

// ---------- chaîne YouTube d'un artiste (photo ronde, bannière, abonnés) pour les applis sans clé personnelle ----------
// Clé YouTube du serveur (secret YT_KEY), jamais envoyée à l'appli. Résultat partagé entre tout le monde : 25 jours (règles YouTube : 30 jours max ; 7 si rien trouvé).
// Coût : 101 unités de quota par artiste jamais demandé ; limite de 40 nouveaux artistes par heure et par adresse IP.
const chNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
async function ytChannel(request, env, url) {
  const n = (url.searchParams.get('n') || '').trim().slice(0, 100), want = chNorm(n);
  if (!want) return json({ error: 'missing_n' }, 400);
  if (!env.YT_KEY) return json({ error: 'missing_key' }, 500);
  const kvKey = 'ytch:' + want;
  if (env.CACHE) { const kv = await env.CACHE.get(kvKey); if (kv) return new Response(kv, { status: 200, headers: { ...HEADERS, 'X-Cache': 'KV' } }); }
  {   // compteur par heure et par adresse IP dans le cache du serveur (pas dans KV : aucune écriture comptée)
    const cache = caches.default, ip = request.headers.get('CF-Connecting-IP') || 'inconnue';
    const rk = new Request(`https://cache.sonora.invalid/rlch/${encodeURIComponent(ip)}/${Math.floor(Date.now() / 3600000)}`);
    const r = await cache.match(rk), used = r ? parseInt(await r.text(), 10) || 0 : 0;
    if (used >= 40) return json({ error: 'rate_limited' }, 429);
    await cache.put(rk, new Response(String(used + 1), { headers: { 'Cache-Control': 'max-age=3700' } }));
  }
  const K = '&key=' + encodeURIComponent(env.YT_KEY);
  const sr = await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=6&q=' + encodeURIComponent(n) + K);
  if (!sr.ok) return json({ error: 'yt_' + sr.status }, 502);
  const ids = ((await sr.json()).items || []).map((i) => i.id && i.id.channelId).filter(Boolean);
  let out = null;
  if (ids.length) {
    const cr = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet,brandingSettings,statistics&id=' + ids.join(',') + K);
    if (!cr.ok) return json({ error: 'yt_' + cr.status }, 502);
    const list = ((await cr.json()).items || []).map((c) => {
      const t = c.snippet.title || '', nt = chNorm(t.replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '')), subs = +(c.statistics && c.statistics.subscriberCount) || 0;
      const ban = c.brandingSettings && c.brandingSettings.image && c.brandingSettings.image.bannerExternalUrl;
      const score = (nt === want ? 3 : nt.includes(want) || want.includes(nt) ? 1 : -5) + (/\s-\s*topic$/i.test(t) ? -1.5 : 0) + (ban ? .7 : 0) + Math.log10(subs + 1) / 4;
      return { c, score, subs, ban };
    }).sort((x, y) => y.score - x.score);
    const b = list[0];
    if (b && b.score >= 0) {
      const c = b.c, th = c.snippet.thumbnails || {}, av = (th.high || th.medium || th.default || {}).url || '';
      out = { id: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '', avatar: av.replace(/=s\d+/, '=s800'),
        banner: b.ban ? b.ban + '=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj' : '',
        subs: c.statistics && !c.statistics.hiddenSubscriberCount ? b.subs : 0, videos: +(c.statistics && c.statistics.videoCount) || 0 };
    }
  }
  const body = JSON.stringify({ ch: out });
  if (env.CACHE) await env.CACHE.put(kvKey, body, { expirationTtl: (out ? 25 : 7) * 24 * 3600 });
  return new Response(body, { status: 200, headers: HEADERS });
}


// Page du lecteur YouTube officiel (IFrame API) pour l'appli iPhone : l'appli l'affiche dans un cadre et la pilote par messages.
// Sur iPhone, l'appli n'a pas d'adresse web (capacitor://), et YouTube refuse alors d'intégrer ses vidéos ;
// cette page, servie par le relais (https), est l'intégration officielle normale.
const YTP_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin"><title>Sonora</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p{width:100%;height:100%}</style></head>
<body><div id="p"></div><script>try { parent.postMessage({ __ytp: 1, ev: 'boot' }, '*'); } catch (e) {}</script><script src="https://www.youtube.com/iframe_api"></script><script>
var P = null, ready = false, host = null;
/* l'origine de l'appli iPhone peut apparaître comme « null » ; la page ne pilote qu'un lecteur YouTube, rien de sensible */
function ok(o) { return true; }
/* '*' : l'adresse capacitor:// ne sert pas de cible fiable ; le message ne contient que l'état du lecteur */
function post(m) { m.__ytp = 1; try { parent.postMessage(m, '*'); } catch (e) {} }
function onYouTubeIframeAPIReady() {
  P = new YT.Player('p', { width: '100%', height: '100%',
    playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3, origin: location.origin },
    events: {
      onReady: function () { ready = true; post({ ev: 'ready' }); },
      onStateChange: function (e) { post({ ev: 'state', data: e.data, t: P.getCurrentTime() || 0, d: P.getDuration() || 0 }); },
      onError: function (e) { post({ ev: 'error', data: e.data }); }
    } });
  setInterval(function () { if (ready) post({ ev: 'time', t: P.getCurrentTime() || 0, d: P.getDuration() || 0 }); }, 250);
}
var FN = { loadVideoById: 1, cueVideoById: 1, playVideo: 1, pauseVideo: 1, stopVideo: 1, seekTo: 1, setVolume: 1, mute: 1, unMute: 1, setPlaybackQuality: 1 };
addEventListener('message', function (e) {
  if (!ok(e.origin)) return;
  var m = e.data; if (!m || !m.__ytc) return;
  host = e.origin;
  if (m.fn === 'hello') { if (ready) post({ ev: 'ready' }); return; }
  if (!ready || !FN[m.fn]) return;
  try { P[m.fn].apply(P, m.args || []); } catch (x) {}
});
</script></body></html>`;

const DISCORD_APP_ID = '1573371132139278376';                      // l'appli Discord de Sonora (identifiant public)
const DC_REDIRECT = 'https://sonora.akapzz007.workers.dev/dc/cb';   // à ajouter dans le portail Discord › OAuth2 › Redirects
const dcPage = (ok, msg) => new Response(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sonora</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b10;color:#fff;font:16px/1.45 -apple-system,system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
b{display:block;font-size:24px;margin:14px 0 6px}span{opacity:.7}i{font-style:normal;font-size:44px}</style></head>
<body><div><i>${ok ? '✓' : '!'}</i><b>${ok ? 'Discord lié' : 'Discord non lié'}</b><span>${msg}</span></div></body></html>`, { status: ok ? 200 : 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
async function dcCallback(env, url) {
  const code = url.searchParams.get('code') || '', st = url.searchParams.get('state') || '';
  if (!code || !/^[0-9a-f]{36}$/.test(st)) return dcPage(false, 'Lien incomplet. Réessaie depuis Sonora.');
  const me = await env.CACHE.get('dcst:' + st); if (!me) return dcPage(false, 'Ce lien a expiré. Réessaie depuis Sonora.');
  await env.CACHE.delete('dcst:' + st);
  if (!env.DISCORD_SECRET) return dcPage(false, 'Discord n’est pas encore configuré sur le serveur.');
  const tr = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: DISCORD_APP_ID, client_secret: env.DISCORD_SECRET, grant_type: 'authorization_code', code, redirect_uri: DC_REDIRECT }) });
  if (!tr.ok) return dcPage(false, 'Discord a refusé la connexion (' + tr.status + ').');
  const tk = await tr.json();
  const ur = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + tk.access_token } });
  if (!ur.ok) return dcPage(false, 'Impossible de lire ton compte Discord.');
  const u = await ur.json();
  await env.CACHE.put('acct:dc:' + me, JSON.stringify({ id: String(u.id), username: String(u.username || '').slice(0, 40), name: String(u.global_name || '').slice(0, 40), at: Date.now() }));
  return dcPage(true, 'Tu peux revenir dans Sonora : ton pseudo @' + String(u.username || '') + ' apparaît sur ton profil.');
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Sonora relay : OK', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' } });
    if (url.pathname.startsWith('/auth/')) return account(request, env, url);
    if (url.pathname === '/p') return proxy(request, url);
    if (url.pathname === '/connect') return connect(request, env, url);
    if (url.pathname === '/ytch') return ytChannel(request, env, url);
    if (url.pathname === '/dc/cb') return dcCallback(env, url);
    if (url.pathname === '/ytp') return new Response(YTP_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Referrer-Policy': 'strict-origin-when-cross-origin' } });
    if (url.pathname !== '/yt') return json({ error: 'not_found' }, 404);

    const q = (url.searchParams.get('q') || '').trim().slice(0, 150);
    if (!q) return json({ error: 'missing_q' }, 400);
    if (!env.YT_KEY) return json({ error: 'missing_key' }, 500);

    const cache = caches.default;
    const cacheKey = new Request('https://cache.sonora.invalid/yt3?q=' + encodeURIComponent(q.toLowerCase()));
    const kvKey = 'yt3:' + q.toLowerCase().replace(/\s+/g, ' ');   // « yt3 » : même recherche que Sonora sur PC
    if (env.CACHE) {                                              // mémoire partagée entre tous les serveurs
      const kv = await env.CACHE.get(kvKey);
      if (kv) return new Response(kv, { status: 200, headers: { ...HEADERS, 'X-Cache': 'KV' } });
    }
    const hit = await cache.match(cacheKey);
    if (hit) return new Response(hit.body, { status: 200, headers: { ...HEADERS, 'X-Cache': 'HIT' } });

    // limite par adresse IP (approximative, sans stockage payant)
    const ip = request.headers.get('CF-Connecting-IP') || 'inconnue';
    const rlKey = new Request(`https://cache.sonora.invalid/rl/${encodeURIComponent(ip)}/${Math.floor(Date.now() / 3600000)}`);
    const rl = await cache.match(rlKey);
    const used = rl ? parseInt(await rl.text(), 10) || 0 : 0;
    if (used >= MAX_PER_HOUR) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    ctx.waitUntil(cache.put(rlKey, new Response(String(used + 1), { headers: { 'Cache-Control': 'max-age=3700' } })));

    // même recherche que Sonora sur PC (sans le filtre videoEmbeddable, qui écartait à tort beaucoup de clips officiels ;
    // une vidéo vraiment non lisible est de toute façon détectée par l'appli, qui essaie alors la suivante)
    const s = await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(env.YT_KEY));
    if (!s.ok) return json({ error: s.status === 403 ? 'quota' : 'youtube_' + s.status }, s.status === 403 ? 503 : 502);
    const sj = await s.json();
    const items = (sj.items || []).filter((i) => i.id && i.id.videoId);

    const dur = {};                                               // durées (1 unité de quota) : permet à l'appli de choisir la bonne vidéo
    try {
      const v = await fetch('https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=' + items.map((i) => i.id.videoId).join(',') + '&key=' + encodeURIComponent(env.YT_KEY));
      if (v.ok) for (const x of (await v.json()).items || []) {
        const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(x.contentDetails.duration || '');
        if (m) dur[x.id] = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
      }
    } catch { /* facultatif */ }

    const out = items.map((i) => ({
      videoId: i.id.videoId, title: i.snippet.title, artist: i.snippet.channelTitle,
      cover: (i.snippet.thumbnails && i.snippet.thumbnails.medium && i.snippet.thumbnails.medium.url) || '', duration: dur[i.id.videoId] || 0
    }));
    const body = JSON.stringify(out);
    if (out.length) {
      ctx.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Cache-Control': 'public, max-age=' + CACHE_SECONDS } })));
      if (env.CACHE) ctx.waitUntil(env.CACHE.put(kvKey, body, { expirationTtl: KV_SECONDS }));
    }
    return new Response(body, { status: 200, headers: { ...HEADERS, 'X-Cache': 'MISS' } });
  }
};
