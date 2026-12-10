// THE DS PRODUCTIONS - Dev Studio Server
// One file. No npm packages needed. Run: node server.js
// Settings (environment variables):
//   PORT       - server port (Render sets this automatically)
//   STUDIO_PIN - your secret studio PIN (change it! default DevSoni00)
//   DATA_DIR   - folder for albums + photos (point this at a
//                persistent disk on paid hosting, e.g. /data)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const STUDIO_PIN = process.env.STUDIO_PIN || 'DevSoni00';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let db = { albums: [], portfolio: [], bookings: [], packages: [
  { id: 'pkg-wedding', name: 'Wedding', price: 25000, active: true },
  { id: 'pkg-haldi', name: 'Haldi', price: 8000, active: true },
  { id: 'pkg-mehndi', name: 'Mehndi', price: 8000, active: true },
  { id: 'pkg-prewedding', name: 'Pre-Wedding', price: 12000, active: true }
], notifications: [] };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) {}
db.albums = db.albums || []; db.portfolio = db.portfolio || [];
db.bookings = db.bookings || []; db.notifications = db.notifications || [];
if (!db.packages || !db.packages.length) db.packages = [
  { id: 'pkg-wedding', name: 'Wedding', price: 25000, active: true },
  { id: 'pkg-haldi', name: 'Haldi', price: 8000, active: true },
  { id: 'pkg-mehndi', name: 'Mehndi', price: 8000, active: true },
  { id: 'pkg-prewedding', name: 'Pre-Wedding', price: 12000, active: true }
];
function save() { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function uid() { return crypto.randomBytes(8).toString('hex'); }
function albumCode() {
  return 'DS-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 60 * 1024 * 1024) { reject(new Error('Too large')); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); }
      catch (e) { resolve({}); }
    });
    req.on('error', reject);
  });
}
function isStudio(req) { return req.headers['x-studio-pin'] === STUDIO_PIN; }
function savePhoto(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl || '');
  if (!m) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = uid() + '.' + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(m[2], 'base64'));
  return name;
}

// PWA assets (Play Store AAB via PWABuilder + Add to Home Screen)
const ICON_192_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAAO/0lEQVR4nO2da3BU1R3Az272kd1ks0lIAsmSB0kIhJAEeYcBjNRHRUWsI6J0UGfqqPia6Wg7nXZ0qNQ+ZvrB6VTGqtOKZSxotYJVkIe8IhASwJAECAl5kWTz3Owmu5t93n5YzaSw2Xv3nvs4597/7xNDzp6ce84v//O8ZzUWixUBAF+0chcAoBsQCMACBAKwAIEALEAgAAsQCMACBAKwAIEALEAgAAsQCMBCJ3cBiODwu1v4ffDOp3cLWxLq0KhwL4y3LlxQm1KqEIjVGN6tLl7OtKBYgWI0raiNKtfvlQulCRS1/WRsOdLKIzgKEYj8diK/hPygXqCbGoaKJqGxzNNBsUC0NwPt5Y9An0DKqPepUP1ENAlEdUWzQunTUSPQ1PqlpXJ5QN1jUiAQdXWKD0WPTLRAFNWjGFDx+OQKNFl9xNadNBBeDyQKRHiVyQKxdULceSBia0peJmtD1KMEPCAoAoE6XCCtlkiJQKTVC7GQFoqIEAjsiQuiHJK5CwN1cCCh9uSMQCQ8P9WQEIpkEwjsEQTZHZJHILBHQOR1SIYxUOQ5QR3BkaVipY5AYI94RGpV4jgkqUBgj9hI75B0AoE90iCxQxIJBPZIiZQOSSEQ2CM9kjkkukBgj1xI45C4ApGwWQOI2goiCgSrhbIjwRqj6F0Y2CMvYte/WALB0IccRB0MiSIQ2EMa4jkkvEAwcCYZwVtHrC4Mwg9piNQiAgsEnRfJiNGRCSkQ2EM+gjtExKF6gF4EEwjCDy0IG4SEEQjsoQsBHYIuDMBCAIEg/NCIUEEIIhCABa5AEH7oRZAghCUQ7FooA5x2FKALg/BDL/htx18gCD9Kgndr4kYgCD+0g9mCMAsDsOApEEy+lATOdAwiEIAFH4Eg/CgP3kEIIhCARdwCwexd2cTbvjwjEPRfyoNfm0IXBmARn0AwfFY2PIbSEIEALHRyF0CBJGg1BbbUkvz0koIZBTlWS5IxyaRPMukTDTp/IOTzh3yBoNsbGHJ4Bh2egRFP/7C7o2e0s8/pD4TkLnvcxCGQxPMvgz7hy7c3c0nJMEyYQeEwEwiE/MHQhC/omQiOe/yucZ/DNTHgcPcPu2/0j3X2On3+oKhlnj0zZf2aortXFaZaEqMmSDTqEo06hIwIoTm21Kk/CoeZnoGx6zccja2Dl64NtHWPMgwjamljcPjdLRwHKnFHIAIHQBqNJkGDErQavU5rRnpkiZ4sHGY6+5zfXe0//V3PhSv2cFjI5km3ml56fNnqxbm8c9BqNbmzUnJnpdy+NB8h5PEG6i/3bd95UrgycuLOp3fHFSlU1IVptZo5ttQ5ttSN6+aNOL1HznZ8cujy8KgXP+e7qgq3bV5iMRvws5rEbNIvLs0WMEORUJFAU0m3mh65u3TjunlfnWr9x+cNrnEf76ye2li55b6FApaNLrjOwhQ5gdfrtBuqS97ffv+axXn8cti4bp7y7IlrMg/TeJSWkvj6c2teeGypVquJ64OFs1Of3bRYpFLRAgj0PRvXzXvjhWqjIY4+/fnNS3UJaq9AtT//VFaU52zftlan41QnpXMyKufNFLtI5KPSQfR0LC3L/sWTVW++V8Oa8s6qOVwydLgmjtd1fnd1oGfANejw+PyhYChs1CdYk40Zaeb8HGtRblr53KyCnFRNfP0nKXASiOQR9DO//bKt2xH5t0aDkkyGZLPBYjbMykguK85YUJhZkp/OMahEWLeioKlt8PNvWmInW1rGMsdmGObD/Zc++qopEAzf9COvL+j1Be3D7sbWwcj/pKUkrl6cu3ZJXmXJzHiHYmIQWQ3ispyoqAjEMGjc4x/3+O0IXesaOXm+CyGUlpK4obpkQ3WJ1WLkmM+zm5bUNfX1DIxNlyDZbLBlTbNe+QMfftG4a/8ljr/R4ZrYf+za/mPXrBbjPasKH1o3PzPdzPGz8qL8MZDDNfHBvobHf/nZ/mPXOH5Er9Nu27w0RoKczOTYOfj8wY8PNnMt4hScY769By//9Ff/efO9mpbOYR45SIzyBYrgC4Te2l27fedJjtthK8pzFhZnTvdT6zRbXZN028e8Pv77bqEwc/Rsx6t/PsI7B8lQi0ARTp7v+sP7pznuUW66Z8F0PzLoE2J/NhS+edyjVNQlEELo5PmuD/Y1cElZVWlLt5qi/sgzEYj92QJbqjlRH3fhKIRdIJKnYPz411dN9mE3azKNRrP6tui766x7Z0Z9Au2L1Bw3NFQXgRBCwVD4oy8buaRcWWmL+v8DI27WfnD9muI3X76jOC8t3uLRhaKm8dw5WHP9mUcWs/YypYUZGg261ZUxt//6DUdRLoscyxfmLF+Y09rl+PZi98Wr/Vfbh30UnjmMjUoFCobCja2DyxfmxE5mMRtyMi1RF4Tqm/tYBYpQnJdWnJe2FaFwmOnqc17rcrR2j7R2OVq7RtxelrEU+ahUIITQxSt2VoEQQjlZ0QXa903Lw3eVJsSzaqzVagpsqQW21Luq5iCEGAZ1251NbUMXLtvrm/ucGGeSZES9ArV2Obgkm5WRFPX/7cPur7+9fu/qIt4F0GhQXrY1L9t67+qicJhpaBk4fKb9WF3nBMYCkvSocRAdweXm9BefkjTtBsjOvfU3+l2CFEar1SyaP/OVJ1d+9MeHtm6oMBmp+cNWsUDjfi7JEqc/IeTxBl7764nRsQnhCoUsSYatD5R/8LsNKyuiTwBJQ70CedkWAyPo9bGqqKvPuW3HgcnjAEKRbjXteLGaisOy6hUoycRppZj1Zb+BEfdLvz+4a1+D4GOXpzZW4oyxpEG9AqUkczrd4fOzr9z4AqFd+y9t/fW+fx++gvOCx628vGU5x8UCuQCBWOA+ux5xenfuqd/06qdvvHPqeF2XINNynU77xIMV+PmIBzWjfcEpyZ/BJZl9aDyubIPB8PG6zuN1nRoNKpydVlkys7QoY37BjGy2I0TTsapydkGOtaPXye/jYqNegRbN53Qkvnf6c4mxYRjU1u1o63agIwghlJJsnF8wo6w4s6Ikq7QwI67XOZaX54BAZGHQJ5QVZbAmG3P7ewfji0DT4Rr31Tb21jb2IoSSTPpVi2ZvqC4pLWQvA0Jo0fxZew9eFqQYgqNSge5bW8zlFbDm60Ni/Ha3N3DodPuh0+3Vy/JffarKyHY8LS/bKkYxBEGNg2i9Tvvoj6c9bTiVMw03RC3JsXOdb/2zljWZldt4XxbUKNDWByoyUtnfeWAY5tT5brELc+h0O+t8zWTUxfVmkpQQWizxWLei4LH1ZVxS1ly84XAJuU0RFYZhuvrYB8iMoLcZCQi7QIJ/Vb2M3LEs/5UnVnJM/PHXscatO16svq10lhCFQnodyxgoEAyHJBeI41FmtQyijQbd85uXrF9TzDH92Yaeph9eG43KgsKMlT//UUPLwJ6DzbWXenjfRmc26efYWMbIgw4Pz9zFR/kCpVtND95Rcv/tc7kPRQPB8Nt76rmkrCjJqijJ6ra7vjh+7dCZdh77GE8+WME6H+wR6NCIGChKII0GmRP1FrMhyWzIybSUFWeUFWXOzU+P9xKWnXvqY7zXfCu5s1Kee3TJ0w/fdq6p70R917nGXi5nPMwm/c9+smhDdQlrysvirCYIAvUCvfPaemEzPFrbse8Yy80KUdHptFWVtqpKG8Ogjt7R5rah1q6R7n7XwLDbOe7z+UMMw5gS9Rmpprxs65IF2bcvzUvmdq1iZPmRTKgXSFjqmvr+9PfTmJloNChym6cQJUI9A2NX2sl9SZ5TbFfSRCwGZy/1vv72ieAtt7HIy54DfC5pwIT726QQgb7nsyNXd+6tF/byaHxaOkcO1LTJXYpYgEBoxOl9a/e5mguiLzrHi9sb+P17NaQ5fROqFsgfCP33ROuufQ1jHk4H7KXE4w385i/Huu3kTuAjqFSg4VHvoTPtnx6+MuLkeVN9XVPf6sW5rPe88KOz17njb6fae0bFyFxYNBYL16MCEl/Twf3LVjgSDjMdvc6Glv6aCzcuXu3H/yoTk1FXVTl77ZK8ZeU5rEcyOOL2BvYcaP7k0GUZv7knroZWSARiGCYUYvzBUCAQnvAHPROBcY/fOeYbcXmHHF770PiNfldnr1PYuw28vuDR2o6jtR1GfcKCoszyuZnlc7NKCzMS438tMBxmmtoGj9Z2HD7djnO1mfSQK5A/EKLlUiJfIHThiv3CFTtCKEGrycu22mZaZmdZbDNTbFkWS5LBlKg3GXXmRL0uQRMMMT5/0OX2j7om7EPj3f2ulo7h5rYhAsdhXIhbIO7fJKVOQmGmvWeUiuFLVET81mbwRj1wb2vVHSgDhAUEArCITyCVbIqpFh4rNRCBACx4CgRBSHnwa9O4BYK5mLKJt32hCwOw4CMQDKWVB++NTohAABY8BYIgpCRwzllABAKwwBUIghDtYLYgf4FgPq8keLemAF0YBCF6wW87LIEgCCkDnHbEjUAwHaMXQQ65wywMwEIAgSAI0YhQ79hABAKwEEYgCEJ0IeArfoJFIHCIFoR9QRS6MAALIQWCIEQ+gr+fLnAEAodIRozbDcTqwsAh0hCpRYQXCPY3SEbw1hElAkFHRhriXc0Tx/1A8SLxfUJ0+SplnBa1IUSfxtPVrspD7PoXMQKhKaWHgZEsSFD/4kYg8IYERG0F0bswGFDLhTRjUCm2MsAh6ZFsBiPRXhg4JCVSzn+l20wFh6RB4tUTSXfjwSGxkdgeJP1xDnBIPKS3B4m9DjQdsD4kLDLWpzwHyiafE0IRPvL+Ncp2IhEcEgTZY7mcR1rBIUxktwfJNQa6CRIqgi7IqTEiDtVDKIoLcuxBhAiEwCHOEGUPIqQLmwppFUQOZNYMKRFoEghFUSHTHkRgBJqE2CqTGMLrgVyB0P8HITKrT1SoeHyiBYpART0KC0WPTIFAESiqUxyoe0xqBEK3DKupqF/uUPp0NAkUgdKKjgHVT0SfQJNQXe+I/vJHoFigCDQ2A41lng7qBYoQddWRqIYhv4T8UIhAk5DWTqSVR3CUJtAkMXZCRG0/uX6vXChWoKmwbqvxblrxcqYFVQh0E6Ju0yremJtQo0C3wlsptelyKyAQgAVx54EAugCBACxAIAALEAjAAgQCsACBACxAIAALEAjAAgQCsPgfe7k4H5vBEC4AAAAASUVORK5CYII=';
const ICON_512_B64 = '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';
const MANIFEST = {
  name: 'THE DS PRODUCTIONS',
  short_name: 'DS Productions',
  description: 'Dev Studio photography client gallery',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0d0d0f',
  theme_color: '#0d0d0f',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
  ]
};
const SW = 'var CACHE = \'ds-productions-v1\';\n' +
'var SHELL = [\'/\', \'/manifest.json\', \'/icon-192.png\', \'/icon-512.png\'];\n' +
'self.addEventListener(\'install\', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); })); });\n' +
'self.addEventListener(\'activate\', function(e){ e.waitUntil(caches.keys().then(function(keys){ return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });\n' +
'self.addEventListener(\'fetch\', function(e){ var u = new URL(e.request.url); if (e.request.method !== \'GET\' || u.pathname.indexOf(\'/api/\') === 0 || u.pathname.indexOf(\'/files/\') === 0) return; e.respondWith(caches.match(e.request).then(function(hit){ return hit || fetch(e.request).then(function(res){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, copy); }); return res; }).catch(function(){ return caches.match(\'/\'); }); })); });\n';

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }
    if (p === '/health') return sendJson(res, 200, { ok: true });
    if (p === '/manifest.json') {
      res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
      return res.end(JSON.stringify(MANIFEST));
    }
    if (p === '/sw.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      return res.end(SW);
    }
    if (p === '/icon-192.png' || p === '/icon-512.png') {
      const b64 = p === '/icon-192.png' ? ICON_192_B64 : ICON_512_B64;
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
      return res.end(Buffer.from(b64, 'base64'));
    }
    if (p.startsWith('/files/')) {
      const name = path.basename(p);
      const file = path.join(UPLOAD_DIR, name);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
      const ext = path.extname(name).slice(1).toLowerCase();
      const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
      return fs.createReadStream(file).pipe(res);
    }
    if (p === '/api/portfolio' && req.method === 'GET') {
      return sendJson(res, 200, { portfolio: db.portfolio });
    }
    if (p.startsWith('/api/album/') && req.method === 'GET') {
      const code = decodeURIComponent(p.slice(11)).trim().toUpperCase();
      const album = db.albums.find((a) => a.code === code);
      if (!album) return sendJson(res, 404, { error: 'Album not found. Please check the code.' });
      if (!album.open) return sendJson(res, 403, { error: 'This album is currently closed by the studio.' });
      const notes = db.notifications.filter((n) => n.to === 'all' || n.to === album.client);
      return sendJson(res, 200, { album: {
        client: album.client, event: album.event,
        download: album.download, photos: album.photos }, notifications: notes });
    }
    if (p === '/api/studio/login' && req.method === 'POST') {
      const body = await readBody(req);
      if (body.pin !== STUDIO_PIN) return sendJson(res, 401, { error: 'Wrong PIN' });
      return sendJson(res, 200, { ok: true });
    }
    if (p.startsWith('/api/studio/')) {
      if (!isStudio(req)) return sendJson(res, 401, { error: 'Studio PIN required' });
      if (p === '/api/studio/albums' && req.method === 'GET') {
        return sendJson(res, 200, { albums: db.albums });
      }
      if (p === '/api/studio/albums' && req.method === 'POST') {
        const b = await readBody(req);
        if (!b.client) return sendJson(res, 400, { error: 'Client name is required' });
        const album = { id: uid(), code: albumCode(), client: b.client,
          event: b.event || 'Wedding', phone: b.phone || '',
          open: true, download: false, photos: [], created: Date.now() };
        db.albums.unshift(album); save();
        return sendJson(res, 200, { album });
      }
      const photoMatch = /^\/api\/studio\/albums\/([^/]+)\/photos$/.exec(p);
      if (photoMatch && req.method === 'POST') {
        const album = db.albums.find((a) => a.id === photoMatch[1]);
        if (!album) return sendJson(res, 404, { error: 'Album not found' });
        const b = await readBody(req);
        const name = savePhoto(b.dataUrl);
        if (!name) return sendJson(res, 400, { error: 'Only JPG, PNG or WebP photos' });
        album.photos.push(name); save();
        return sendJson(res, 200, { album });
      }
      const toggleMatch = /^\/api\/studio\/albums\/([^/]+)\/toggle$/.exec(p);
      if (toggleMatch && req.method === 'POST') {
        const album = db.albums.find((a) => a.id === toggleMatch[1]);
        if (!album) return sendJson(res, 404, { error: 'Album not found' });
        const b = await readBody(req);
        if (b.field === 'open' || b.field === 'download') album[b.field] = !album[b.field];
        save();
        return sendJson(res, 200, { album });
      }
      if (p === '/api/studio/portfolio' && req.method === 'POST') {
        const b = await readBody(req);
        const name = savePhoto(b.dataUrl);
        if (!name) return sendJson(res, 400, { error: 'Only JPG, PNG or WebP photos' });
        db.portfolio.unshift({ id: uid(), category: b.category || 'Wedding', photo: name });
        save();
        return sendJson(res, 200, { portfolio: db.portfolio });
      }
      if (p === '/api/studio/bookings' && req.method === 'GET') {
        return sendJson(res, 200, { bookings: db.bookings });
      }
      if (p === '/api/studio/bookings' && req.method === 'POST') {
        const b = await readBody(req);
        if (!b.client || !b.date) return sendJson(res, 400, { error: 'Client name and date are required' });
        const bk = { id: uid(), client: b.client, event: b.event || 'Wedding',
          date: b.date, venue: b.venue || '', package: b.package || '',
          total: Number(b.total) || 0, advance: Number(b.advance) || 0,
          status: 'upcoming', created: Date.now() };
        db.bookings.unshift(bk); save();
        return sendJson(res, 200, { booking: bk });
      }
      const bkStatusMatch = /^\/api\/studio\/bookings\/([^/]+)\/status$/.exec(p);
      if (bkStatusMatch && req.method === 'POST') {
        const bk = db.bookings.find((x) => x.id === bkStatusMatch[1]);
        if (!bk) return sendJson(res, 404, { error: 'Booking not found' });
        const b = await readBody(req);
        if (['upcoming', 'done', 'cancelled'].indexOf(b.status) === -1)
          return sendJson(res, 400, { error: 'Invalid status' });
        bk.status = b.status; save();
        return sendJson(res, 200, { booking: bk });
      }
      if (p === '/api/studio/packages' && req.method === 'GET') {
        return sendJson(res, 200, { packages: db.packages });
      }
      if (p === '/api/studio/packages' && req.method === 'POST') {
        const b = await readBody(req);
        if (!b.name) return sendJson(res, 400, { error: 'Package name is required' });
        const pkg = { id: uid(), name: b.name, price: Number(b.price) || 0, active: true };
        db.packages.push(pkg); save();
        return sendJson(res, 200, { package: pkg });
      }
      const pkgToggleMatch = /^\/api\/studio\/packages\/([^/]+)\/toggle$/.exec(p);
      if (pkgToggleMatch && req.method === 'POST') {
        const pkg = db.packages.find((x) => x.id === pkgToggleMatch[1]);
        if (!pkg) return sendJson(res, 404, { error: 'Package not found' });
        pkg.active = !pkg.active; save();
        return sendJson(res, 200, { package: pkg });
      }
      if (p === '/api/studio/notifications' && req.method === 'GET') {
        return sendJson(res, 200, { notifications: db.notifications });
      }
      if (p === '/api/studio/notifications' && req.method === 'POST') {
        const b = await readBody(req);
        if (!b.message) return sendJson(res, 400, { error: 'Message is required' });
        const n = { id: uid(), to: (b.to || 'all').trim() || 'all',
          message: b.message, date: b.date || '', created: Date.now() };
        db.notifications.unshift(n); save();
        return sendJson(res, 200, { notification: n });
      }
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  } catch (e) {
    sendJson(res, 500, { error: String(e.message || e) });
  }
});
server.listen(PORT, () => console.log('Dev Studio server running on port ' + PORT));

const PAGE = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>THE DS PRODUCTIONS</title>
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#0d0d0f">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="apple-touch-icon" href="/icon-192.png">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@800;900&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;font-family:Georgia,serif;background:#0d0d0f;color:#f4efe6}
.wrap{max-width:880px;margin:0 auto;padding:24px 18px 90px}
h1{letter-spacing:.18em;font-size:26px;margin:8px 0 2px;text-align:center}
.sub{text-align:center;color:#c9a86a;letter-spacing:.3em;font-size:11px;text-transform:uppercase}
.card{background:#17171b;border:1px solid #2b2b31;border-radius:16px;padding:20px;margin:18px 0;transition:transform .25s ease,box-shadow .25s ease}
.card:hover{transform:translateY(-2px);box-shadow:0 12px 32px rgba(0,0,0,.45)}
input,select{width:100%;padding:13px;margin:6px 0;border-radius:10px;border:1px solid #3a3a42;background:#0d0d0f;color:#fff;font-size:16px}
button{background:#c9a86a;color:#111;border:0;padding:13px 20px;border-radius:10px;font-weight:bold;cursor:pointer;width:100%;font-size:15px}
button.ghost{background:transparent;color:#c9a86a;border:1px solid #c9a86a;width:auto;padding:8px 14px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.ph{position:relative}.ph img{width:100%;height:180px;object-fit:cover;border-radius:10px;display:block}
.wm{position:absolute;right:8px;bottom:8px;font-size:10px;letter-spacing:.15em;color:rgba(255,255,255,.75);text-shadow:0 1px 4px #000}
.dl{display:block;text-align:center;margin-top:6px;color:#c9a86a;font-size:13px}
.msg{color:#e8b4b4;min-height:20px}.ok{color:#b7e3b7}
#studioBtn{position:fixed;right:14px;bottom:14px;width:auto;background:#222;color:#c9a86a;border:1px solid #c9a86a}
.hidden{display:none}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.album{border-top:1px solid #2b2b31;padding:12px 0}code{color:#c9a86a;font-size:17px}
#splash{position:fixed;inset:0;z-index:200;background:#060606;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;animation:splashBg 4s ease forwards}
#splash.done{opacity:0;visibility:hidden;pointer-events:none;transform:translateY(-3%);transition:opacity .55s ease,transform .55s ease,visibility 0s linear .55s}
.bar{position:absolute;left:0;right:0;height:7dvh;background:#000;z-index:3}
.bar.top{top:0;animation:barTop .5s ease 2.05s forwards}
.bar.bottom{bottom:0;animation:barBottom .5s ease 2.05s forwards}
.stage{position:relative;width:200px;height:150px;display:flex;align-items:center;justify-content:center;z-index:2}
.cam{position:absolute;width:150px;height:100px;border:3px solid #fff;border-radius:14px;animation:camLife 1.75s ease forwards}
.cam:before{content:"";position:absolute;top:-16px;left:18px;width:44px;height:14px;border:3px solid #fff;border-bottom:0;border-radius:8px 8px 0 0}
.lens{width:52px;height:52px;border:3px solid #fff;border-radius:50%;margin:20px auto;position:relative}
.lens-dot{position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;background:#fff;border-radius:50%;animation:lensSnap .3s ease .72s forwards}
.shutter{position:absolute;top:-24px;right:16px;width:20px;height:8px;background:#fff;border-radius:3px;animation:press .3s ease .66s forwards}
.flash{position:absolute;left:50%;top:46%;width:160px;height:160px;margin:-80px 0 0 -80px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.95) 0%,rgba(255,255,255,.45) 45%,rgba(255,255,255,0) 70%);opacity:0;animation:flashFire .5s ease-out .8s forwards}
.ring{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border:2px solid rgba(255,255,255,.8);border-radius:50%;opacity:0;animation:ringOut .6s ease-out .86s forwards}
.lockup{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2;animation:lockupColor 4s ease forwards}
.the{font-family:Montserrat,Arial,sans-serif;font-weight:800;font-size:15px;letter-spacing:.3em;opacity:0;animation:theIn .62s ease 1.98s forwards}
.ds{font-family:Montserrat,Arial,sans-serif;font-weight:900;font-size:96px;line-height:1;display:flex;align-items:flex-start}
.letter-d{display:inline-block;opacity:0;filter:blur(6px);animation:dIn .66s ease 1.6s forwards}
.letter-s{position:relative;display:inline-block;opacity:0;filter:blur(6px);animation:sForm .78s ease 1.22s forwards}
.cam-bump{position:absolute;top:-14px;left:50%;width:26px;height:10px;margin-left:-13px;background:currentColor;border-radius:5px 5px 0 0;opacity:0;animation:bumpIn .5s ease 1.9s forwards}
.productions{font-family:Montserrat,Arial,sans-serif;font-weight:800;font-size:17px;letter-spacing:.28em;text-align:right;width:130px;opacity:0;animation:prodIn .62s ease 2.06s forwards}
.rule{height:2px;background:currentColor;width:0;animation:ruleIn .65s ease 2.14s forwards}
@keyframes splashBg{0%,38%{background:#060606}64%,100%{background:#f4f2ef}}
@keyframes barTop{to{transform:translateY(-100%)}}
@keyframes barBottom{to{transform:translateY(100%)}}
@keyframes camLife{0%{opacity:0;filter:blur(6px);transform:scale(1.18)}15%{opacity:1;filter:blur(0);transform:scale(1)}70%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.3) rotate(-3deg)}}
@keyframes press{0%{transform:translateY(0)}50%{transform:translateY(4px)}100%{transform:translateY(0)}}
@keyframes lensSnap{to{transform:scale(.45)}}
@keyframes flashFire{0%{opacity:0;transform:scale(.5)}30%{opacity:.9}100%{opacity:0;transform:scale(1.6)}}
@keyframes ringOut{0%{opacity:.8;transform:scale(.6)}100%{opacity:0;transform:scale(2.2)}}
@keyframes sForm{0%{opacity:0;transform:scale(1.5);filter:blur(6px)}100%{opacity:1;transform:scale(1);filter:blur(0)}}
@keyframes dIn{0%{opacity:0;transform:translateX(-24px);filter:blur(6px)}100%{opacity:1;transform:translateX(0);filter:blur(0)}}
@keyframes bumpIn{0%{opacity:0;transform:translateY(6px)}100%{opacity:1;transform:translateY(0)}}
@keyframes theIn{0%{opacity:0;letter-spacing:.52em;transform:translateY(6px)}100%{opacity:1;letter-spacing:.3em;transform:translateY(0)}}
@keyframes prodIn{0%{opacity:0;transform:translateY(6px)}100%{opacity:1;transform:translateY(0)}}
@keyframes ruleIn{0%{width:0}100%{width:130px}}
@keyframes lockupColor{0%,45%{color:#f4f2ef}65%,100%{color:#0a0a0a}}
@media (prefers-reduced-motion: reduce){
#splash .cam,#splash .flash,#splash .ring,#splash .bar{display:none}
#splash .the,#splash .letter-d,#splash .letter-s,#splash .cam-bump,#splash .productions,#splash .rule{animation-duration:.01s;animation-delay:0s}
}
</style></head><body>
<div id="splash"><div class="bar top"></div><div class="bar bottom"></div>
<div class="stage"><div class="cam"><div class="shutter"></div><div class="lens"><div class="lens-dot"></div></div></div></div>
<div class="flash"></div><div class="ring"></div>
<div class="lockup"><div class="the">THE</div><div class="ds"><span class="letter-d">D</span><span class="letter-s"><span class="s-solid">S</span><i class="cam-bump"></i></span></div><div class="productions"><span>Productions</span></div><div class="rule"></div></div></div>
<div class="wrap">
<h1>THE DS PRODUCTIONS</h1><div class="sub">Photography Studio</div>
<div class="card"><h2>Client Gallery</h2>
<p>Enter the album code shared by the studio to view your photographs.</p>
<input id="code" placeholder="Album code, e.g. DS-XXXXXX" style="text-transform:uppercase">
<button onclick="openAlbum()">Open My Album</button><p class="msg" id="msg"></p>
<div id="albumView"></div></div>
<div class="card"><h2>Portfolio</h2><div class="grid" id="portfolio"></div></div>
<div class="card"><h2>Customer Care</h2>
<p>Phone: <a href="tel:7987306713" style="color:#c9a86a">7987306713</a> &nbsp;|&nbsp; <a href="tel:9243265197" style="color:#c9a86a">9243265197</a><br>Email: <a href="mailto:sonishyam287@gmail.com" style="color:#c9a86a">sonishyam287@gmail.com</a></p></div>
<div class="card hidden" id="studioPanel"><h2>Studio</h2>
<div id="loginBox"><input id="pin" type="password" placeholder="Studio PIN">
<button onclick="studioLogin()">Sign In</button></div>
<div id="studioBox" class="hidden">
<h3>Create Album</h3>
<input id="client" placeholder="Client name">
<select id="event"><option>Wedding</option><option>Haldi</option><option>Mehndi</option><option>Baraat</option><option>Pre-Wedding</option><option>Other</option></select>
<input id="phone" placeholder="Client phone (optional)">
<button onclick="createAlbum()">Create Album</button>
<h3>Albums</h3><div id="albums"></div>
<h3>Add Portfolio Photo</h3>
<select id="pfCat"><option>Wedding</option><option>Haldi</option><option>Mehndi</option><option>Baraat</option><option>Pre-Wedding</option></select>
<input type="file" id="pfFile" accept="image/*">
<button onclick="addPortfolio()">Add to Portfolio</button>
<h3>Booking Calendar</h3>
<input id="bClient" placeholder="Client name">
<div class="row">
<select id="bEvent"><option>Wedding</option><option>Haldi</option><option>Mehndi</option><option>Baraat</option><option>Pre-Wedding</option><option>Other</option></select>
<input id="bDate" type="date">
</div>
<input id="bVenue" placeholder="Venue (optional)">
<div class="row">
<select id="bPackage"></select>
<input id="bTotal" type="number" placeholder="Total price">
<input id="bAdvance" type="number" placeholder="Advance received">
</div>
<button onclick="createBooking()">Add Booking</button>
<p id="paySummary" style="color:#c9a86a"></p>
<div id="bookings"></div>
<h3>Package Price List</h3>
<div class="row"><input id="pkgName" placeholder="Package name"><input id="pkgPrice" type="number" placeholder="Price"></div>
<button onclick="addPackage()">Add Package</button>
<div id="packages"></div>
<h3>Notifications</h3>
<input id="ntTo" placeholder="To: All or client name">
<input id="ntMsg" placeholder="Message for client">
<input id="ntDate" type="date">
<button onclick="sendNotification()">Send Notification</button>
<div id="notifs"></div>
<p class="msg" id="smsg"></p></div></div>
</div>
<button id="studioBtn" onclick="document.getElementById('studioPanel').classList.toggle('hidden');window.scrollTo(0,document.body.scrollHeight)">Studio</button>
<script>
var PIN = sessionStorage.getItem('dsPin') || '';
function esc(s){return String(s||'').replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function api(path, opts){
  opts = opts || {}; opts.headers = opts.headers || {};
  opts.headers['Content-Type'] = 'application/json';
  if (PIN) opts.headers['x-studio-pin'] = PIN;
  return fetch(path, opts).then(function(r){
    return r.json().then(function(j){ if(!r.ok) throw new Error(j.error||'Error'); return j; });
  });
}
function openAlbum(){
  var code = document.getElementById('code').value.trim().toUpperCase();
  var msg = document.getElementById('msg'); msg.textContent = '';
  api('/api/album/' + encodeURIComponent(code)).then(function(j){
    var a = j.album, html = '';
    (j.notifications || []).forEach(function(n){
      html += '<p style="background:#241f16;border:1px solid #c9a86a;border-radius:10px;padding:10px;color:#f4efe6">' + esc(n.message) + (n.date ? ' <span style="color:#c9a86a">(' + esc(n.date) + ')</span>' : '') + '</p>';
    });
    html += '<h3>' + esc(a.client) + ' - ' + esc(a.event) + '</h3><div class="grid">';
    a.photos.forEach(function(ph){
      html += '<div class="ph"><img src="/files/' + ph + '">';
      if (a.download) html += '<a class="dl" href="/files/' + ph + '" download>Download original</a>';
      else html += '<span class="wm">THE DS PRODUCTIONS</span>';
      html += '</div>';
    });
    html += '</div>';
    if (!a.photos.length) html += '<p>Photos will appear here soon.</p>';
    if (!a.download) html += '<p>Downloads are locked. The studio will enable original downloads after confirmation.</p>';
    document.getElementById('albumView').innerHTML = html;
  }).catch(function(e){ msg.textContent = e.message; });
}
function loadPortfolio(){
  api('/api/portfolio').then(function(j){
    document.getElementById('portfolio').innerHTML = j.portfolio.map(function(x){
      return '<div class="ph"><img src="/files/' + x.photo + '"><span class="wm">' + esc(x.category) + '</span></div>';
    }).join('') || '<p>Portfolio photographs will appear here.</p>';
  }).catch(function(){});
}
function studioLogin(){
  PIN = document.getElementById('pin').value;
  api('/api/studio/login', {method:'POST', body: JSON.stringify({pin: PIN})}).then(function(){
    sessionStorage.setItem('dsPin', PIN);
    document.getElementById('loginBox').classList.add('hidden');
    document.getElementById('studioBox').classList.remove('hidden');
    loadAlbums(); loadBookings(); loadPackages(); loadNotifications();
  }).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function createAlbum(){
  api('/api/studio/albums', {method:'POST', body: JSON.stringify({
    client: document.getElementById('client').value,
    event: document.getElementById('event').value,
    phone: document.getElementById('phone').value
  })}).then(function(){ loadAlbums(); })
  .catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function loadAlbums(){
  api('/api/studio/albums').then(function(j){
    document.getElementById('albums').innerHTML = j.albums.map(function(a){
      var link = location.origin + '/?code=' + a.code;
      return '<div class="album"><b>' + esc(a.client) + '</b> - ' + esc(a.event) +
        '<br>Code: <code>' + a.code + '</code> | Photos: ' + a.photos.length +
        '<br><span style="word-break:break-all">' + link + '</span>' +
        '<div class="row" style="margin-top:8px">' +
        '<button class="ghost" onclick="copyText(\\'' + link + '\\')">Copy customer link</button>' +
        '<button class="ghost" onclick="toggleAlbum(\\'' + a.id + '\\',\\'open\\')">' + (a.open ? 'Close album' : 'Open album') + '</button>' +
        '<button class="ghost" onclick="toggleAlbum(\\'' + a.id + '\\',\\'download\\')">' + (a.download ? 'Lock downloads' : 'Allow downloads') + '</button></div>' +
        '<input type="file" multiple accept="image/*" onchange="uploadPhotos(\\'' + a.id + '\\', this)"></div>';
    }).join('') || '<p>No albums yet.</p>';
  }).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function copyText(t){ if (navigator.clipboard) navigator.clipboard.writeText(t); }
function toggleAlbum(id, field){
  api('/api/studio/albums/' + id + '/toggle', {method:'POST', body: JSON.stringify({field: field})})
    .then(loadAlbums);
}
function readFile(file){
  return new Promise(function(resolve){
    var r = new FileReader();
    r.onload = function(){ resolve(r.result); };
    r.readAsDataURL(file);
  });
}
function uploadPhotos(id, input){
  var files = Array.prototype.slice.call(input.files);
  var chain = Promise.resolve();
  files.forEach(function(f){
    chain = chain.then(function(){ return readFile(f); }).then(function(dataUrl){
      return api('/api/studio/albums/' + id + '/photos',
        {method:'POST', body: JSON.stringify({dataUrl: dataUrl})});
    });
  });
  chain.then(loadAlbums).catch(function(e){
    document.getElementById('smsg').textContent = e.message;
  });
}
function addPortfolio(){
  var f = document.getElementById('pfFile').files[0];
  if (!f) return;
  readFile(f).then(function(dataUrl){
    return api('/api/studio/portfolio', {method:'POST', body: JSON.stringify({
      category: document.getElementById('pfCat').value, dataUrl: dataUrl })});
  }).then(loadPortfolio).catch(function(e){
    document.getElementById('smsg').textContent = e.message;
  });
}
function loadBookings(){
  api('/api/studio/bookings').then(function(j){
    var total = 0, got = 0, count = 0;
    j.bookings.forEach(function(b){
      if (b.status !== 'cancelled') { total += b.total; got += b.advance; count++; }
    });
    document.getElementById('paySummary').textContent =
      'Payment Summary — Total Bookings: ' + count + ' | Advance Received: ₹' + got + ' | Balance Due: ₹' + (total - got);
    document.getElementById('bookings').innerHTML = j.bookings.map(function(b){
      var btns = '';
      if (b.status === 'upcoming') btns = '<button class="ghost" onclick="setBookingStatus(\\'' + b.id + '\\',\\'done\\')">Mark Shoot Complete</button><button class="ghost" onclick="setBookingStatus(\\'' + b.id + '\\',\\'cancelled\\')">Cancel</button>';
      else btns = '<button class="ghost" onclick="setBookingStatus(\\'' + b.id + '\\',\\'upcoming\\')">Move to Upcoming</button>';
      var statusLabel = b.status === 'done' ? 'Completed' : b.status === 'cancelled' ? 'Cancelled' : 'Upcoming';
      return '<div class="album"><b>' + esc(b.client) + '</b> - ' + esc(b.event) + ' - ' + esc(b.date) +
        '<br>' + esc(b.venue) + (b.package ? ' | ' + esc(b.package) : '') +
        '<br>Total: ₹' + b.total + ' | Advance: ₹' + b.advance + ' | Balance: ₹' + (b.total - b.advance) +
        ' | ' + statusLabel + '<div class="row" style="margin-top:8px">' + btns + '</div></div>';
    }).join('') || '<p>No bookings yet.</p>';
  }).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function createBooking(){
  api('/api/studio/bookings', {method:'POST', body: JSON.stringify({
    client: document.getElementById('bClient').value,
    event: document.getElementById('bEvent').value,
    date: document.getElementById('bDate').value,
    venue: document.getElementById('bVenue').value,
    package: document.getElementById('bPackage').value,
    total: document.getElementById('bTotal').value,
    advance: document.getElementById('bAdvance').value
  })}).then(loadBookings).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function setBookingStatus(id, status){
  api('/api/studio/bookings/' + id + '/status', {method:'POST', body: JSON.stringify({status: status})})
    .then(loadBookings);
}
function loadPackages(){
  api('/api/studio/packages').then(function(j){
    document.getElementById('bPackage').innerHTML = j.packages.filter(function(x){ return x.active; }).map(function(x){
      return '<option>' + esc(x.name) + ' - ₹' + x.price + '</option>';
    }).join('');
    document.getElementById('packages').innerHTML = j.packages.map(function(x){
      return '<div class="album"><b>' + esc(x.name) + '</b> - ₹' + x.price + ' - ' + (x.active ? 'Active' : 'Inactive') +
        ' <button class="ghost" onclick="togglePackage(\\'' + x.id + '\\')">' + (x.active ? 'Deactivate' : 'Activate') + '</button></div>';
    }).join('') || '<p>No packages yet.</p>';
  }).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function addPackage(){
  api('/api/studio/packages', {method:'POST', body: JSON.stringify({
    name: document.getElementById('pkgName').value,
    price: document.getElementById('pkgPrice').value
  })}).then(loadPackages).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function togglePackage(id){
  api('/api/studio/packages/' + id + '/toggle', {method:'POST', body: '{}'}).then(loadPackages);
}
function loadNotifications(){
  api('/api/studio/notifications').then(function(j){
    document.getElementById('notifs').innerHTML = j.notifications.map(function(n){
      return '<div class="album">To: <b>' + esc(n.to) + '</b>' + (n.date ? ' (' + esc(n.date) + ')' : '') + '<br>' + esc(n.message) + '</div>';
    }).join('') || '<p>No notifications yet.</p>';
  }).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
function sendNotification(){
  api('/api/studio/notifications', {method:'POST', body: JSON.stringify({
    to: document.getElementById('ntTo').value,
    message: document.getElementById('ntMsg').value,
    date: document.getElementById('ntDate').value
  })}).then(loadNotifications).catch(function(e){ document.getElementById('smsg').textContent = e.message; });
}
var splashEl = document.getElementById('splash');
var splashStart = Date.now();
var splashReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function dismissSplash(){ if (splashEl) splashEl.classList.add('done'); }
setTimeout(dismissSplash, splashReduced ? 1900 : 3980);
if (splashEl) splashEl.addEventListener('click', function(){ if (Date.now() - splashStart > 700) dismissSplash(); });
loadPortfolio();
var q = new URLSearchParams(location.search).get('code');
if (q) { document.getElementById('code').value = q; openAlbum(); }
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js').catch(function(){}); }
</script></body></html>`;
