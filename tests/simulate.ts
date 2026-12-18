import { Recorder, verify } from '../src/engine/replay'
import { rockSpeed, rockX } from '../src/engine/director'
import { Mission, STEP } from '../src/engine/mission'
import { fresh, clockText } from '../src/engine/content'
import { idle, distance } from '../src/engine/entities'

const matrix = process.argv.includes('--matrix')
function runPilot(w: number, h: number, wing: boolean, offset = 0, cadence = 4) {
  const experimental = process.argv.includes('--feathers')
  const choice = process.argv.find((arg) => arg.startsWith('--upgrade='))?.split('=')[1]
  if (choice !== undefined && !/^[0123]{1,3}$/.test(choice)) throw Error('Use 0 for skip or 1–3 for traits')
  let picks = 0
  const mode = choice
    ? 'upgrades'
    : experimental
      ? 'feathers'
      : process.argv.includes('--arcade')
        ? 'arcade'
        : 'campaign'
  let m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), w, h, mode)
  // Optional practice pass isolates level-one damage and phase gates from
  // the campaign's reward distribution. The pilot still has to dodge.
  const practice = process.argv.includes('--bosses')
  let next = 12
  if (practice) m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }, next), w, h)
  if (process.argv.includes('--passes')) {
    const candidates = new Set<number>()
    const rewards = new Set<number>()
    m.passTrace = (id, event, part) => {
      console.log(m.tickId, id, event, part)
      if (event === 'candidate') candidates.add(id)
      if (event === 'contact') candidates.delete(id)
      if (event === 'reward') {
        if (!candidates.delete(id)) throw Error('reward without live candidate')
        if (rewards.has(id)) throw Error('duplicate reward')
        rewards.add(id)
      }
    }
  }
  const retries: Record<number, number> = {}
  let flockTicks = 0,
    emptyTicks = 0,
    emptyRun = 0,
    longestGap = 0
  const courierWaves = new Set<number>()
  const clears: number[] = []
  let hearts = 0,
    attempts = 0,
    maxGun = 1,
    bossTime = 0,
    n = 0
  const info: Record<string, unknown> = {}
  let formations = 0
  let maxObjects = 0
  const timing: number[] = []

  const hits: Record<string, number> = {}
  let lastReward = 0
  function monitor() {
    m.signal = (name) => {
      info[name] ??= +m.pilot.time.toFixed(2)
    }
    m.passTrace = (id, event) => {
      if (event === 'reward') lastReward = id
    }
  }
  if (!process.argv.includes('--passes')) monitor()
  const record = process.argv.includes('--record')
  if (record && (mode !== 'arcade' || !process.argv.includes('--single-run')))
    throw Error('Use --record with --single-run --arcade')
  const recorder = record ? new Recorder(m) : undefined
  const input = idle()
  let previous: { id: number; x: number } | undefined
  const stages = new Set(),
    bosses = new Set(),
    items = new Set(),
    enemies = new Set()
  for (; n < 60 * 60 * 130 && m.state !== 'won'; n++) {
    if (m.choosing) {
      const trait = Number(choice?.[picks++] ?? 0) - 1
      m.choose(m.traits.has(trait) ? -1 : trait)
    }
    if (matrix && (m.pilot.wave >= 6 || m.defeatTime)) break
    if (m.state === 'dead') {
      if ((retries[m.pilot.wave] ?? 0) > 45) {
        console.log(
          'stuck',
          m.phase,
          m.pilot.weapon,
          m.pilot.gun,
          m.checkpoint.lives,
          m.enemies.map((e) => [e.role, e.hp])
        )
        break
      }
      if (process.argv.includes('--single-run')) break
      ++attempts
      retries[m.pilot.wave] = (retries[m.pilot.wave] || 0) + 1
      // Coverage retries restore three lives on the same wave.
      m = new Mission({ ...m.checkpoint, lives: 3 }, w, h, mode)
      monitor()
    }
    if (m.defeatTime || m.finale) {
      recorder?.input(input)
      m.tick(input)
      recorder?.after()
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
    if (n % (m.boss ? 3 : cadence) === 0) {
      const p = m.p
      for (const d of m.drops) items.add(d.type)
      for (const e of m.enemies) enemies.add(e.kind)
      const loot = m.drops
        .filter((d) => d.y > h * 0.44 && d.y < p.y + 25)
        .sort((a, b) => distance(a, p) - distance(b, p))[0]
      const foe = m.enemies
        .filter((e) => m.hasTarget(e) && (!e.cargo || !m.enemies.some((a) => a.links?.includes(e.id))))
        .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
      // Use observed motion, since each boss now follows its own path.
      const core = m.boss ? m.enemies[0] : undefined
      const part = m.enemies.find(
        (e) =>
          e.kind === 'Part' &&
          (e.role === 'seal' ||
            (e.role === 'vent' && e.hot) ||
            (e.role === 'arm' && m.beams.some((b) => b.owner === e.id)))
      )
      const boss = part ?? core
      const speed = boss && previous?.id === boss.id ? (boss.x - previous.x) * 20 : 0
      previous = boss && { x: boss.x, id: boss.id }
      const retry = retries[m.pilot.wave] || 0
      const row = matrix ? m.bottom - offset : Math.min(m.bottom, h - 46 - (retry % 9) * 5)
      let aim = boss
        ? boss.x + (speed * (row - boss.y)) / Math.max(335, h * 1.18)
        : (loot?.x ?? foe?.x ?? p.x)
      if (boss && m.level.galaxy === 8 && retry) {
        // Lead a fast horizontal reversal less aggressively on subsequent attempts.
        aim -= ((speed * (row - boss.y)) / Math.max(335, h * 1.18)) * (Math.floor(retry / 9) * 0.2)
      }
      if (!boss && retry >= 2) {
        const offset = retry % 5
        aim = w * (0.5 + 0.39 * Math.sin(m.age * (0.35 + offset * 0.17) + retry))
      }
      const reach = Math.min(306, Math.max(190, m.span * 0.68))
      const lanes = m.beams
      if (lanes.length) {
        let safe = Infinity,
          preferred = aim
        for (let pos = 16; pos <= w - 16; pos += 3) {
          let cost = Math.abs(pos - aim) * 0.17 + Math.abs(pos - p.x) * 0.1
          for (const b of lanes) {
            const wait = Math.max(0.9 - b.age, 0)
            if (Math.abs(pos - p.x) > Math.max(14, reach * (wait - 0.08)) && wait > 0)
              cost += Math.max(0, Math.abs(pos - p.x) - reach * (wait - 0.08)) * 4
            for (let dt = wait; dt < Math.min(1.48, (b.duration ?? 1.65) - b.age + 0.04); dt += 0.09) {
              const x =
                b.x + (b.vx ?? 0) * (dt - wait) + (row - 30) * Math.tan(b.angle + b.spin * (dt - wait))
              if (dt >= p.immune && wait === 0 && (p.x - x) * (pos - x) < 0) cost += 3000
              const distance = Math.abs(pos - x)
              if (dt >= p.immune && distance < (b.radius ?? 4) + 14)
                cost += 100 + ((b.radius ?? 4) + 15 - distance) * 5
            }
          }
          if (cost < safe) {
            safe = cost
            preferred = pos
          }
        }
        aim = preferred
      }
      let best = Infinity,
        x = p.x
      for (let pos = 16; pos <= w - 16; pos += 5) {
        if (Math.abs(pos - p.x) > reach * 0.16) continue
        let cost = Math.abs(pos - aim) * 0.48 + Math.abs(pos - p.x) * 0.16 + Math.abs(pos - w / 2) * 0.08
        if (m.boss && m.level.galaxy === 6) cost -= Math.abs(pos - w / 2) * 0.08
        function avoid(at: number, seconds: number, radius: number) {
          if (seconds < -0.08 || seconds > 1.05 || seconds < p.immune - 0.1) return
          const dx = pos - p.x
          const predicted = p.x + Math.sign(dx) * Math.min(Math.abs(dx), Math.max(0, seconds) * reach)
          if (seconds < 0.18 && Math.min(p.x, predicted) < at && Math.max(p.x, predicted) > at) cost += 2000
          cost += (Math.max(0, radius - Math.abs(predicted - at)) * 9) / (0.18 + Math.max(0, seconds))
        }
        for (const egg of m.eggs) {
          const eta = (row - egg.y) / egg.vy
          let at = egg.x + eta * egg.vx
          if (egg.bounce && at < 5) at = 10 - at
          if (egg.bounce && at > w - 5) at = 2 * w - 10 - at
          // With angled volleys a wing can clip a bolt just before or after
          // it reaches the pilot's row. Predict the entire crossing.
          if (m.level.galaxy === 8 && boss && eta > p.immune - 0.1 && eta < 0.8) {
            for (let t = Math.max(0, eta - 0.11); t <= eta + 0.11; t += 0.025) {
              const pilot = p.x + Math.sign(pos - p.x) * Math.min(Math.abs(pos - p.x), reach * t)
              const separation = Math.hypot(
                (egg.x + egg.vx * t - pilot) / 21,
                (egg.y + egg.vy * t - row) / 15
              )
              cost += Math.max(0, 1.3 - separation) * 1800
            }
          }
          if (wing) {
            // Check the space behind the cockpit too, until the egg clears the back of the wings.
            if (eta <= 0.1 && p.immune <= 0) {
              for (let t = 0; t <= 0.27; t += 1 / 60) {
                const px = p.x + Math.sign(pos - p.x) * Math.min(Math.abs(pos - p.x), reach * t)
                const separation = Math.hypot(
                  (egg.x + egg.vx * t - px) / 20,
                  (egg.y + egg.vy * t - row - 5) / 13
                )
                cost += Math.max(0, 1.12 - separation) * 1600
              }
            }
          }
          avoid(at, eta, 24)
          if (eta > p.immune - 0.1 && eta < 0.45 && Math.abs(at - pos) < 21) cost += 1600
          if (eta > p.immune - 0.1 && eta < 0.29 && (at - p.x) * (at - pos) < 0) cost += 1500
        }
        if (lanes.length) cost += Math.abs(aim - pos) * 1.3

        for (const enemy of m.enemies) {
          if (enemy.kind === 'Rock') {
            const eta = (row - enemy.y) / (h * rockSpeed(enemy))
            const x = rockX(enemy, w / 2, m.span, enemy.age + eta)
            avoid(x, eta, enemy.w + 20)
            if (eta > -0.26 && eta < 0.28) avoid(enemy.x, 0.14, enemy.w + 19)
          }
          if (
            enemy.dive >= 0 &&
            enemy.y > row - 85 &&
            enemy.y < row + 20 &&
            Math.abs(enemy.target - pos) < 30
          )
            cost += 2000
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
      if (m.boss && lanes.length && !m.eggs.length) x = aim
      if (m.boss && lanes.length && m.level.galaxy === 5) {
        const shadows = lanes
          .slice(1)
          .map((beam, i) => (lanes[i].x + lanes[i].radius! + beam.x - beam.radius!) / 2)
        if (shadows.length) x = shadows.sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0]
      }
      if (m.boss && lanes.length && m.level.galaxy === 3) {
        const live = lanes.find((b) => b.age >= 0.9)
        const next = lanes.at(-1)!
        const edge = next.radius! + 21
        if (live) x = live.x + (p.x > live.x ? edge : -edge)
        else if (Math.abs(p.x - next.x) < edge) x = next.x + (p.x > next.x ? edge : -edge)
        else x = Math.min(w - 18, Math.max(18, aim))
      }
      // Follow the moving warning, then cut back behind the beam to fire.
      if (boss && m.level.galaxy === 9 && m.phase === 2 && lanes.length) {
        const beam = lanes[0]
        const direction = Math.sign(beam.vx!)
        const center = w / 2
        const margin = (beam.radius ?? 4) + 26
        if (beam.age < 0.9) x = aim
        else if ((p.x - beam.x) * direction > 0) {
          x =
            center + direction * Math.max((aim - center) * direction, (beam.x - center) * direction + margin)
        } else {
          x =
            center + direction * Math.min((aim - center) * direction, (beam.x - center) * direction - margin)
        }
      }
      if (boss && m.level.galaxy === 9 && m.phase === 4 && lanes.length && lanes[0].age < 1.38) {
        const b = lanes[0]
        x = w / 2 - Math.sign(b.vx!) * w * 0.418
      }
      input.target = { x, y: row }
      if (!practice && m.pilot.charge >= 100 && m.enemies.length) m.activate()
    }
    const was = m.boss,
      g = m.level.galaxy,
      age = m.age,
      lives = m.pilot.lives,
      phase = m.phase
    const count = m.hits
    const squads = m.squads
    const startTick = matrix ? 0 : performance.now()
    recorder?.input(input)
    m.tick(input)
    recorder?.after()
    if (!matrix) timing.push(performance.now() - startTick)
    if (m.squads > squads) formations += m.squads - squads
    if (m.drops[0]) info.firstPickupOffer ??= +m.pilot.time.toFixed(2)
    maxObjects = Math.max(
      maxObjects,
      m.enemies.length + m.shots.length + m.eggs.length + m.beams.length + m.drops.length + m.particles.length
    )
    if (m.lastHit && m.hits > count) hits[m.lastHit.kind] = (hits[m.lastHit.kind] || 0) + 1
    if (process.env.DEBUG && was && (phase !== m.phase || m.victoryTime > 3.49))
      console.log('phase', g, phase, Math.round(age), m.pilot.weapon, m.tier)
    if (was && (!m.boss || (m.victoryTime && m.victoryTime > 3.47 && !clears[9]))) clears[g] = Math.round(age)
    if (practice && !m.boss) {
      next += 12
      m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }, next), w, h)
      previous = undefined
    }
    if (!practice) hearts += Math.max(0, m.pilot.lives - lives)
    maxGun = Math.max(m.pilot.gun, maxGun)
    if (m.shots.length > 450 || m.enemies.length > 100 || !Number.isFinite(m.p.x))
      throw Error('Entity bound exceeded')
  }
  timing.sort((a, b) => a - b)
  const summary = {
    w,
    h,
    wing,
    offset,
    cadence,
    formations,
    maxObjects,
    featherKills: m.featherKills,
    medianTickMs: timing[Math.floor(timing.length / 2)],
    p95TickMs: timing[Math.floor(timing.length * 0.95)],
    ship: m.pilot.ship,
    stage: m.level.stage,
    squads: m.squads,
    hits,
    lastReward,
    lastHit: m.lastHit,
    info,
    wave: m.pilot.wave,
    restarts: attempts
  }
  if (matrix) {
    console.log(JSON.stringify(summary))
    return m.pilot.wave >= 6
  }
  if (recorder) {
    const json = JSON.stringify(recorder.finish())
    const before = performance.now()
    const { positions } = verify(JSON.parse(json), recorder.initial)
    console.log({ replayBytes: json.length, points: positions.length, verifyMs: performance.now() - before })
  }
  console.log({
    summary,
    policy: wing ? 'wing' : 'original',
    coverage: !process.argv.includes('--single-run'),
    w,
    galaxy4: {
      emptyPercent: +((100 * emptyTicks) / Math.max(1, flockTicks)).toFixed(1),
      longestGapSeconds: +(longestGap * STEP).toFixed(2),
      courierWaves: [...courierWaves]
    },
    waveRestarts: retries,
    uninterrupted: attempts === 0 && m.state === 'won',
    clears,
    hearts,
    near: m.pilot.near,
    score: m.pilot.score,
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
  if (m.state !== 'won') {
    console.error(
      'Unfinished fight',
      m.pilot.weapon,
      m.phase,
      m.enemies.map((e) => [e.role, e.hp]),
      m.p.x
    )
    process.exitCode = 1
  }
}
if (matrix) {
  for (const wing of [false, true]) {
    let reached = 0
    for (const [w, h] of [
      [480, 300],
      [533, 300],
      [620, 300],
      [240, 520],
      [240, 427]
    ])
      for (let row = 0; row <= 50; row += 5)
        for (const cadence of [4, 6, 9, 12]) if (runPilot(w, h, wing, row, cadence)) reached++
    console.error({ wing, reached })
  }
} else {
  const width = Number(process.argv[2] || 480)
  runPilot(width, width < 300 ? 520 : 300, process.argv.includes('--wing'))
}
