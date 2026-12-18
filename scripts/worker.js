const prefix = 'quackvasion-shell-'
const version = prefix + 'BUILD_HASH'
const files = ['/', '/game.webmanifest', '/icon-192.png', '/icon-512.png']
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      try {
        for (const path of files) {
          const response = await fetch(path, { cache: 'reload', redirect: 'error' })
          const type = response.headers.get('content-type') || ''
          if (
            !response.ok ||
            !type.includes(path === '/' ? 'text/html' : path.endsWith('.png') ? 'image/png' : 'json')
          )
            throw Error('Incomplete shell')
          await cache.put(path, response)
        }
      } catch (error) {
        await caches.delete(version)
        throw error
      }
    })()
  )
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('Range')) return
  const path = u.pathname === '/index.html' ? '/' : u.pathname
  if (!files.includes(path)) return
  event.respondWith(caches.open(version).then(async (cache) => (await cache.match(path)) || fetch(r)))
})
