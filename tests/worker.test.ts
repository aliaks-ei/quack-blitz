import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
test('worker caches only shell and leaves API, range, foreign and optional requests alone', async () => {
  const events: Record<string, Function> = {},
    cache = new Map()
  const source = readFileSync('scripts/worker.js', 'utf8')
  runInNewContext(source, {
    URL,
    location: { origin: 'https://test' },
    self: { addEventListener: (k: string, f: Function) => (events[k] = f) },
    caches: { open: async () => ({ put: cache.set.bind(cache), match: cache.get.bind(cache) }) },
    fetch: async (path: string) =>
      new Response(path, {
        headers: {
          'content-type':
            path === '/' ? 'text/html' : path.endsWith('.png') ? 'image/png' : 'application/manifest+json'
        }
      })
  })
  let promise: Promise<Response> | undefined
  events.install({ waitUntil: (p: Promise<Response>) => (promise = p) })
  await promise
  assert.equal(cache.size, 4)
  for (const path of ['/weekly/current', '/music/a', '/unknown', 'https://foreign/', '/index.html', '/']) {
    promise = undefined
    events.fetch({
      request: new Request(new URL(path, 'https://test'), {
        headers: path === '/index.html' ? { Range: 'bytes=0-5' } : {}
      }),
      respondWith: (p: Promise<Response>) => (promise = p)
    })
    assert.equal(!!promise, path === '/')
  }
})
