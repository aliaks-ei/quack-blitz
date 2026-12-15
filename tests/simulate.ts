import { Mission, STEP } from '../src/engine/mission'
import { fresh, clockText } from '../src/engine/content'
import { idle, distance } from '../src/engine/entities'

const w = Number(process.argv[2] || 480),
  h = w < 300 ? 520 : 300
let m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), w, h)
const retries: Record<number, number> = {}
let attempts = 0,
  maxGun = 1,
  bossTime = 0,
  n = 0
const input = idle()
let dodge = 0,
  escapeX = 0
const stages = new Set(),
  bosses = new Set(),
  items = new Set(),
  enemies = new Set()
for (; n < 60 * 60 * 130 && m.state !== 'won'; n++) {
  if (m.state === 'dead') {
    ++attempts
    retries[m.pilot.wave] = (retries[m.pilot.wave] || 0) + 1
    m = new Mission({ ...m.checkpoint, lives: 3 }, w, h)
  }
  stages.add(m.level.stage)
  if (m.boss) {
    bossTime += STEP
    bosses.add(m.level.foe)
  }
  if (n % 8 === 0) {
    const p = m.p
    for (const d of m.drops) items.add(d.type)
    for (const e of m.enemies) enemies.add(e.kind)
    const loot = m.drops
      .filter((d) => d.y > h * 0.44 && d.y < p.y + 25)
      .sort((a, b) => distance(a, p) - distance(b, p))[0]
    const foe = m.enemies
      .filter((e) => e.y > 25)
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    const danger =
      m.eggs.find(
        (a) => a.y >= p.y - 44 && a.y < p.y + 4 && Math.abs(a.x + (a.vx * (p.y - a.y)) / a.vy - p.x) < 20
      ) || m.enemies.find((a) => a.y >= p.y - 70 && a.y <= p.y + 8 && Math.abs(a.x - p.x) < 30)
    const boss = m.enemies[0]
    let x =
      boss?.kind === 'Boss'
        ? w / 2 + (m.span * 0.5 - 50) * 0.8 * Math.sin(boss.orbit + 0.39 * (0.51 + m.phase * 0.07))
        : (loot?.x ?? foe?.x ?? p.x)
    if (!p.immune && (danger || m.beams.some((b) => Math.abs(b.x - p.x) < 46))) {
      dodge = n + 34
      escapeX = p.x + (p.x > w / 2 ? -64 : 64)
    }
    if (n < dodge) x = escapeX
    if (attempts > 0 && m.boss) x += Math.sin(n * 0.012) * (attempts % 3) * 16
    if (m.level.stage === 'Asteroids' || m.level.stage === 'Meteors') {
      // Prefer the closest safe gap instead of following a falling obstacle.
      let best = -Infinity
      for (let pos = 22; pos <= w - 22; pos += 8) {
        let cost = Math.abs(pos - p.x) * 0.46 + Math.abs(pos - w / 2) * 0.07
        for (const e of m.enemies) {
          if (e.y < p.y - h * 0.29 || e.y > p.y + 21) continue
          cost += Math.max(0, 39 - Math.abs(e.x - pos)) * 4
        }
        if (-cost > best) {
          best = -cost
          x = pos
        }
      }
    }
    input.target = { x, y: h - 55 }
    if (m.pilot.charge >= 100 && m.enemies.length) m.activate()
  }
  m.tick(input)
  maxGun = Math.max(m.pilot.gun, maxGun)
  if (m.shots.length > 450 || m.enemies.length > 100 || !Number.isFinite(m.p.x))
    throw Error('Entity bound exceeded')
}
console.log({
  w,
  retries,
  state: m.state,
  wave: m.pilot.wave,
  wall: clockText(n * STEP),
  campaign: clockText(m.pilot.time),
  bosses: clockText(bossTime),
  attempts,
  kills: m.pilot.kills,
  perfect: m.pilot.perfect,
  maxGun,
  stages: stages.size,
  bossTypes: bosses.size,
  items: items.size,
  enemies: enemies.size
})
if (m.state !== 'won') process.exitCode = 1
