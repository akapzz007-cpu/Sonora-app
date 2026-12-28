// Prépare le dossier www/ : copie l'interface de bureau (../renderer) puis ajoute ce qu'il faut pour le téléphone.
const fs = require('fs'), path = require('path');
const SRC = process.env.SONORA_SRC || path.join(__dirname, '..', 'renderer'), OUT = path.join(__dirname, 'www');
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const cp = (a, b) => fs.cpSync(a, b, { recursive: true });
rm(OUT); cp(SRC, OUT);
cp(path.join(__dirname, 'shim.js'), path.join(OUT, 'mobile-shim.js'));
cp(path.join(__dirname, 'mobile.js'), path.join(OUT, 'mobile.js'));
cp(path.join(__dirname, 'mobile.css'), path.join(OUT, 'mobile.css'));
let h = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
// fonctions de bureau inutiles sur téléphone
for (const f of ['overlay.js', 'discord.js', 'updnotif.js', 'eq.js']) h = h.replace(new RegExp('<script src="' + f.replace('.', '\\.') + '"></script>\\s*', 'g'), '');
h = h.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1, interactive-widget=resizes-content">');
// le shim (faux « window.api ») doit passer avant tout le reste
// l'API YouTube se charge en parallèle (elle bloquait l'affichage tant que le réseau ne répondait pas)
h = h.replace('<script src="https://www.youtube.com/iframe_api"></script>', '<script src="mobile-shim.js"></script>\n<script async src="https://www.youtube.com/iframe_api"></script>');
h = h.replace('</body>', '<script src="mobile.js"></script>\n</body>');
h = h.replace('</head>', '<link rel="stylesheet" href="mobile.css">\n</head>');
h = h.replace("connect-src 'self' https://lrclib.net https://itunes.apple.com", "connect-src 'self' https: data: blob:");
// iPhone : le lecteur YouTube officiel est affiché depuis la page /ytp du relais (voir mobile-shim.js)
h = h.replace('frame-src https://www.youtube.com', 'frame-src https://sonora.akapzz007.workers.dev https://www.youtube.com');
h = h.replace('<html', '<html class="mobile"');
fs.writeFileSync(path.join(OUT, 'index.html'), h);
console.log('www/ prêt (' + fs.readdirSync(OUT).length + ' fichiers)');
