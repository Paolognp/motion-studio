const prefix = 'ms-' + self.registration.scope
const cacheName = prefix + '__VERSION__'
const known = __FILES__.map((file) => new URL(file, self.registration.scope).href)
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll(known.filter((url) => !url.endsWith('.wasm')))),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key.length === cacheName.length && key !== cacheName)
          await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const normalized = new URL(req.url)
  normalized.hash = ''
  if (req.mode === 'navigate') normalized.search = ''
  const url =
    normalized.href === self.registration.scope ? self.registration.scope + 'index.html' : normalized.href
  if (!known.includes(url)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      const hit = await cache.match(url)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok && res.status === 200)
        try {
          await cache.put(url, res.clone())
        } catch {}
      return res
    })(),
  )
})
