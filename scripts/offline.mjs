import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// The live site fetches one track at a time. The downloadable game works from file://.
let html = readFileSync('dist/index.html', 'utf8')
for (const file of readdirSync('dist/music').filter((file) => file.endsWith('.mp3'))) {
  const url = '/music/' + file
  if (!html.includes(url)) throw new Error('Unreferenced soundtrack file ' + file)
  html = html.replaceAll(url, 'data:audio/mpeg;base64,' + readFileSync('dist' + url, 'base64'))
}
if (html.includes('/music/')) throw new Error('Missing offline music')
writeFileSync('index.html', html)
