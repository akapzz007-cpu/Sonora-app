// Sonora — lecture des informations des fichiers audio locaux, sans dépendance et sans connexion.
// MP3 : balises ID3v2.2/2.3/2.4 (+ ID3v1 en secours), durée via l'en-tête Xing/Info/VBRI ou le débit.
// FLAC : STREAMINFO (durée exacte), VORBIS_COMMENT, PICTURE.
// Autres formats (WAV, OGG, M4A…) : titre et artiste tirés du nom du fichier, durée lue à la lecture.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const AUDIO_EXT = new Set(['.mp3', '.flac', '.wav', '.ogg', '.m4a', '.opus', '.aac']);
const MAX_TAG = 16 * 1024 * 1024;                 // une balise plus grosse est ignorée (fichier abîmé)

// ---------- lecture de morceaux de fichier ----------
function readAt(fd, pos, len) {
  const b = Buffer.alloc(len);
  const n = fs.readSync(fd, b, 0, len, pos);
  return n < len ? b.subarray(0, n) : b;
}

// ---------- texte ----------
function decodeText(buf, enc) {
  if (!buf || !buf.length) return '';
  let s;
  if (enc === 1 || enc === 2) {                    // UTF-16 avec ou sans BOM
    let le = enc === 1, start = 0;
    if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) { le = true; start = 2; }
    else if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) { le = false; start = 2; }
    else if (enc === 2) le = false;
    const b = Buffer.from(buf.subarray(start, start + ((buf.length - start) & ~1)));
    if (!le) b.swap16();
    s = b.toString('utf16le');
  } else if (enc === 3) s = buf.toString('utf8');
  else s = buf.toString('latin1');
  return s.replace(/\u0000+$/g, '').split('\u0000')[0].trim();
}
const findNull = (b, from, enc) => {
  if (enc === 1 || enc === 2) { for (let i = from; i + 1 < b.length; i += 2) if (b[i] === 0 && b[i + 1] === 0) return i; return b.length; }
  const i = b.indexOf(0, from); return i < 0 ? b.length : i;
};
const syncsafe = (b, o) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
const unsync = (b) => { const out = []; for (let i = 0; i < b.length; i++) { out.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0x00) i++; } return Buffer.from(out); };
const GENRES = ['Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge', 'Hip-Hop', 'Jazz', 'Metal', 'New Age', 'Oldies', 'Other', 'Pop', 'R&B', 'Rap', 'Reggae', 'Rock', 'Techno', 'Industrial', 'Alternative', 'Ska', 'Death Metal', 'Pranks', 'Soundtrack', 'Euro-Techno', 'Ambient', 'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance', 'Classical', 'Instrumental', 'Acid', 'House', 'Game', 'Sound Clip', 'Gospel', 'Noise', 'AlternRock', 'Bass', 'Soul', 'Punk', 'Space', 'Meditative', 'Instrumental Pop', 'Instrumental Rock', 'Ethnic', 'Gothic', 'Darkwave', 'Techno-Industrial', 'Electronic', 'Pop-Folk', 'Eurodance', 'Dream', 'Southern Rock', 'Comedy', 'Cult', 'Gangsta', 'Top 40', 'Christian Rap', 'Pop/Funk', 'Jungle', 'Native American', 'Cabaret', 'New Wave', 'Psychadelic', 'Rave', 'Showtunes', 'Trailer', 'Lo-Fi', 'Tribal', 'Acid Punk', 'Acid Jazz', 'Polka', 'Retro', 'Musical', 'Rock & Roll', 'Hard Rock'];
const genreName = (g) => { const m = /^\((\d+)\)(.*)$/.exec(g || '') || /^(\d+)$/.exec(g || ''); if (m) return (m[2] && m[2].trim()) || GENRES[+m[1]] || ''; return g || ''; };
const num = (s) => { const n = parseInt(String(s || '').split('/')[0], 10); return isFinite(n) && n > 0 ? n : 0; };
const year = (s) => { const m = /(\d{4})/.exec(String(s || '')); return m ? +m[1] : 0; };

// ---------- ID3v2 ----------
function parseId3(fd, size) {
  const head = readAt(fd, 0, 10);
  if (head.length < 10 || head.toString('latin1', 0, 3) !== 'ID3') return { end: 0, tags: null };
  const ver = head[3], flags = head[5], len = syncsafe(head, 6), end = 10 + len + (flags & 0x10 ? 10 : 0);
  if (len > MAX_TAG || end > size) return { end: Math.min(end, size), tags: null };
  let b = readAt(fd, 10, len);
  if ((flags & 0x80) && ver < 4) b = unsync(b);
  let p = 0;
  if (flags & 0x40) p += ver === 3 ? 4 + b.readUInt32BE(0) : syncsafe(b, 0);   // en-tête étendu
  const t = {}, idLen = ver === 2 ? 3 : 4, hLen = ver === 2 ? 6 : 10;
  while (p + hLen <= b.length) {
    const id = b.toString('latin1', p, p + idLen);
    if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
    const fl = ver === 2 ? (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5] : ver === 4 ? syncsafe(b, p + 4) : b.readUInt32BE(p + 4);
    const fflags = ver >= 3 ? b.readUInt16BE(p + 8) : 0;
    const start = p + hLen; p = start + fl;
    if (fl <= 0 || p > b.length) break;
    let d = b.subarray(start, p);
    if (ver === 4 && (fflags & 0x02)) d = unsync(d);
    if (ver === 4 && (fflags & 0x01)) d = d.subarray(4);                        // longueur de données ajoutée
    if (ver >= 3 && (fflags & 0x0c)) continue;                                  // compressé ou chiffré : ignoré
    const key = ver === 2 ? ({ TT2: 'TIT2', TP1: 'TPE1', TP2: 'TPE2', TAL: 'TALB', TRK: 'TRCK', TPA: 'TPOS', TYE: 'TYER', TCO: 'TCON', PIC: 'APIC' }[id] || id) : id;
    if (key === 'APIC') {
      if (t.pic) continue;
      const enc = d[0]; let i = 1, mime;
      if (ver === 2) { mime = 'image/' + d.toString('latin1', 1, 4).toLowerCase().replace('jpg', 'jpeg'); i = 4; }
      else { const z = d.indexOf(0, 1); mime = d.toString('latin1', 1, z); i = z + 1; }
      i += 1;                                                                   // type d'image
      i = findNull(d, i, enc) + (enc === 1 || enc === 2 ? 2 : 1);               // description
      if (i < d.length) t.pic = { mime: mime || 'image/jpeg', data: d.subarray(i) };
    } else if (key[0] === 'T' && key !== 'TXXX') {
      const v = decodeText(d.subarray(1), d[0]); if (v && !t[key]) t[key] = v;
    }
  }
  return {
    end,
    tags: { title: t.TIT2, artist: t.TPE1, albumArtist: t.TPE2, album: t.TALB, track: num(t.TRCK), disc: num(t.TPOS), year: year(t.TDRC || t.TYER || t.TDOR), genre: genreName(t.TCON), pic: t.pic }
  };
}
function parseId3v1(fd, size) {
  if (size < 128) return null;
  const b = readAt(fd, size - 128, 128);
  if (b.toString('latin1', 0, 3) !== 'TAG') return null;
  const s = (a, z) => b.toString('latin1', a, z).replace(/\u0000.*$/, '').trim();
  return { title: s(3, 33), artist: s(33, 63), album: s(63, 93), year: year(s(93, 97)), track: b[125] === 0 && b[126] ? b[126] : 0, genre: GENRES[b[127]] || '' };
}

// ---------- durée MP3 ----------
const BR = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
function mp3Duration(fd, start, size) {
  const b = readAt(fd, start, 64 * 1024);
  for (let i = 0; i + 4 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const vb = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bri = (b[i + 2] >> 4) & 15, sri = (b[i + 2] >> 2) & 3, mode = (b[i + 3] >> 6) & 3;
    if (vb === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) continue;   // MPEG Layer III seulement
    const sr = SR[vb][sri], kbps = BR[vb === 3 ? 1 : 2][bri], spf = vb === 3 ? 1152 : 576;
    const side = vb === 3 ? (mode === 3 ? 17 : 32) : (mode === 3 ? 9 : 17), x = i + 4 + side;
    const tag = b.toString('latin1', x, x + 4);
    if ((tag === 'Xing' || tag === 'Info') && (b.readUInt32BE(x + 4) & 1)) return Math.round(b.readUInt32BE(x + 8) * spf / sr);
    const v = i + 36;
    if (b.toString('latin1', v, v + 4) === 'VBRI') return Math.round(b.readUInt32BE(v + 14) * spf / sr);
    return Math.round(((size - start - i) * 8) / (kbps * 1000));                // débit constant
  }
  return 0;
}

// ---------- FLAC ----------
function parseFlac(fd, size) {
  if (readAt(fd, 0, 4).toString('latin1') !== 'fLaC') return null;
  const t = {}; let p = 4, last = false, dur = 0;
  while (!last && p + 4 <= size) {
    const h = readAt(fd, p, 4); if (h.length < 4) break;
    last = !!(h[0] & 0x80); const type = h[0] & 0x7f, len = (h[1] << 16) | (h[2] << 8) | h[3]; p += 4;
    if (type === 0) {                                                           // STREAMINFO
      const s = readAt(fd, p, 34);
      const sr = (s[10] << 12) | (s[11] << 4) | (s[12] >> 4);
      const total = (s[13] & 0x0f) * 4294967296 + s.readUInt32BE(14);
      if (sr) dur = Math.round(total / sr);
    } else if (type === 4 && len < MAX_TAG) {                                   // VORBIS_COMMENT
      const b = readAt(fd, p, len); let q = 4 + b.readUInt32LE(0); const n = b.readUInt32LE(q); q += 4;
      for (let i = 0; i < n && q + 4 <= b.length; i++) {
        const l = b.readUInt32LE(q); q += 4; const s = b.toString('utf8', q, q + l); q += l;
        const e = s.indexOf('='); if (e < 0) continue;
        const k = s.slice(0, e).toUpperCase(), v = s.slice(e + 1).trim();
        if (v && t[k] === undefined) t[k] = v;
      }
    } else if (type === 6 && !t.pic && len < MAX_TAG) {                         // PICTURE
      const b = readAt(fd, p, len); let q = 4; const ml = b.readUInt32BE(q); q += 4;
      const mime = b.toString('latin1', q, q + ml); q += ml; const dl = b.readUInt32BE(q); q += 4 + dl + 16;
      const pl = b.readUInt32BE(q); q += 4; t.pic = { mime: mime || 'image/jpeg', data: b.subarray(q, q + pl) };
    }
    p += len;
  }
  return { duration: dur, tags: { title: t.TITLE, artist: t.ARTIST, albumArtist: t.ALBUMARTIST || t['ALBUM ARTIST'], album: t.ALBUM, track: num(t.TRACKNUMBER), disc: num(t.DISCNUMBER), year: year(t.DATE || t.YEAR), genre: t.GENRE || '', pic: t.pic } };
}

// ---------- pochettes : une image par album, gardée dans le dossier de l'appli ----------
function saveCover(dir, pic, key) {
  if (!pic || !pic.data || pic.data.length < 100) return '';
  const ext = /png/i.test(pic.mime) ? '.png' : /webp/i.test(pic.mime) ? '.webp' : '.jpg';
  const name = crypto.createHash('sha1').update(key || pic.data).digest('hex').slice(0, 20) + ext, f = path.join(dir, name);
  try { if (!fs.existsSync(f)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, pic.data); } return f; } catch { return ''; }
}
// image « cover.jpg / folder.jpg » posée à côté des fichiers
const FOLDER_ART = ['cover.jpg', 'cover.png', 'folder.jpg', 'folder.png', 'front.jpg', 'front.png', 'album.jpg', 'albumart.jpg'];
const folderArt = new Map();
function findFolderArt(dir) {
  if (folderArt.has(dir)) return folderArt.get(dir);
  let r = '';
  try { const names = fs.readdirSync(dir); const low = new Map(names.map((n) => [n.toLowerCase(), n])); for (const c of FOLDER_ART) if (low.has(c)) { r = path.join(dir, low.get(c)); break; } } catch { /* ignoré */ }
  folderArt.set(dir, r); return r;
}

// ---------- titre / artiste depuis le nom du fichier ----------
function fromName(p) {
  let base = path.basename(p, path.extname(p)).replace(/_/g, ' ').trim();
  const trk = /^(\d{1,3})[\s.\-_]+/.exec(base); let track = 0;
  if (trk) { track = +trk[1]; base = base.slice(trk[0].length); }
  let artist = '', title = base;
  const parts = base.split(' - ');
  if (parts.length >= 2) { artist = parts[0].trim(); title = parts.slice(1).join(' - ').trim(); }
  return { title, artist, track };
}

// ---------- un fichier → un titre Sonora ----------
function readTrack(p, coverDir, toUrl) {
  let st; try { st = fs.statSync(p); } catch { return null; }
  const ext = path.extname(p).toLowerCase(), guess = fromName(p);
  let tags = null, duration = 0;
  let fd = null;
  try {
    fd = fs.openSync(p, 'r');
    if (ext === '.flac') { const r = parseFlac(fd, st.size); if (r) { tags = r.tags; duration = r.duration; } }
    else if (ext === '.mp3') { const r = parseId3(fd, st.size); tags = r.tags || parseId3v1(fd, st.size); duration = mp3Duration(fd, r.end, st.size); }
  } catch { /* fichier illisible : on garde le nom */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch { /* ignoré */ } }
  tags = tags || {};
  const dirName = path.basename(path.dirname(p));
  const artist = tags.artist || guess.artist || tags.albumArtist || 'Artiste inconnu';
  const album = tags.album || dirName || 'Album inconnu';
  const albumArtist = tags.albumArtist || artist;
  let cover = saveCover(coverDir, tags.pic, (albumArtist + '|' + album).toLowerCase());
  if (!cover) cover = findFolderArt(path.dirname(p));
  return {
    id: 'l:' + p, source: 'local', src: toUrl(p), path: p,
    title: tags.title || guess.title, artist, album, albumArtist,
    track: tags.track || guess.track || 0, disc: tags.disc || 0, year: tags.year || 0, genre: tags.genre || '',
    duration: duration || 0, image: cover ? toUrl(cover) : '', size: st.size, mtime: Math.round(st.mtimeMs), ext: ext.slice(1)
  };
}

// ---------- parcours des dossiers ----------
function listAudio(dir, out = [], depth = 0) {
  if (depth > 12) return out;
  let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === '$RECYCLE.BIN' || e.name === 'System Volume Information') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listAudio(p, out, depth + 1);
    else if (AUDIO_EXT.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

// lit une liste de fichiers en rendant la main régulièrement (l'interface reste fluide) ; known : titres déjà connus (non relus s'ils n'ont pas changé)
async function readMany(files, coverDir, toUrl, known, onProgress) {
  const out = [];
  for (let i = 0; i < files.length; i++) {
    const p = files[i], k = known && known.get(p);
    let st = null; if (k) { try { st = fs.statSync(p); } catch { /* disparu */ } }
    out.push(k && st && Math.round(st.mtimeMs) === k.mtime && st.size === k.size ? k : readTrack(p, coverDir, toUrl));
    if (i % 25 === 24) { if (onProgress) onProgress(i + 1, files.length); await new Promise((r) => setImmediate(r)); }
  }
  if (onProgress) onProgress(files.length, files.length);
  const res = out.filter(Boolean), art = new Map();                  // un titre sans pochette reprend celle de son album
  for (const t of res) { const k = (t.albumArtist + '|' + t.album).toLowerCase(); if (t.image && !art.has(k)) art.set(k, t.image); }
  for (const t of res) { if (!t.image) t.image = art.get((t.albumArtist + '|' + t.album).toLowerCase()) || ''; }
  return res;
}

module.exports = { AUDIO_EXT, listAudio, readTrack, readMany, parseId3, parseFlac, mp3Duration, fromName };
