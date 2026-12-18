import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
export function hosted(html) {
  const manifest = {
    name: 'Quackvasion',
    short_name: 'Quackvasion',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#090927',
    background_color: '#090927',
    icons: [192, 512].map((n) => ({ src: '/icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png' }))
  }
  writeFileSync('dist/game.webmanifest', JSON.stringify(manifest))
  writeFileSync(
    'dist/index.html',
    html.replace('</head>', '<link rel="manifest" href="/game.webmanifest"></head>')
  )
  const hash = createHash('sha256')
  for (const file of [
    'dist/index.html',
    'dist/game.webmanifest',
    'dist/icon-192.png',
    'dist/icon-512.png',
    'scripts/worker.js'
  ])
    hash.update(readFileSync(file))
  writeFileSync(
    'dist/sw.js',
    readFileSync('scripts/worker.js', 'utf8').replace('BUILD_HASH', hash.digest('hex'))
  )
}
