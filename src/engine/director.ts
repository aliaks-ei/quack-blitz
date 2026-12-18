import { attack, advance, attach, bossHP, position } from './finales'
import { clamp, levelInfo, weapons, type Kind } from './content'
import { approach, type Enemy } from './entities'
import type { Mission } from './mission'

const { sin, cos, PI, min, max, abs } = Math
const TAU = 2 * PI
export function spawn(m: Mission, kind: Kind, lane: number, row = 0, pattern = 0): Enemy {
  const { difficulty: d, stage } = m.level
  const boss = kind === 'Boss',
    rock = kind === 'Rock'
  const specialist = [
    'Guard',
    'Relay',
    'Conductor',
    'Miner',
    'Sniper',
    'Decoy',
    'Banker',
    'Courier'
  ].includes(kind)
  const hp =
    kind === 'Part'
      ? 14 + 12 * d
      : specialist
        ? 3 + Math.floor(d * 3)
        : boss
          ? bossHP(m)
          : rock
            ? stage === 'Asteroids'
              ? 999
              : 3
            : kind === 'Armor'
              ? 4 + Math.floor(d * 3)
              : kind === 'Mother'
                ? 4
                : kind === 'Gold'
                  ? 2
                  : kind === 'Medic'
                    ? 2
                    : 1
  const e: Enemy = {
    group: m.squads,
    side: 0,
    level: m.level,
    id: ++m.serial,
    kind,
    hp,
    max: hp,
    age: 0,
    orbit: 0,
    rejoining: false,
    hit: 0,
    w: boss ? (m.level.galaxy === 9 ? m.span * 0.15 : 27) : rock ? 11 : kind === 'Chick' ? 8 : 13,
    h: boss ? (m.level.galaxy === 9 ? m.span * 0.127 : 28) : rock ? 11 : kind === 'Chick' ? 6 : 10,
    x: m.width / 2 + lane * m.span,
    y: boss ? -185 : -45,
    lane,
    row,
    pattern,
    cool: 1.35 + m.rand() * 0.65,
    target: 0,
    dive: -1,
    spawnX: 0,
    spawnY: 0
  }
  e.source = kind
  m.track(e)
  if (boss) m.enemies.unshift(e)
  else m.enemies.push(e)
  return e
}

// Introduce one new role at a time, then rotate familiar partners.
const leaders: Kind[] = [
  'Duck',
  'Guard',
  'Mother',
  'Sniper',
  'Miner',
  'Conductor',
  'Banker',
  'Decoy',
  'Relay',
  'Conductor'
]
export function isDuck(e: Enemy) {
  return e.kind !== 'Mine' && e.kind !== 'Rock' && e.kind !== 'Boss' && e.kind !== 'Part'
}

function room(m: Mission, size: number) {
  let free = m.span < 300 ? 12 : 24
  for (const e of m.enemies) if (isDuck(e) && e.hp > 0) free--
  return free >= size
}

function squad(m: Mission) {
  const { stage, galaxy: g, number, local } = m.level
  const group = m.squads + 1,
    flank = group % 2 === 0
  const style = (group + number + g) % 6
  const gold = stage === 'Golden rush'
  const count = gold
    ? 3 + group
    : flank
      ? 2 + Number(g >= 3)
      : Math.min(6, 4 + Math.floor(g / 3), Math.floor(m.span / 36))
  if (!room(m, count + (m.opening && local === 2 && !m.sentCourier ? 3 : 0))) return
  m.squads = group
  const lead = group % 4 === 1 ? leaders[g] : leaders[(number + group) % (g + 1)]
  const partner: Kind =
    number < 3 && !m.pilot.day
      ? 'Duck'
      : number < 5
        ? 'Armor'
        : group % 5 === 0
          ? 'Diver'
          : number >= 8 && group % 3 === 0
            ? 'Ninja'
            : g > 0 && group % 4 === 0
              ? 'Armor'
              : 'Duck'
  const marked =
    stage === 'Flock' &&
    group === 1 &&
    m.pilot.gun < 15 &&
    (m.pilot.recovery >= 2 || [1, 5, 10].includes(local) || !!m.pilot.day)
  for (let i = 0; i < count; i++) {
    const lane =
      flank && !gold ? (group % 4 === 2 ? 1 : -1) * (0.39 - i * 0.15) : ((i + 0.5) / count - 0.5) * 0.88
    let kind: Kind = gold
      ? 'Gold'
      : stage === 'Tornado'
        ? 'Duck'
        : i === 0 && !flank
          ? lead
          : i === 1
            ? partner
            : 'Duck'
    if (lead === 'Relay' && !flank && i === 1 && !gold && stage === 'Flock') kind = 'Relay'
    if (g === 1 && kind === 'Medic' && !flank) kind = 'Armor'
    if (g === 1 && i === 2 && !flank && stage === 'Flock') kind = 'Medic'
    if (number === 40 && group === 1) kind = i === 1 ? 'Guard' : 'Duck'
    if (number === 40 && group === 2) kind = 'Diver'
    if (number === 40 && group === 3 && i === 0) kind = 'Sniper'
    if (number === 40 && group === 5 && i === 0) kind = 'Mother'
    if (stage === 'Flock' && flank && i === 0 && group % 6 === 0) kind = 'Gold'
    if (stage === 'Flock' && group % 4 === 0 && m.age - m.lastSpawn < 1.1) kind = 'Chick'
    const e = spawn(m, kind, lane, flank ? 3 : 1, style)
    if (kind === 'Relay') e.side = i === 0 ? -1 : 1
    if (kind === 'Diver' && i > 0) e.cool += 0.65
    e.marked = marked
    if (stage === 'Tornado') e.lane = i / count
    else if (flank && !gold) e.side = lane > 0 ? 1 : -1
    e.age = -i * 0.075
  }
  m.lastSize = count
  m.lastSpawn = m.age
}

// Limit simultaneous patterns independently of flock size. Reserve space for
// the pilot to leave a marked lane before starting another aimed attack.
function crowded(m: Mission, except?: Enemy) {
  const pending = m.enemies.filter(
    (e) =>
      e !== except &&
      (e.dive >= 0 ||
        e.kind === 'Mine' ||
        (e.kind === 'Sniper' && e.cool < 0.8 && (!except || e.id < except.id)))
  ).length
  return pending + m.beams.length + Number(m.eggs.length > 0) >= (m.span < 300 ? 2 : 3)
}
export function shielded(m: Mission, e: Enemy) {
  if (e.exposed) return false
  if (e.kind === 'Guard') return e.age % 3 < 1.85
  if (e.kind === 'Relay')
    return (
      e.side === (Math.floor(e.age / 1.5) % 2 ? 1 : -1) &&
      m.enemies.some(
        (a) => a !== e && a.kind === 'Relay' && a.group === e.group && a.level === e.level && a.hp > 0
      )
    )
  return m.enemies.some(
    (a) =>
      a.kind === 'Guard' &&
      !a.exposed &&
      a.age % 3 < 1.85 &&
      a.level === e.level &&
      a.group === e.group &&
      a.hp > 0 &&
      Math.abs(a.x - e.x) < 85 &&
      a.y >= 27
  )
}
function fire(m: Mission, e: Enemy, angle: number, speed = 1, pair = true) {
  const v = (0.245 + 0.15 * m.level.difficulty) * m.height * speed
  // Project each proposed shot to the pilot's row. Leave a reachable lane
  // even when a fan overlaps a warning, dive or earlier volley.
  const row = max(m.top, m.p.y),
    flight = (row - e.y - e.h * 0.5) / (cos(angle) * v)
  const hitX = e.x + sin(angle) * v * flight
  if (flight < 0.4 && abs(hitX - m.p.x) < 22) return
  if (m.eggs.length || m.beams.length) {
    const edge = m.span / 2 - 14
    let gap = false
    for (let x = m.width / 2 - edge; x <= m.width / 2 + edge; x += 7) {
      if (abs(x - m.p.x) > max(18, (flight - 0.18) * 180) || abs(hitX - x) < 17) continue
      if (
        m.eggs.some(
          (a) => abs((row - a.y) / a.vy - flight) < 0.4 && abs(a.x + ((row - a.y) * a.vx) / a.vy - x) < 17
        )
      )
        continue
      if (m.beams.some((b) => abs(b.x + (row - 30) * Math.tan(b.angle) - x) < 24)) continue
      if (m.enemies.some((a) => a.dive >= 0 && abs(a.target - x) < 25)) continue
      gap = true
      break
    }
    if (!gap) return
  }
  m.eggs.push({
    kind: e.kind === 'Mine' ? 'mine' : e.kind === 'Sniper' ? 'bolt' : 'egg',
    source: String(e.id),
    x: e.x,
    y: e.y + e.h * 0.5,
    vx: sin(angle) * v,
    vy: cos(angle) * v,
    angle: 0,
    near: false,
    odd: m.rand() < 0.045
  })
  if (pair && m.rule === 'Double eggs' && !m.boss && m.eggs.length < 6 && m.eggs.at(-1)?.kind === 'egg') {
    const second = angle + (hitX < m.width / 2 ? 0.34 : -0.34)
    if (Math.abs(Math.tan(second) - Math.tan(angle)) * (row - e.y - e.h * 0.5) > 48)
      fire(m, e, second, speed, false)
  }
}

function route(m: Mission, gold: boolean) {
  if ((m.squads >= 3 && gold) || m.squads >= 12) return
  if (gold) {
    if (!room(m, 4 + m.squads)) {
      m.nextSpawn = 0.3
      return
    }
    squad(m)
    m.goldClearTime = 0
    m.nextSpawn = 7
    return
  }
  const index = m.squads++,
    path = Math.floor(index / 4),
    step = index % 4
  const lane = (step - 1.5) * (0.12 + path * 0.06) * (path === 1 ? -1 : 1)
  m.drop(m.width / 2 + lane * m.span, -18, 'Star', { route: path })
  m.nextSpawn = step === 3 ? 4.6 : 1.04 - path * 0.13
}

function encounters(m: Mission) {
  const { stage, duration, local, galaxy } = m.level
  if (stage !== 'Flock' || m.age >= duration - 1) return
  const courier = m.pilot.day
    ? local === 2 || local === 5
    : (m.opening ? local === 2 : local === 4) ||
      local === 11 ||
      (local === 8 && m.pilot.couriers === 1 && m.hits === 0)
  if (courier && !m.sentCourier && m.age >= (m.opening && local === 2 ? 16 : 12) && room(m, 3)) {
    m.sentCourier = true
    m.signal?.('courier_seen')
    const e = spawn(m, 'Courier', -0.4, 2)
    const options = weapons.filter((w) => w !== 'Pulse' && w !== m.pilot.weapon && w !== m.pilot.reserve)
    e.cargo = options[(m.pilot.wave + galaxy + m.pilot.day) % options.length]
    if (m.opening && local === 2)
      m.message(
        e.cargo + ' courier',
        2,
        m.device === 'touch' ? 'Catch or pass · Tap gun to swap' : 'Catch or pass · Q to swap',
        true
      )
    for (const lane of [-0.16, 0.16]) {
      const escort = spawn(m, 'Armor', lane, 3, 1)
      escort.links = [e.id]
    }
    m.nextSpawn = 2
  }
  if (
    !m.utilitySent &&
    (m.opening && local <= 4 ? local === 4 : local % 3 === 2) &&
    !m.sentCourier &&
    m.age >= 18
  ) {
    m.utilitySent = true
    const prize = m.reward()
    m.drop(m.width / 2 + (m.p.x < m.width / 2 ? 0.23 : -0.23) * m.span, -20, prize)
  }
}
export function direct(m: Mission, dt: number, elapsed = dt) {
  const { stage, duration, difficulty: d } = m.level
  const boss = stage === 'Boss',
    time = m.age
  // The boss defeat slow-motion effect should not extend the next wave's entrance.
  if (m.opening) {
    if (m.pilot.wave === 1) {
      if (
        !m.caughtArrow &&
        m.arrowOffers < 2 &&
        time >= (m.arrowOffers ? 18 : 12) &&
        ![...m.pending, ...m.drops].some((d) => d.type === 'Power Up')
      )
        m.drop(m.p.x, -12, 'Power Up', { source: 'training', recovery: true })
    }
    if (m.pilot.wave === 2 && !m.starter && time >= 9) {
      m.starter = true
      if (!m.blitz && m.pilot.charge < 100 && !m.spent) {
        m.charge(100)
        m.message('Starter boost', 1.3, 'Blitz ready', true)
      }
    }
    if (m.pilot.wave === 3 && time >= 3 && time < 14) {
      m.nextSpawn = 0.5
      if (m.previewKing && !m.flybyFired) {
        if (time < 10) m.message('King Quack', 0.2, 'Stay near the center', true)
        else {
          m.flybyFired = true
          if (!m.enemies.length && !m.eggs.length && !m.beams.length)
            for (const i of [-2, -1, 1, 2])
              m.eggs.push({
                x: m.width / 2 + i * m.span * 0.18,
                y: 60,
                vx: 0,
                vy: m.height * 0.28,
                angle: 0,
                near: false,
                odd: false
              })
        }
      }
    }
  }
  const entrance = !m.squads && m.slow > 0 ? elapsed : dt
  // Freeze slows the ducks, but Golden Rush has a fixed wave clock.
  m.nextSpawn -= stage === 'Golden rush' ? elapsed : entrance
  m.nextEgg -= entrance
  if (boss && !m.squads && m.nextSpawn <= 0) {
    spawn(m, 'Boss', 0)
    m.squads++
    m.fx('duck')
  }

  if (boss && m.squads === 1) {
    m.squads++
    attach(m)
    if (m.level.foe === 'Duckmother') for (const lane of [-0.32, 0.32]) spawn(m, 'Chick', lane, 2)
    if (m.level.foe === 'King Quack') for (const lane of [-0.38, 0.38]) spawn(m, 'Duck', lane, 2)
  }
  if (!boss && !m.previewRock && time >= duration - 0.85 && !m.beforeBoss) {
    m.previewRock = true
    const next = levelInfo(m.pilot.wave + 1, m.pilot.day)
    if (next.stage === 'Asteroids' || next.stage === 'Meteors') {
      const rock = spawn(m, 'Rock', -0.35)
      rock.level = next
      rock.hp = rock.max = next.stage === 'Asteroids' ? 999 : 3
    }
  }
  if (!boss && time < duration - 0.5) {
    encounters(m)
    const live = m.enemies.filter((e) => e.level === m.level && e.kind !== 'Mine')
    if ((stage === 'Flock' || stage === 'Tornado') && m.squads && time - m.lastSpawn > 0.48) {
      const left = live.filter((e) => e.group === m.squads).length
      if (!live.length) m.nextSpawn = Math.min(0.16, m.nextSpawn)
      else if (left <= m.lastSize / 2) m.nextSpawn = Math.min(0.32, m.nextSpawn)
    }
    if (m.nextSpawn <= 0) {
      if (stage === 'Treasure' || stage === 'Golden rush') route(m, stage === 'Golden rush')
      else if (stage === 'Asteroids' || stage === 'Meteors') {
        spawn(m, 'Rock', (m.rand() - 0.5) * 0.87)
        m.squads++
        m.nextSpawn = (stage === 'Asteroids' ? 0.63 : 0.45) - d * 0.2
      } else if (live.length < (m.span < 300 ? 6 : 8)) {
        squad(m)
        m.nextSpawn = Math.max(1.35, 2.3 - 0.68 * d - (m.squads % 2 ? 0.28 : 0))
      }
    }
  }
  if (boss && m.enemies[0]?.kind === 'Boss') advance(m, m.enemies[0], dt)
  if (m.beforeBoss && time >= duration && !m.enemies.some(isDuck)) return
  if (m.nextEgg <= 0 && m.enemies.length) {
    // Defer a volley while earlier hazards are still crowding the arena.
    if (m.eggs.length + 3 * m.beams.length >= (boss ? 14 : 6)) {
      m.nextEgg = 0.2
      return
    }
    const active = m.enemies.filter(
      (e) =>
        e.level === m.level &&
        m.hasTarget(e) &&
        !['Part', 'Mine', 'Courier', 'Sniper', 'Miner', 'Banker', 'Conductor'].includes(e.kind)
    )
    if (crowded(m) && !boss) {
      m.nextEgg = 0.18
      return
    }
    if (!active.length) return
    const e = active[Math.floor(m.rand() * active.length)]
    const chief = active[0]
    if (boss && chief.kind === 'Boss' && chief.age >= 1.5) {
      if (crowded(m)) {
        m.nextEgg = 0.18
        return
      }
      attack(m, chief)
    } else if (
      !boss &&
      m.canFire &&
      stage !== 'Golden rush' &&
      e.kind !== 'Rock' &&
      e.dive < 0 &&
      e.y > 30 &&
      e.y < m.height * 0.58
    ) {
      const aim = clamp(Math.atan2(m.p.x - e.x, max(60, m.p.y - e.y)), -0.63, 0.63)
      fire(m, e, m.rand() < 0.22 + 0.33 * d ? aim : 0)
      m.nextEgg = (1.46 - 0.65 * d) * (0.8 + m.rand() * 0.43)
    }
  }
}

// Derive motion from the stable id so previews, retries and the dodge simulator agree.
export function rockSpeed(e: Enemy) {
  const scale = e.level.stage === 'Meteors' ? 0.82 + ((e.id * 37) % 101) / 250 : 1
  return (0.27 + e.level.difficulty * 0.14) * scale
}

export function rockX(e: Enemy, center: number, span: number, t: number) {
  if (e.level.stage !== 'Meteors') return center + e.lane * span + sin(t * 3 + e.id) * 7
  const sway = 3 + ((e.id * 7) % 13)
  const frequency = 1.3 + ((e.id * 13) % 25) / 10
  const drift = ((e.id % 9) - 4) * t
  const offset = e.lane * span + sin(t * frequency + e.id) * sway + drift
  return center + clamp(offset, 12 - span / 2, span / 2 - 12)
}

export function moveEnemy(m: Mission, e: Enemy, dt: number) {
  e.hit = max(0, e.hit - dt)
  e.exposed = max(0, (e.exposed ?? 0) - dt)
  e.cool -= dt
  const t = (e.age += dt),
    c = m.width * 0.5,
    s = m.span,
    h = m.height
  const { stage, difficulty: d } = e.level
  if (t < 0) return
  function follow(x: number, y: number) {
    if (e.rejoining) e.rejoining = !approach(e, x, y, 240 * dt)
    else {
      e.x = x
      e.y = y
    }
  }
  if (e.kind === 'Rock') {
    follow(rockX(e, c, s, t), -36 + t * h * rockSpeed(e))
    if (e.split && e.y > h * 0.33) {
      const toward = Math.sign(m.previousGap - e.x)
      const shards =
        e.level.galaxy === 9 && stage === 'Boss'
          ? [0.45, 0.8].map((f) => {
              const target = e.x + toward * Math.abs(m.previousGap - e.x) * f
              return (Math.abs(target - m.gap) < 46 ? 0 : target - e.x) * 0.8
            })
          : [-56, 56]
      for (const vx of shards)
        m.eggs.push({
          x: e.x,
          y: e.y,
          vx,
          vy: h * 0.44,
          angle: 0,
          kind: 'shard',
          source: String(e.id),
          odd: false,
          near: false
        })
      e.hp = 0
      e.end = 'transformed'
      m.burst(e, '#ffb03d', 14)
    }
    if (e.y > h + 36) e.hp = 0
    return
  }
  if (e.kind === 'Boss' || e.kind === 'Part') {
    const from = { x: e.x, y: e.y }
    position(m, e, dt)
    if (e.rejoining) {
      const x = e.x,
        y = e.y
      Object.assign(e, from)
      e.rejoining = !approach(e, x, y, max(300, h) * dt)
    }
    return
  }
  if (e.kind === 'Courier' && e.slot === undefined) {
    follow(c + s * 0.38 * sin(((t - 3) * PI) / 6), 79 + sin(t * 2) * 16 - 120 * max(0, 1 - t) ** 3)
    return
  }
  if (e.kind === 'Mine') {
    e.y += dt * h * 0.055
    if (e.cool <= 0) {
      if (e.level === m.level && !m.victoryTime && m.eggs.length < 4 && m.canFire)
        for (const angle of [-0.42, 0, 0.42]) fire(m, e, angle)
      e.hp = 0
      e.end = 'expired'
      m.burst(e, '#ff963f')
      m.fx('mine')
    }
    return
  }
  if (e.dive >= 0) {
    const f = clamp(((e.dive += dt) - 0.63) / (1.65 - d * 0.4), 0, 1)
    // Turn back on screen. Avoid a second collision pass through the pilot.
    follow(e.spawnX + (e.target - e.spawnX) * sin(f * PI * 0.5), e.spawnY + (h - 17 - e.spawnY) * f * f)
    if (f >= 1) {
      e.dive = -1
      e.cool = 4
      e.rejoining = true
    }
    return
  }

  if (e.slot !== undefined) {
    const cols = s < 300 ? 6 : 8
    follow(
      c + (((e.slot % cols) + 0.5) / cols - 0.5) * s + sin(t * 2) * 5,
      44 + Math.floor(e.slot / cols) * min(27, h * 0.08) + sin(t * 2 + e.id) * 4
    )
    return
  }
  const active = e.level === m.level && m.canFire && e.y >= 30 && !m.victoryTime && (!m.boss || m.age > 1.3)
  if (e.kind === 'Sniper' && e.cool > 0.55) e.target = m.p.x
  if (active && e.kind === 'Conductor' && e.cool < 0.9 && !e.links)
    e.links = m.enemies
      .filter((a) => a !== e && a.group === e.group && a.level === e.level && m.hasTarget(a))
      .slice(0, 2)
      .map((a) => a.id)
  if (active && e.cool <= 0 && m.eggs.length < 5 && !crowded(m, e)) {
    if (e.kind === 'Sniper') {
      fire(m, e, Math.atan2(e.target - e.x, m.bottom - e.y), 1.6)
      e.cool = 2.7
    }
    if (e.kind === 'Banker') {
      const before = m.eggs.length
      fire(m, e, (e.x < c ? -1 : 1) * 0.84, 1.15)
      if (before < m.eggs.length) m.eggs[before].bounce = true
      e.cool = 2.8
    }
    if (e.kind === 'Miner' && e.y < h * 0.44 && e.level === m.level) {
      const mine = spawn(m, 'Mine', 0)
      mine.x = e.x
      mine.y = e.y
      mine.cool = 2
      e.cool = 3.6
    }
    if (e.kind === 'Conductor') {
      for (const a of m.enemies) if (e.links?.includes(a.id) && m.hasTarget(a)) fire(m, a, 0)
      e.links = undefined
      e.cool = 2.6
    }
    if (e.kind === 'Mother' && m.age < m.level.duration && room(m, 2) && e.level === m.level) {
      for (const lane of [-0.08, 0.08]) {
        const child = spawn(m, 'Chick', clamp(e.lane + lane, -0.42, 0.42), e.row, 2)
        child.age = 1
        child.rejoining = true
        child.x = e.x
        child.source = String(e.id)
        m.burst(e, '#ffd3ec', 4)
        child.y = e.y
      }
      e.cool = 4.5
    }
  }
  if (active && e.kind === 'Diver' && e.cool <= 0 && !crowded(m, e)) {
    e.spawnX = e.x
    e.spawnY = e.y
    e.dive = 0
    if (!e.links) e.target = m.p.x
    m.fx('duck')
    return
  }
  if (active && (e.kind === 'Ninja' || e.kind === 'Decoy') && e.cool <= 0) {
    m.burst(e, '#b288ff')
    e.rejoining = true
    e.lane = e.lane >= 0 ? -0.3 : 0.3
    e.side = 0
    e.pattern = 0
    e.cool = 2.2
  }
  if (active && e.kind === 'Medic' && e.cool <= 0) {
    const hurt = m.enemies.find((a) => a.level === m.level && a.hp > 0 && a.hp < a.max && a.kind !== 'Boss')
    if (hurt) {
      hurt.hp = min(hurt.max, hurt.hp + 2)
      m.arcs.push({ a: e, b: hurt, life: 0.25 })
      m.popup(hurt, '+', '#7dffae')
    }
    e.cool = 1.8
  }
  const enter = max(0, 1 - t / 1.1) ** 3
  let x = c + s * (e.lane + 0.068 * sin(t * 1.62 + e.row)),
    y = 43 + e.row * min(26, h * 0.08)
  if (stage === 'Tornado') {
    const a = TAU * e.lane + t * 1.5
    x = c + cos(a) * s * (0.22 + 0.16 * cos(t * 0.81))
    y = h * 0.33 + sin(a) * min(h * 0.15, 58)
  } else if (stage === 'Golden rush') {
    x = c + s * 0.41 * sin(t * 1.56 + e.lane * 5)
    y = h * 0.28 + sin(t * 3 + e.id) * h * 0.104
  } else {
    switch (e.pattern) {
      case 0:
        y += 12 * sin(t * 3 + e.lane * 8)
        break
      case 1:
        y += abs(e.lane) * 48 - 10
        break
      case 2:
        x += 18 * sin(t * 3 + e.lane * 10)
        y += 10 * cos(t * 3 + e.lane * 10)
        break
      case 3:
        x = c + e.lane * s * cos(t * 0.86)
        y += e.lane * 70 * sin(t * 0.86)
        break
      case 4:
        x = c + s * 0.38 * sin(t * 0.67 + e.lane * 4)
        y += 18 * cos(t * 1.45 + e.lane * 6)
        break
      case 5:
        y += 10 * cos(t * 4 + e.id)
        x += 4 * sin(t * 6)
        break
    }
  }
  if (e.side && e.kind !== 'Relay') {
    // A flanker flies in horizontally under the front row.
    const f = max(0, 1 - t / 0.85) ** 2
    x = x * (1 - f) + (c + e.side * (s / 2 - 12)) * f
    y += 18 * f
  }
  if (e.kind === 'Armor' && e.links) {
    const courier = m.enemies.find((a) => a.id === e.links![0])
    if (courier) {
      e.x = clamp(courier.x + e.lane * 150, c - s / 2 + 12, c + s / 2 - 12)
      e.y = courier.y + 28
      return
    } else {
      e.links = undefined
      e.rejoining = true
    }
  }
  if (active && e.kind === 'Sniper' && e.cool <= 0.55 && e.y >= 30 && t < 10) {
    e.rejoining = true
    return
  }
  follow(clamp(x, c - s / 2 + 12, c + s / 2 - 12), max(43, y) - (y + 42) * enter)
}
