// Fabrique la version « site » de Sonora (pour iPhone) dans ../docs, à publier avec GitHub Pages.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), OUT = path.join(root, 'docs');
execSync('node build-www.js', { cwd: __dirname, stdio: 'inherit', env: process.env });
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, 'www'), OUT, { recursive: true });
for (const n of [180, 192, 512]) fs.copyFileSync(path.join(__dirname, 'web-icons', 'icon-' + n + '.png'), path.join(OUT, 'icon-' + n + '.png'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({
  name: 'Sonora', short_name: 'Sonora', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#000000', theme_color: '#000000',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]
}, null, 2));
const ver = Date.now().toString(36);
fs.writeFileSync(path.join(OUT, 'sw.js'), `// service worker Sonora : l'appli s'ouvre même sans réseau ; le réseau reste prioritaire pour recevoir les mises à jour
const C = 'sonora-${ver}';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)).catch(() => {}); return res; }).catch(() => caches.match(r)));
});
`);
let h = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
h = h.replace('</head>', `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Sonora">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#000000">
</head>`);
h = h.replace('</body>', `<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});</script>
</body>`);
fs.writeFileSync(path.join(OUT, 'index.html'), h);
console.log('docs/ prêt (' + fs.readdirSync(OUT).length + ' fichiers) : publie-le avec GitHub Pages');
