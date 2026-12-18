import {hosted} from './pwa.mjs'
import { inlineShell } from './shell.mjs'
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

// The live site fetches one track at a time. The downloadable game works from file://.
copyFileSync('docs/media/social-preview.png', 'dist/social-preview.png')
let html = inlineShell('dist')
hosted(html)
const previews = readdirSync('dist/previews')
  .filter((p) => p.endsWith('.webm'))
  .sort()
if (previews.length !== 18) throw Error('Expected all 18 guide clips')
const embeds = previews
  .flatMap((clip) => [clip, clip.replace('.webm', '.jpg')])
  .map((file) => {
    const data = readFileSync('dist/previews/' + file, 'base64')
    const type = file.endsWith('.jpg') ? 'image/jpeg' : 'video/webm'
    return (
      '<script type="application/octet-stream" id="clip-' +
      file +
      '">data:' +
      type +
      ';base64,' +
      data +
      '</script>'
    )
  })
html = html.replace('</body>', () => embeds.join('') + '</body>')
for (const file of readdirSync('dist/music').filter((file) => file.endsWith('.mp3'))) {
  const url = '/music/' + file
  if (!html.includes(url)) throw new Error('Unreferenced soundtrack file ' + file)
  html = html.replaceAll(url, 'data:audio/mpeg;base64,' + readFileSync('dist' + url, 'base64'))
}
if (html.includes('/music/')) throw new Error('Missing offline music')
writeFileSync('index.html', html)
