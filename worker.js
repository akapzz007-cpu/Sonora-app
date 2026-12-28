// Relais YouTube pour Sonora — à déployer sur Cloudflare Workers (gratuit). Voir relay/README.md.
// La clé YouTube reste secrète sur le serveur : les utilisateurs de l'appli n'ont rien à configurer.
// - une même recherche n'est payée qu'une fois (cache de 7 jours) ;
// - 60 recherches non déjà en cache par heure et par adresse IP, pour protéger ton quota.

const MAX_PER_HOUR = 60;
const CACHE_SECONDS = 7 * 24 * 3600;
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { ...HEADERS, ...extra } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Sonora relay : OK', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (url.pathname !== '/yt') return json({ error: 'not_found' }, 404);

    const q = (url.searchParams.get('q') || '').trim().slice(0, 150);
    if (!q) return json({ error: 'missing_q' }, 400);
    if (!env.YT_KEY) return json({ error: 'missing_key' }, 500);

    const cache = caches.default;
    const cacheKey = new Request('https://cache.sonora.invalid/yt?q=' + encodeURIComponent(q.toLowerCase()));
    const hit = await cache.match(cacheKey);
    if (hit) return new Response(hit.body, { status: 200, headers: { ...HEADERS, 'X-Cache': 'HIT' } });

    // limite par adresse IP (approximative, sans stockage payant)
    const ip = request.headers.get('CF-Connecting-IP') || 'inconnue';
    const rlKey = new Request(`https://cache.sonora.invalid/rl/${encodeURIComponent(ip)}/${Math.floor(Date.now() / 3600000)}`);
    const rl = await cache.match(rlKey);
    const used = rl ? parseInt(await rl.text(), 10) || 0 : 0;
    if (used >= MAX_PER_HOUR) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
    ctx.waitUntil(cache.put(rlKey, new Response(String(used + 1), { headers: { 'Cache-Control': 'max-age=3700' } })));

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
    if (out.length) ctx.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Cache-Control': 'public, max-age=' + CACHE_SECONDS } })));
    return new Response(body, { status: 200, headers: { ...HEADERS, 'X-Cache': 'MISS' } });
  }
};
