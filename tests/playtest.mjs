// Local, blinded copies of the actual offline build. Never publish these files.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { randomInt, randomUUID } from 'node:crypto'
import { Mission } from '../src/engine/mission.ts'
import { fresh } from '../src/engine/content.ts'
import { hull } from '../src/engine/combat.ts'

const html = readFileSync('index.html', 'utf8')
if (html.split('eggWing=3.6;').length !== 2 || !html.includes('quackblitz.'))
  throw Error('Check the offline build before preparing trials')
const folder = '.context/playtest'
mkdirSync(folder, { recursive: true })
const order = randomInt(2) ? [3.4, 3.6] : [3.6, 3.4]
for (const [i, label] of ['A', 'B'].entries()) {
  const copy = html
    .replace('eggWing=3.6;', 'eggWing=' + order[i] + ';')
    .replaceAll('quackblitz.', 'trial-' + randomUUID() + '.')
  writeFileSync(folder + '/' + label + '.html', copy)
}
writeFileSync(folder + '/key.txt', 'A = ' + order[0] + '\nB = ' + order[1] + '\n')

// Draw actual collision centers and the egg-center contact boundaries at both radii.
const views = [-0.21, 0, 0.21].map((tilt) => {
  const m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), 480, 300)
  Object.assign(m.p, { x: 0, y: 0, tilt })
  m.lastPilot = { x: -3, y: 1 }
  m.previousTilt = tilt / 2
  const circles = hull(m).map(({ prev, now }, i) => {
    const circle = (p, r, color) =>
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + r + '" stroke="' + color + '"/>'
    return (
      circle(prev, i ? 7.6 : 10, '#9096a8') +
      '<line x1="' +
      prev.x +
      '" y1="' +
      prev.y +
      '" x2="' +
      now.x +
      '" y2="' +
      now.y +
      '" stroke="white"/>' +
      circle(now, i ? 7.6 : 10, '#59f2ff') +
      (i ? circle(now, 7.4, '#ffa14d') : '')
    )
  })
  return (
    '<figure><svg viewBox="-25 -15 50 32" stroke-width=".11" fill="none">' +
    circles.join('') +
    '<path d="M18.3 -15V17" stroke="white" stroke-dasharray=".6 .6"/></svg><figcaption>' +
    tilt +
    ' radians</figcaption></figure>'
  )
})
writeFileSync(
  folder + '/overlay.html',
  '<style>body{background:#121528;color:white;font:18px system-ui}figure{display:inline-block;width:31%;margin:1%}</style><p>Comet · Egg center contact · Grey previous, cyan 3.6, orange 3.4. Dashed path at +18.3.</p>' +
    views.join('')
)
