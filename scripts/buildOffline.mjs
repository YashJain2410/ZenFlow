import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const clientDirectory = path.resolve('dist/client');
const staticAssets = readdirSync(path.join(clientDirectory, 'assets')).sort().map(name => '/assets/' + name);
const publicAssets = ['/manifest.webmanifest', '/favicon.png', '/icon-192.png', '/icon-512.png'];
const assets = ['/', '/index.html', ...publicAssets, ...staticAssets];
const revisionHash = createHash('sha256')
  .update(JSON.stringify(assets))
  .update(readFileSync(path.join(clientDirectory, 'index.html')))
  .update(readFileSync('scripts/buildOffline.mjs'));
for (const asset of publicAssets) {
  revisionHash.update(readFileSync(path.join(clientDirectory, asset.slice(1))));
}
const revision = revisionHash.digest('hex').slice(0, 16);

const worker = `
const prefix = 'panicanchor-shell:';
const shell = prefix + ${JSON.stringify(revision)};
const assets = ${JSON.stringify(assets)};
const precache = new Set(assets);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(shell).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== shell).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'PANICANCHOR_OFFLINE_STATUS') event.ports[0]?.postMessage({ ready: true });
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(shell).then(cache => cache.match('/index.html'))));
  } else if (precache.has(url.pathname) && !url.search) {
    event.respondWith(caches.open(shell).then(cache => cache.match(request)).then(cached => cached || fetch(request)));
  }
});
`;
writeFileSync(path.join(clientDirectory, 'sw.js'), worker.trimStart());
