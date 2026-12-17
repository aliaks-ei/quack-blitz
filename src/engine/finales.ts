import type { Mission } from './mission'
import type { Enemy } from './entities'
import { clamp } from './content'
import { spawn } from './director'
const { abs, sin, cos, min, max } = Math
const modules = ['scepter', 'vent', 'nest', 'speaker', 'shell', 'sun', 'claw', 'arm', 'echo', 'seal']
const health = [275, 346, 405, 340, 490, 398, 545, 600, 576, 1050]
const hints = [
  'Follow the crown',
  'Break the hot vent',
  'Aim at the pulsing nest',
  'Follow the dark lane',
  'Break the shell',
  'Stay in shadow',
  'Follow the arrows',
  'Shoot the bright tip',
  'Follow the solid trail',
  'Break both seals'
]
export function bossHP(m: Mission) {
  const g = m.level.galaxy
  return Math.round(health[g] * (m.width < 335 ? (g === 9 ? 0.848 : 0.93) : 1) * (m.pilot.day ? 0.42 : 1))
}
export function attach(m: Mission) {
  const g = m.level.galaxy
  for (const side of [-1, 1]) {
    const e = spawn(m, 'Part', 0)
    e.side = side
    e.role = modules[g]
    e.w = e.h = g === 9 ? m.span * 0.042 : 11
    e.hp = e.max = Math.round((g === 9 ? 42 : 16 + g * 1.6) * (m.pilot.day ? 0.48 : 1))
    e.hot = g !== 1 || side === -1
  }
}
export function gate(m: Mission) {
  return (m.level.galaxy === 9 ? [0.7, 0.4, 0.15, 0] : [0.5, 0])[m.phase - 1] ?? 0
}
const live = (m: Mission) => m.enemies.filter((e) => e.kind === 'Part' && e.hp > 0 && e.level === m.level)
export function guarded(m: Mission, e: Enemy) {
  if (e.kind === 'Part') return e.role === 'vent' && !e.hot
  if (e.kind !== 'Boss') return false
  if (e.age < 1.4 || m.locked > 0 || e.hp <= gate(m) * e.max + 1e-7) return true
  switch (e.level.galaxy) {
    case 1:
      return !m.window && live(m).some((p) => p.hot)
    case 9:
      return m.phase === 4 && !m.window
    default:
      return false
  }
}
export function partBroken(m: Mission, e: Enemy) {
  const remaining = live(m)
  switch (e.role) {
    case 'vent':
      for (const b of m.beams)
        if (b.owner === e.id) {
          b.duration = b.age
          m.burst({ x: b.x, y: 48 }, '#ff734a')
        }
      if (remaining[0]) remaining[0].hot = true
      m.window = 2
      break
    case 'shell':
      m.polarity *= -1
      m.window = 2
      break
    case 'arm':
      for (const b of m.beams) if (b.owner === e.id) b.duration = b.age
      break
  }
}
export function advance(m: Mission, chief: Enemy, dt: number) {
  m.locked = max(0, m.locked - dt)
  m.window = max(0, m.window - dt)
  if (m.level.galaxy === 9 && m.phase === 4 && m.attack && m.nextEgg <= 1.37 && m.nextEgg > 0.17)
    m.window = m.nextEgg - 0.17
  if (m.level.galaxy === 1 && m.attack && m.nextEgg <= 2 && m.nextEgg + dt > 2 && m.phase === 2) m.window = 2
  if (m.warn > 0 && (m.warn -= dt) <= 0) wall(m)
  if (chief.age < 1.4 || !gate(m) || chief.hp > chief.max * gate(m) + 1e-6) return
  if (m.level.galaxy === 9 && m.phase === 1 && live(m).length) return
  m.phase++
  m.phaseClean = !m.blitz
  m.attack = 0
  m.locked = 0.72
  m.nextEgg = 1
  m.window = 0
  const g = m.level.galaxy
  if (g === 5 && live(m).length === 2) {
    const part = live(m)[0]
    part.hp = 0
    part.end = 'transformed'
    m.burst(part, '#ff9944', 18)
  }
  if (g === 2 && live(m).length === 2) {
    const fake = live(m)[1]
    fake.role = 'decoy'
    fake.hatch = undefined
    fake.hot = false
  } else if (g === 2 && live(m).length < 2) {
    const decoy = spawn(m, 'Part', 0)
    decoy.role = 'decoy'
    decoy.side = -(live(m)[0]?.side ?? 1)
    decoy.x = chief.x + decoy.side * 39
    decoy.y = chief.y + 12
    m.burst(decoy, '#fac1ff')
  }
  const title = g === 9 ? ['', 'Wing gates', 'Gravity well', 'Starfall', 'Last light'][m.phase] : 'Phase 2'
  m.message(
    title,
    1.2,
    g === 9 ? ['', '', 'Resist the pull', 'Break the meteors', 'Strike the open eye'][m.phase] : hints[g],
    true
  )
  m.fx('phase')
}
export function force(m: Mission) {
  if (!m.boss || m.victoryTime) return 0
  const x = m.p.x,
    c = m.width / 2
  if (m.level.galaxy === 9 && m.phase === 2) return clamp((c - x) * 0.78, -85, 85)
  if (
    m.level.galaxy === 6 &&
    (m.phase === 1 || m.nextEgg < 1.55) &&
    live(m).some((e) => e.side === Math.sign(x - c))
  )
    return m.polarity * 56
  return 0
}
function projectile(
  m: Mission,
  x: number,
  y: number,
  vx: number,
  vy: number,
  kind: 'egg' | 'shard' | 'bolt' = 'egg'
) {
  if (m.eggs.length >= 14) return
  m.eggs.push({ source: m.level.foe, kind, x, y, vx, vy, angle: 0, near: false, odd: false })
}
function wall(m: Mission) {
  const g = m.level.galaxy,
    parts = live(m),
    c = m.width / 2
  const opening = max(47, m.span * (g === 0 ? 0.15 : 0.12)) + (g === 0 ? (2 - parts.length) * 13 : 0)
  const count = Math.floor(m.span / 26)
  for (let i = 0; i < count; i++) {
    const x = c + m.span * ((i + 0.5) / count - 0.5)
    if (abs(x - m.gap) < opening) continue
    if (g === 9 && m.phase === 1 && !parts.some((e) => e.side === Math.sign(x - c))) continue
    projectile(
      m,
      x,
      -14,
      g === 9 && m.phase === 1 ? Math.sign(x - c) * -7 : 0,
      m.height * (g === 9 ? 0.49 : 0.38)
    )
  }
  if (g === 0 && m.phase === 2 && m.attack % 2 === 0 && m.enemies.length < 7) {
    const e = spawn(m, 'Diver', -0.25, 1)
    e.target = m.previousGap
    e.cool = 0.8
    e.links = [m.enemies[0].id]
  }
}
export function attack(m: Mission, e: Enemy) {
  const g = m.level.galaxy,
    phase = m.phase,
    b = ++m.attack,
    side = b % 2 ? 1 : -1
  const parts = live(m),
    s = m.span,
    c = m.width / 2,
    h = m.height
  const beam = (x: number, spin = 0, radius = 4, owner?: number, duration = 1.65, vx = 0) => {
    m.beams.push({
      x,
      angle: 0,
      spin: spin * min(1, s / h),
      age: 0,
      radius,
      owner,
      duration,
      vx,
      source: m.level.foe
    })
  }
  const fan = (x: number, y: number, n: number, aim = 0, kind: 'bolt' | 'shard' | 'egg' = 'egg') => {
    for (let i = 0; i < n; i++) {
      const angle = aim + (i - (n - 1) / 2) * 0.27
      projectile(m, x, y, h * 0.41 * sin(angle), h * 0.41 * cos(angle), kind)
    }
  }
  const mark = () => {
    m.previousGap = m.gap
    m.gap = c + s * [-0.24, 0, 0.24, 0][b % 4]
    m.warn = 0.78
  }
  m.nextEgg = s < 300 ? 2.45 : 2.1
  switch (g) {
    case 0:
      mark()
      break
    case 1: {
      const vent = parts[b % max(1, parts.length)]
      for (const p of parts) p.hot = p === vent
      if (vent) {
        if (phase === 2 && parts.length > 1) m.nextEgg = 1.93
        beam(vent.x, -vent.side * 0.39, 4, vent.id)
        if (phase === 2 && parts.length === 1) {
          beam(vent.x - vent.side * 30, vent.side * 0.3, 4, vent.id, 2.4)
          m.beams.at(-1)!.age = -0.72
          m.nextEgg = 5.12
        }
      } else if (b % 2) beam(e.x, side * 0.44)
      else fan(e.x, e.y, 3, side * 0.25, 'bolt')
      break
    }
    case 2: {
      const nests = parts.filter((p) => p.role === 'nest')
      if (m.enemies.length < 9)
        for (const [i, p] of nests.entries())
          if (phase === 1 || i === b % nests.length) p.hatch = (phase === 2 ? 0.94 : 0.72) + i * 0.55
      fan(e.x, e.y, phase + 1, side * 0.3)
      break
    }
    case 3: {
      if (phase === 2 && b % 4 === 0) m.polarity *= -1
      if (phase !== 2 || b % 4) m.beat = (m.beat + 3 + m.polarity) % 3
      beam(c + (m.beat - 1) * s * 0.31, 0, s * 0.088, undefined, 1.48)
      m.nextEgg = 1.26
      break
    }
    case 4: {
      const a = sin(b * 0.64) * 0.65 * m.polarity
      if (phase === 2 && parts.length && b % 3 === 0) {
        m.polarity *= -1
        m.window = 0.78
      }
      fan(e.x, e.y, phase + 2, a, 'shard')
      m.nextEgg = 1.18
      break
    }
    case 5: {
      // Paint the complement of the safe shadows. All strips travel together.
      const offset = side * s * 0.09
      const fork = parts.length === 2 || (phase === 2 && b % 3 === 1)
      const safe = fork ? [c - s * 0.23, c + s * 0.23] : [c + offset]
      if (fork && phase === 2) {
        m.gap = c - side * s * 0.23
        m.window = 2.1
        m.nextEgg = 2.48
      }
      const half = max(phase === 2 ? 39 : 44, s * 0.14)
      let left = c - s * 0.65
      for (const x of [...safe, c + s * 0.65 + half]) {
        if (x - half > left)
          beam(
            (left + x - half) / 2,
            0,
            (x - half - left) / 2,
            undefined,
            1.7,
            -offset * (phase === 2 ? 1.65 : 1)
          )
        left = x + half
      }
      break
    }
    case 6: {
      m.polarity = side
      beam(c + (phase === 2 ? 0 : side * s * 0.22), 0, s * 0.067)
      if (phase === 2) fan(e.x, e.y, 2, side * 0.56, 'bolt')
      break
    }
    case 7: {
      const arm = parts[b % max(1, parts.length)]
      if (arm && !m.beams.some((v) => v.owner === arm.id)) {
        arm.target = c + side * s * 0.24
        const pin = phase === 2 && b % 2 && parts.length === 2
        beam(arm.target, 0, 10, arm.id, pin ? 5.2 : 2.1)
        if (phase === 2 && parts.length === 2) m.nextEgg = 1.58
      } else fan(e.x, e.y, 3, side * 0.21)
      break
    }
    case 8: {
      const lane = clamp(Math.atan2(m.p.x - e.x, m.p.y - e.y), -0.55, 0.55)
      fan(e.x, e.y, 3, lane, 'bolt')
      if (phase === 2 && b > 1)
        for (const echo of parts) {
          echo.target = e.target
          echo.hatch = 0.68
        }
      e.target = lane
      m.polarity *= -1
      break
    }
    case 9:
      if (phase === 1) {
        mark()
        m.nextEgg = 1.8
      }
      if (phase === 2) {
        // Sweep across center, with an outside escape on either side.
        beam(c - side * s * 0.22, 0, s * 0.04, undefined, 2.15, side * s * 0.352)
        m.nextEgg = 2.95
      }
      if (phase === 3) {
        mark()
        const rock = spawn(m, 'Rock', m.gap > c ? -0.29 : 0.29)
        rock.w = rock.h = 22
        rock.hp = rock.max = 4
        rock.split = true
        rock.y = -36
      }
      if (phase === 4) {
        beam(c - side * s * 0.32, 0, 7, undefined, 1.68, side * s * 0.88)
        m.nextEgg = 3.05
      }
  }
}
export function position(m: Mission, e: Enemy, dt: number) {
  const g = e.level.galaxy,
    t = e.age,
    s = m.span,
    c = m.width / 2
  if (e.kind === 'Boss') {
    e.orbit += dt * ([0.53, 0.39, 0.44, 0.79, 0.51, 0.5, 0.44, 0.51, 0.72, 0.36][g] + m.phase * 0.045)
    const path = g === 8 ? sin(e.orbit * 1.8) : sin(e.orbit)
    const scale = g === 9 ? 0.095 : g === 5 ? 0.21 : 0.29
    // Keep Inkwell's tentacles and the outer modules inside narrow arenas.
    const travel = g === 9 ? scale * s : min(scale * s, c - 68)
    e.x = c + travel * path
    const height = max(g === 9 ? 114 : 81, m.height * 0.21)
    e.y = height + sin(t * 1.55) * (g === 9 ? 3 : 7) - (height + max(90, e.h * 2)) * max(0, 1 - t / 1.65) ** 3

    return
  }
  const chief = m.enemies[0]
  if (chief?.kind !== 'Boss') {
    e.hp = 0
    e.end = 'expired'
    return
  }
  const spread = g === 9 ? s * 0.208 : g === 8 ? 0 : g === 5 ? 52 : 42
  e.x = chief.x + e.side * spread
  e.y = chief.y + (g === 9 ? s * 0.028 : 11) + sin(t * 3 + e.side) * 3
  if (g === 8) e.x = c + min(s * 0.29, c - 68) * sin(chief.orbit * 1.8 + e.side * 2.094)
  if (g === 5) e.y += sin(t * 2) * 9 * e.side
  if (g === 7) {
    const arm = m.beams.find((b) => b.owner === e.id && b.age > 0.9)
    if (arm) {
      arm.y = m.height * (1 - 0.58 * min(1, (arm.age - 0.9) * 2))
    }
  }
  if (e.hatch !== undefined && (e.hatch -= dt) <= 0) {
    e.hatch = undefined
    if (e.role === 'echo') {
      projectile(m, e.x, e.y, m.height * 0.41 * sin(e.target), m.height * 0.41 * cos(e.target), 'bolt')
      return
    }
    if (e.hp > 0 && chief.hp > 0 && m.enemies.length < 10) {
      const child = spawn(m, 'Chick', e.side * 0.31, 1, m.attack % 6)
      Object.assign(child, { age: 1, x: e.x, y: e.y, rejoining: true, source: String(e.id) })
      m.burst(e, '#ffd7af')
    }
  }
}
