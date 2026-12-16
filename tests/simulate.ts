import { Mission, STEP } from '../src/engine/mission'
import { fresh, clockText } from '../src/engine/content'
import { idle, distance } from '../src/engine/entities'

const w = Number(process.argv[2] || 480),
  h = w < 300 ? 520 : 300
let m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), w, h)
const retries: Record<number, number> = {}
let flockTicks = 0,
  emptyTicks = 0,
  emptyRun = 0,
  longestGap = 0
const courierWaves = new Set<number>()
let attempts = 0,
  maxGun = 1,
  bossTime = 0,
  n = 0
const input = idle()
let previous: { id: number; x: number } | undefined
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
  if (m.defeatTime) {
    m.tick(input)
    continue
  }
  if (m.level.galaxy === 3 && m.level.stage === 'Flock') {
    flockTicks++
    if (m.sentCourier) courierWaves.add(m.pilot.wave)
    if (m.enemies.some(m.hasTarget)) emptyRun = 0
    else {
      emptyTicks++
      longestGap = Math.max(longestGap, ++emptyRun)
    }
  } else emptyRun = 0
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
      .filter((e) => e.y > 25 && !e.cargo)
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    // Use observed motion, since each boss now follows its own path.
    const boss = m.boss ? m.enemies[0] : undefined
    const speed = boss && previous?.id === boss.id ? (boss.x - previous.x) * 7.5 : 0
    previous = boss && { x: boss.x, id: boss.id }
    const retry = retries[m.pilot.wave] || 0
    const row = h - 46 - (retry % 4) * 6
    const aim = boss
      ? boss.x + (speed * (row - boss.y)) / Math.max(335, h * 1.18)
      : (loot?.x ?? foe?.x ?? p.x)
    const reach = Math.min(306, Math.max(190, m.span * 0.68))
    let best = Infinity,
      x = p.x
    for (let pos = 16; pos <= w - 16; pos += 5) {
      if (Math.abs(pos - p.x) > reach * 0.16) continue
      let cost = Math.abs(pos - aim) * 0.48 + Math.abs(pos - p.x) * 0.16 + Math.abs(pos - w / 2) * 0.08
      function avoid(at: number, seconds: number, radius: number) {
        if (seconds < -0.08 || seconds > 1.05 || seconds < p.immune - 0.1) return
        const dx = pos - p.x
        const predicted = p.x + Math.sign(dx) * Math.min(Math.abs(dx), Math.max(0, seconds) * reach)
        if (seconds < 0.18 && Math.min(p.x, predicted) < at && Math.max(p.x, predicted) > at) cost += 2000
        cost += (Math.max(0, radius - Math.abs(predicted - at)) * 9) / (0.18 + Math.max(0, seconds))
      }
      for (const egg of m.eggs) {
        const eta = (row - egg.y) / egg.vy
        avoid(egg.x + eta * egg.vx, eta, 19)
      }
      for (const beam of m.beams) {
        for (let dt = Math.max(0.9 - beam.age, 0); dt < 1.65 - beam.age; dt += 0.12)
          avoid(
            beam.x +
              (row - 30) * Math.tan(beam.angle + beam.spin * Math.max(0, dt - Math.max(0, 0.9 - beam.age))),
            dt,
            21
          )
      }
      for (const enemy of m.enemies) {
        if (enemy.kind === 'Rock') {
          const eta = (row - enemy.y) / (h * (0.27 + enemy.level.difficulty * 0.14))
          const x = w / 2 + enemy.lane * m.span + Math.sin((enemy.age + eta) * 3 + enemy.id) * 7
          avoid(x, eta, 24)
          if (eta > -0.2 && eta < 0.23) avoid(enemy.x, 0.14, 24)
        }
        if (enemy.dive >= 0)
          avoid(
            enemy.target,
            0.63 +
              (1.65 - enemy.level.difficulty * 0.4) *
                Math.sqrt(Math.max(0, (row - enemy.spawnY) / (h + 28 - enemy.spawnY))) -
              enemy.dive,
            30
          )
      }
      if (cost < best) {
        best = cost
        x = pos
      }
    }
    input.target = { x, y: row }
    if (m.pilot.charge >= 100 && m.enemies.length) m.activate()
  }
  m.tick(input)
  maxGun = Math.max(m.pilot.gun, maxGun)
  if (m.shots.length > 450 || m.enemies.length > 100 || !Number.isFinite(m.p.x))
    throw Error('Entity bound exceeded')
}
console.log({
  w,
  galaxy4: {
    emptyPercent: +((100 * emptyTicks) / flockTicks).toFixed(1),
    longestGapSeconds: +(longestGap * STEP).toFixed(2),
    courierWaves: [...courierWaves]
  },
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
