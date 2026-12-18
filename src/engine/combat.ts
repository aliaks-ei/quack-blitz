import type { Mission } from './mission'
import { clamp, colors, type Weapon } from './content'
import {
  distance,
  lerp,
  sweep,
  compact,
  type Point,
  type Enemy,
  type Shot,
  type Hazard,
  type Beam
} from './entities'
import { shielded } from './director'
import { guarded } from './finales'
const { min, max, abs, hypot, sin, cos } = Math
const cadence = { Pulse: 0.18, Laser: 0.18, Tesla: 0.275, Homing: 0.255, Ricochet: 0.17 }
const power = { Pulse: 1, Laser: 1, Tesla: 2.45, Homing: 1.6, Ricochet: 2 }
export function fire(m: Mission) {
  const { weapon, ship } = m.pilot,
    tier = max(m.blitz ? 3 : 1, m.tier),
    p = m.p
  const speed = max(335, m.height * 1.18)
  // During a sustained beam the reload timer drives only the escorts.
  const sustained = weapon === 'Laser' && m.shots.some((s) => s.weapon === 'Laser')
  const rate = cadence[weapon] - (weapon === 'Pulse' ? max(0, tier - 4) * 0.016 : 0)
  p.reload = rate * (m.blitz ? 0.63 : 1) * (m.lastStand && weapon !== 'Laser' ? 0.5 : 1)
  const bolt = (kind: Weapon, x: number, angle: number, delay = 0, helper = false) => {
    const radius = kind === 'Ricochet' ? 2 + tier * 0.55 : kind === 'Laser' ? 3 : 1.65
    const shot: Shot = {
      x,
      y: p.y - 10,
      vx: sin(angle) * speed,
      vy: -cos(angle) * speed,
      weapon: kind,
      damage: helper ? 1 : power[kind] * (1 + (tier - 1) * (kind === 'Pulse' ? 0.02 : 0.09)),
      tier,
      radius,
      delay,
      offset: x - p.x,
      hit: [],
      life: kind === 'Laser' ? 0 : 2.5,
      source: helper ? 'Wingman' : shipsource
    }
    m.track(shot)
    m.shots.push(shot)
    return shot
  }
  const shipsource = ship === 0 ? 'Comet' : 'pilot'
  const bank =
    weapon === 'Ricochet'
      ? (m.bank *= -1) * Math.atan2(m.span * 0.94, max(80, p.y - max(80, m.height * 0.22)))
      : 0
  if (!sustained) {
    const primary = bolt(weapon, p.x, 0)
    if (weapon === 'Ricochet') bolt(weapon, p.x, bank)
    if (weapon === 'Homing') {
      const first = nearest(m, p, (e) => e.y < p.y)
      const second = nearest(m, p, (e) => e !== first && e.y < p.y)
      primary.lock = first?.id
      bolt(weapon, p.x + (p.x > m.width / 2 ? -7 : 7), 0, 0.045).lock = (second ?? first)?.id
    }
  }
  if (weapon === 'Pulse')
    for (let i = 1; i <= (tier >= 4 ? 4 : tier >= 2 ? 2 : 0); i++) {
      const angle = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.13
      bolt(weapon, p.x + angle * 12, angle, i * 0.035)
    }
  if (weapon !== 'Laser' && ship === 0 && m.hold >= 0.8) {
    bolt(weapon, p.x + 3, bank, 0.082)
    m.hold = 0
    m.flare = 0.2
  }
  if (m.wing && (!m.lastStand || m.tickId >= m.helperTick)) {
    for (const d of [-22, 22]) bolt('Pulse', p.x + d, 0, 0, true)
    m.helperTick = m.tickId + Math.ceil(rate * (m.blitz ? 0.63 : 1) * 60)
  }
  if (sustained) return
  m.muzzle = 0.075
  m.fx(weapon === 'Laser' ? 'sight' : 'fire')
}
function nearest(m: Mission, p: Point, allow: (e: Enemy) => boolean, limit = Infinity) {
  let best: Enemy | undefined,
    dist = limit
  for (const e of m.enemies) {
    if (!m.hasTarget(e) || !allow(e)) continue
    const d = distance(p, e)
    if (d < dist || (d === dist && (!best || e.id < best.id))) {
      best = e
      dist = d
    }
  }
  return best
}
function contacts(m: Mission, s: Shot, from: Point, to: Point, t0 = 0, t1 = 1) {
  const hits: { e: Enemy; t: number; at: Point; armor?: boolean }[] = []
  for (const e of m.enemies) {
    if (!m.hasTarget(e)) continue
    const before = e.prev ?? e,
      r = s.radius ?? 1.5
    const a = t0 === 1 ? e : lerp(before, e, t0),
      b = t1 === 1 ? e : lerp(before, e, t1)
    if (e.role === 'arm') {
      const arm = m.beams.find((b) => b.owner === e.id && b.y)
      if (arm) {
        const tip = sweep(from, to, { x: arm.x, y: arm.y! }, 10 + r)
        if (tip !== Infinity) hits.push({ e, t: tip, at: lerp(from, to, tip) })
      }
    }
    // The two armored wings sit behind the seals. The open eye is the only
    // vulnerable surface during Last light.
    if (e.kind === 'Boss' && e.level.galaxy === 9) {
      for (const side of [-1, 1]) {
        const shift = side * m.span * 0.25
        const t = sweep(from, to, { x: b.x + shift, y: b.y }, m.span * 0.112 + r, m.span * 0.056 + r, {
          x: a.x + shift,
          y: a.y
        })
        if (t !== Infinity) hits.push({ e, t, at: lerp(from, to, t), armor: true })
      }
      if (m.phase === 4 && m.window) {
        const t = sweep(from, to, b, e.w * 0.66 + r, e.h * 0.38 + r, a)
        if (t !== Infinity) {
          hits.push({ e, t, at: lerp(from, to, t) })
          continue
        }
        // Leave the central aperture open across multiple fixed steps.
        if (Math.abs(to.x - e.x) <= e.w * 0.66 + r) continue
      }
    }
    const shield = shielded(m, e)
    const t = sweep(from, to, b, (shield ? 16 : e.w) + r, (shield ? 15 : e.h) + r, a)
    if (t !== Infinity)
      hits.push({
        e,
        t,
        at: lerp(from, to, t),
        armor: e.kind === 'Boss' && e.level.galaxy === 9 && m.phase === 4
      })
  }
  return hits.sort((a, b) => a.t - b.t || a.e.id - b.e.id)
}
function blocked(m: Mission, s: Shot, e: Enemy, v: Point) {
  if (
    guarded(m, e) ||
    (e.cargo && m.enemies.some((b) => b.hp > 0 && b.kind === 'Armor' && b.links?.includes(e.id)))
  )
    return true
  if (!shielded(m, e)) return false
  return !(['Pulse', 'Ricochet', 'Tesla'].includes(s.weapon) && abs(v.x) >= abs(v.y) * 0.24)
}
function strike(m: Mission, s: Shot, e: Enemy, at: Point, v: Point, amount: number, armor = false) {
  const hp = e.hp,
    block = armor || blocked(m, s, e, v)
  // A broad fan can land five simultaneous bolts on a giant hull.
  // Keep the central bolt at full strength and attenuate the outer lanes.
  if (e.kind === 'Boss') {
    if (s.weapon === 'Pulse' && s.offset && s.source !== 'Wingman') amount *= 0.36
    if (s.weapon === 'Ricochet' && s.bounced) amount /= 1 + (s.tier ?? 1) * 0.095
  }
  if (!block) m.hit(e, amount, at)
  const outcome = block ? 'blocked' : e.hp <= 0 ? 'destroyed' : 'damaged'
  m.impact(s.id!, e.id, s.weapon, at, v, outcome, hp - max(0, e.hp))
  if (block) m.fx('block')
  else if (e.hp > 0 && s.weapon !== 'Tesla')
    m.fx(['Part', 'Armor', 'Rock'].includes(e.kind) ? 'armor' : s.weapon)
  return !block
}
function laser(m: Mission, s: Shot, dt: number) {
  s.x = m.p.x
  s.y = m.p.y - 10
  s.beam = 0
  s.nextHit ??= new Map()
  s.contact ??= new Map()
  // A beam can outlive an entire wave. Keep only live cooldowns, including
  // the brief lockout if a target leaves and immediately re-enters the ray.
  for (const [id, until] of s.nextHit) if (until <= m.tickId) s.nextHit.delete(id)
  const seen = new Set<number>()
  for (const { e, at, armor } of contacts(m, s, s, { x: s.x, y: 0 }, 1, 1)) {
    if (seen.has(e.id)) continue
    seen.add(e.id)
    const v = { x: 0, y: -1 }
    if (shielded(m, e)) {
      const time = (s.contact.get(e.id) ?? 0) + dt
      s.contact.set(e.id, time)
      if (time >= 0.55 - 1e-8) e.exposed = 1
    }
    const block = armor || blocked(m, s, e, v)
    if (!s.nextHit.has(e.id)) {
      strike(m, s, e, at, v, s.damage, armor)
      s.nextHit.set(e.id, m.tickId + 6)
    }
    if (block) {
      s.beam = at.y
      break
    }
  }
  for (const id of s.contact.keys()) if (!seen.has(id)) s.contact.delete(id)
}
export function moveShot(m: Mission, s: Shot, dt: number) {
  m.track(s)
  s.prev = { x: s.x, y: s.y }
  if ((s.delay ?? 0) > 0) {
    s.x = m.p.x + (s.offset ?? 0)
    s.y = m.p.y - 10
    s.delay! -= dt
    if (s.delay! > 1e-8) return true
    s.delay = 0
  }
  if (s.source === 'Feather') {
    if (m.boss || m.victoryTime || m.defeatTime) return false
    const target = m.enemies.find((e) => e.id === s.seek && m.hasTarget(e))
    if (!target) return (s.life -= dt) > 0
    const k = min(1, (dt * 320) / max(0.001, hypot(target.x - s.x, target.y - s.y)))
    const end = lerp(s, target, k)
    const hit = contacts(m, s, s, end)[0]
    if (hit) {
      const { e, at, armor } = hit
      const count = m.featherHits.get(e.id) ?? 0
      if (
        e.kind === 'Duck' &&
        count < 2 &&
        strike(m, s, e, at, { x: end.x - s.x, y: end.y - s.y }, 1, armor)
      ) {
        m.featherHits.set(e.id, count + 1)
        if (e.hp <= 0) m.featherKills++
      }
      return false
    }
    s.x = end.x
    s.y = end.y
    return (s.life -= dt) > 0
  }
  const tier = s.tier ?? 1
  if (s.weapon === 'Laser') {
    if (m.pilot.weapon !== 'Laser' || !m.canFire || m.victoryTime) {
      m.fx('release')
      return false
    }
    s.tier = max(m.blitz ? 3 : 1, m.tier)
    s.charging = false
    // A held Comet lane doubles the existing beam briefly. A second
    // persistent shot would stack forever and bypass the contact limiter.
    if (m.pilot.ship === 0 && m.hold >= 0.8) {
      m.hold = 0
      m.flare = 0.2
    }
    const focused = m.pilot.ship === 0 && m.flare > 0
    s.damage =
      ((power.Laser + 0.24 * (s.tier - 1)) * (focused ? 2 : 1) * (m.lastStand ? 2 : 1)) / (m.blitz ? 0.63 : 1)
    laser(m, s, dt)
    return true
  }
  if (s.weapon === 'Homing') {
    let e = m.enemies.find((e) => e.id === s.lock && m.hasTarget(e) && e.y < s.y)
    if (!e) e = nearest(m, s, (e) => e.y < s.y)
    s.lock = e?.id
    if (e) {
      const speed = hypot(s.vx, s.vy),
        a = Math.atan2(s.vx, -s.vy)
      const target = clamp(Math.atan2(e.x - s.x, s.y - e.y), -1.28, 1.28)
      const angle = a + (target - a) * min(1, dt * (8 + tier * 4))
      s.vx = sin(angle) * speed
      s.vy = -cos(angle) * speed
    }
  }
  let start = 0
  for (let leg = 0; leg < 2; leg++) {
    const left = (m.width - m.span) / 2 + (s.radius ?? 1),
      right = m.width - left
    const rail = s.vx < 0 ? left : right
    const t = s.weapon === 'Ricochet' && !s.bounced && s.vx ? clamp((rail - s.x) / (s.vx * dt), 0, 1) : 1
    const end = { x: s.x + s.vx * dt * (t - start), y: s.y + s.vy * dt * (t - start) }
    const hit = contacts(m, s, s, end, start, t)[0]
    if (hit) {
      const { at, e } = hit
      Object.assign(s, at)
      const isolated = s.weapon === 'Tesla' && !nearest(m, e, (b) => b !== e, 110 ** 2)
      const damage = isolated ? s.damage * (1.3 + 0.1 * tier) : s.damage
      const landed = strike(m, s, e, at, { x: s.vx, y: s.vy }, damage, hit.armor)
      s.end = 'absorbed'
      if (landed && s.weapon === 'Tesla') {
        m.fx('Tesla')
        let last = e
        const used = new Set([e.id])
        for (let i = 0; i < min(4, 1 + Math.floor(tier / 1.5)); i++) {
          const b = nearest(m, last, (b) => !used.has(b.id), 110 ** 2)
          if (!b) break
          used.add(b.id)
          m.arcs.push({ a: { x: last.x, y: last.y }, b: { x: b.x, y: b.y }, life: 0.14 })
          if (!strike(m, s, b, b, { x: b.x - last.x, y: b.y - last.y }, s.damage * 0.78)) break
          last = b
        }
      }
      return false
    }
    Object.assign(s, end)
    if (s.weapon !== 'Ricochet' || s.bounced || abs(s.x - rail) > 0.0001) break
    m.impact(s.id!, 0, 'wall', s, { x: s.vx, y: s.vy }, 'reflected', 0)
    m.fx('rail')
    s.bounced = true
    const target = nearest(m, s, (e) => e.y < s.y && (e.x - s.x) * s.vx < 0)
    if (target) {
      const angle = Math.atan2(target.x - s.x, s.y - target.y)
      const speed = hypot(s.vx, s.vy)
      s.vx = speed * sin(angle)
      s.vy = -speed * cos(angle)
    } else s.vx *= -1
    s.damage *= 1 + tier * 0.15
    start = t
  }
  return (s.life -= dt) > 0 && s.y > -24 && s.x > -24 && s.x < m.width + 24
}
// Each wing is inset from its painted tip. Rotate offsets with the ship.
const wingCenters = [
  [10.8, 6],
  [12, 3],
  [11, 2],
  [11, 3]
]
export function hull(m: Mission) {
  const [span, height] = wingCenters[m.pilot.ship]
  const c = cos(m.p.tilt),
    s = sin(m.p.tilt),
    pc = cos(m.previousTilt),
    ps = sin(m.previousTilt)
  return [0, -1, 1].map((side) => {
    const dx = side * span * c - abs(side) * height * s
    const dy = side * span * s + abs(side) * height * c
    return {
      now: { x: m.p.x + dx, y: m.p.y + dy },
      prev: {
        x: m.lastPilot.x + side * span * pc - abs(side) * height * ps,
        y: m.lastPilot.y + side * span * ps + abs(side) * height * pc
      },
      radius: side ? 3.6 : 5
    }
  })
}
export function eggPass(parts: ReturnType<typeof hull>, from: Point, b: Hazard, wing = 3.6) {
  let time = Infinity,
    part = -1,
    close = false,
    rear = -Infinity
  for (const [i, h] of parts.entries()) {
    const radius = i ? wing + 4 : 10
    const t = sweep(from, b, h.now, radius, radius, h.prev)
    if (t < time) {
      time = t
      part = i
    }
    const envelope = h.radius + 13
    close ||= sweep(from, b, h.now, envelope, envelope, h.prev) !== Infinity
    rear = max(rear, max(h.prev.y, h.now.y) + radius)
  }
  const center = parts[0]
  // Lateral separation alone can reverse before the trailing wing passes.
  const clear = b.y > rear && b.y - from.y > max(0, center.now.y - center.prev.y)
  return { time, part, close, clear }
}

export function beamX(b: Beam, y: number) {
  return b.x + (y - (b.y ?? 30)) * Math.tan(b.angle)
}
export function incoming(m: Mission, dt: number) {
  const p = m.p,
    prev = m.lastPilot
  const parts = hull(m)
  for (const e of m.enemies) {
    if (e.age < 0 || e.hp <= 0 || e.role === 'echo') continue
    let t = Infinity,
      contact = p as Point
    for (const part of parts) {
      const hit = sweep(part.prev, part.now, e, e.w + part.radius, e.h + part.radius, e.prev)
      if (hit < t) {
        t = hit
        contact = lerp(part.prev, part.now, hit)
      }
    }
    if (t === Infinity) continue
    const v = { x: p.x - e.x, y: p.y - e.y }
    const kind = e.kind === 'Rock' ? 'rock' : e.kind === 'Mine' ? 'mine' : 'body'
    m.damage(kind, lerp(contact, e, 3 / (e.w + 5)), e.id, v)
    if (kind === 'mine') {
      m.burst(e, '#ff9944')
      e.hp = 0
      e.end = 'expired'
    }
  }
  compact(m.eggs, (b) => {
    m.track(b)
    const from = (b.prev = { x: b.x, y: b.y })
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.bounce && (b.x < 5 || b.x > m.width - 5)) {
      b.vx *= -1
      b.bounce = false
      b.x = clamp(b.x, 5, m.width - 5)
    }
    b.angle += dt * 3
    const egg = !b.kind || b.kind === 'egg'
    const radius =
      egg && !p.immune && m.bubble
        ? 30
        : egg && !p.immune && m.haloReady && from.y <= prev.y && b.vy > 0
          ? 19
          : 10
    const pass = eggPass(parts, from, b, egg && !m.pilot.ship ? m.eggWing : 3.6)
    const t = radius === 10 ? pass.time : sweep(from, b, p, radius, radius, prev)
    if (
      !egg ||
      t !== Infinity ||
      m.defeatTime ||
      m.victoryTime ||
      ((p.immune || m.blink) && (pass.close || b.pass))
    )
      b.pass = 'void'
    if (t !== Infinity && !(egg && m.blink)) {
      if (egg) m.passTrace?.(b.id!, 'contact', pass.part)
      const at = lerp(from, b, t)
      m.damage(b.kind ?? 'egg', at, b.id!, { x: b.vx, y: b.vy }, pass.part)
      m.end(b, 'absorbed')
      return false
    }
    if (!b.near && !b.pass && pass.close) {
      b.pass = 'candidate'
      m.passTrace?.(b.id!, 'candidate', pass.part)
    }
    if (b.pass === 'candidate' && pass.close) {
      for (const h of parts) {
        const dx = from.x - h.prev.x,
          dy = from.y - h.prev.y
        const vx = b.x - h.now.x - dx,
          vy = b.y - h.now.y - dy
        const t = clamp(-(dx * vx + dy * vy) / (vx * vx + vy * vy || 1), 0, 1)
        const d = (dx + t * vx) ** 2 + (dy + t * vy) ** 2
        if (!b.closest || d < b.closest.d) b.closest = { ...lerp(from, b, t), d }
      }
    }
    if (!b.near && b.pass === 'candidate' && pass.clear) {
      b.pass = undefined
      m.passTrace?.(b.id!, 'reward', pass.part)
      b.near = true
      m.pilot.near++
      m.signal?.('first_skim')
      m.award(125)
      m.skim(b.closest ?? b)
    }
    if (b.x > -16 && b.x < m.width + 16 && b.y < m.height + 16) return true
    b.pass = 'void'
    m.end(b, 'escaped')
    return false
  })
  compact(m.beams, (b) => {
    m.track(b)
    b.prev = { x: b.x, y: b.y ?? 30 }
    const oldAngle = b.angle
    b.age += dt
    if (b.age > 0.9 && b.age < (b.duration ?? 1.65)) {
      b.angle += b.spin * dt
      b.x += (b.vx ?? 0) * dt
      for (const part of parts) {
        const { now, prev } = part
        if (now.y < (b.y ?? 30)) continue
        const before = b.prev.x + (prev.y - b.prev.y) * Math.tan(oldAngle) - prev.x
        const after = beamX(b, now.y) - now.x
        if (abs(after) < (b.radius ?? 4) + part.radius || before * after < 0) {
          m.damage('beam', now, b.id!, { x: -after, y: 1 })
          break
        }
      }
    }
    if (b.age < (b.duration ?? 1.65)) return true
    m.end(b, 'expired')
    return false
  })
}
