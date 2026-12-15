import { clamp, type Kind } from './content'
import { approach, type Enemy } from './entities'
import type { Mission } from './mission'

const { sin, cos, PI, min, max, abs } = Math
const TAU = 2 * PI
export function spawn(m: Mission, kind: Kind, lane: number, row = 0, pattern = 0): Enemy {
  const { difficulty: d, stage } = m.level
  const boss = kind === 'Boss',
    rock = kind === 'Rock'
  const hp = boss
    ? Math.round((m.width < 335 ? 266 : 345) + 156 * d)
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
    level: m.level,
    id: ++m.serial,
    kind,
    hp,
    max: hp,
    age: 0,
    orbit: 0,
    rejoining: false,
    hit: 0,
    w: boss ? 38 : rock ? 11 : kind === 'Chick' ? 8 : 13,
    h: boss ? 31 : rock ? 11 : kind === 'Chick' ? 6 : 10,
    x: m.width / 2 + lane * m.span,
    y: -36,
    lane,
    row,
    pattern,
    cool: 2 + m.rand() * 1.7,
    target: 0,
    dive: -1,
    spawnX: 0,
    spawnY: 0
  }
  if (boss) m.enemies.unshift(e)
  else m.enemies.push(e)
  return e
}

function squad(m: Mission) {
  const { stage, difficulty: d, number } = m.level
  const style = (m.squads++ + number) % 6
  const count = min(9, Math.floor(m.span / 36), 5 + Math.floor(d * 4))
  const row = 1 + (m.squads % 3)
  const pool: Kind[] = ['Duck', 'Armor', 'Diver', 'Ninja', 'Medic', 'Mother']
  for (let i = 0; i < count; i++) {
    const lane = ((i + 0.5) / count - 0.5) * 0.88
    let kind: Kind = 'Duck'
    if (stage === 'Golden rush') kind = 'Gold'
    else if (stage !== 'Tornado' && m.rand() < 0.23 + 0.46 * d) {
      const available = min(6, number + (m.pilot.day ? 5 : 0))
      kind = pool[Math.floor(m.rand() * available)]
    }
    if (i === 2 && m.squads === 2 && number <= 6 && stage === 'Flock') kind = pool[number - 1]
    if (stage === 'Flock' && m.rand() < 0.04) kind = 'Gold'
    const e = spawn(m, kind, lane, row, style)
    if (stage === 'Tornado') e.lane = i / count
    e.age = -i * 0.065
  }
}

function fire(m: Mission, e: Enemy, angle: number, speed = 1) {
  const v = (0.245 + 0.15 * m.level.difficulty) * m.height * speed
  m.eggs.push({
    x: e.x,
    y: e.y + e.h * 0.5,
    vx: sin(angle) * v,
    vy: cos(angle) * v,
    angle: 0,
    near: false,
    odd: m.rand() < 0.045
  })
}

function bossAttack(m: Mission, e: Enemy) {
  const { foe, galaxy } = m.level
  const phase = e.hp < e.max * 0.33 ? 3 : e.hp < e.max * 0.67 ? 2 : 1
  if (phase !== m.phase) {
    m.phase = phase
    m.pilot.shield = true
    m.p.immune = max(1.7, m.p.immune)
    m.collect('Triple')
    m.message(
      foe === 'Cosmic Egg' && phase === 3 ? 'HATCHED!' : 'PHASE ' + phase,
      1.35,
      'Shield + triple shot'
    )
    m.fx('duck')
  }
  const beat = ++m.attack,
    aim = clamp(Math.atan2(m.p.x - e.x, max(60, m.p.y - e.y)), -0.62, 0.62)
  const fan = (n: number, gap: number, center = aim) => {
    for (let i = 0; i < n; i++) fire(m, e, center + (i - (n - 1) / 2) * gap)
  }
  const beam = (x: number, velocity: number) => {
    const spin = velocity * min(1, m.span / m.height)
    m.beams.push({ x, angle: -spin * 0.36, spin, age: 0 })
  }
  const reinforcements = (kind: Kind) => {
    for (const lane of [-0.3, 0.3]) spawn(m, kind, lane, 1, beat % 6)
  }
  const elite = galaxy >= 5
  m.nextEgg = max(0.85, 1.6 - 0.15 * phase - (elite ? 0.13 : 0))
  switch (foe) {
    case 'King Quack':
      fan(3 + phase * 2, 0.24, beat % 2 ? aim : 0)
      if (phase > 1 && beat % 4 === 0) reinforcements('Diver')
      break
    case 'Mecha Duck':
      if (beat % 3 === 1) {
        beam(m.p.x, 0.28 * (beat % 2 ? 1 : -1))
        if (phase > 1 && m.span > 300) beam(m.width - m.p.x, -0.32)
        m.fx('ready')
      } else fan(phase + 2, 0.28)
      if (beat % 7 === 1) {
        if (m.span < 300) spawn(m, 'Armor', 0.23, 1, 1)
        else reinforcements('Armor')
      }
      break
    case 'Duckmother':
      if (beat % 3 === 1 && m.enemies.length < 9)
        reinforcements(phase === 3 ? 'Diver' : phase === 2 ? 'Mother' : 'Chick')
      fan(phase + 1, 0.38)
      break
    case 'Disco Duck':
      // One volley every eight sixteenth notes, then every four in the finale.
      m.nextEgg = 0.124 * (phase === 3 ? 4 : 8)
      fan(phase === 3 ? 3 : 5, 0.32, sin(beat * PI * 0.5) * 0.41)
      if (phase > 1 && beat % 6 === 0) beam(m.width / 2 + sin(beat) * m.span * 0.25, 0.45)
      break
    case 'Cosmic Egg':
      fan(phase * 2 + 1, 0.3, beat % 2 ? aim : sin(beat) * 0.58)
      if (phase > 1 && beat % 3 === 0) reinforcements(phase === 3 ? 'Ninja' : 'Chick')
      if (phase === 3 && beat % 5 === 0) beam(m.p.x, 0)
      break
  }
  if (m.span < 300) m.nextEgg *= foe === 'Mecha Duck' ? 1.48 : 1.24
  if (elite && beat % 6 === 0 && foe !== 'Cosmic Egg') fire(m, e, aim, 1.45)
  if (beat % 4 === 0) m.drop(m.p.x, e.y + 20, beat % 8 ? 'Triple' : 'Shield')
  if (foe === 'Mecha Duck' && m.span < 300 && beat % 6 === 1) m.drop(m.p.x, m.height * 0.52, 'Wingmen')
}

export function direct(m: Mission, dt: number, elapsed = dt) {
  const { stage, duration, difficulty: d } = m.level
  const boss = stage === 'Boss',
    time = m.age
  // The boss defeat slow-motion effect should not extend the next wave's entrance.
  const entrance = !m.squads && m.slow > 0 ? elapsed : dt
  m.nextSpawn -= entrance
  m.nextEgg -= entrance
  if (boss && !m.squads && m.nextSpawn <= 0) {
    spawn(m, 'Boss', 0)
    m.squads++
    m.fx('duck')
  }
  if (!boss && time < duration - 0.5 && m.nextSpawn <= 0) {
    const lane = (m.rand() - 0.5) * 0.87
    if (stage === 'Treasure') {
      m.drop(m.width / 2 + lane * m.span, 26, ++m.squads % 6 === 0 ? m.reward() : 'Star')
      m.nextSpawn = 0.44
    } else if (stage === 'Asteroids' || stage === 'Meteors') {
      spawn(m, 'Rock', lane)
      if (++m.squads % 8 === 0) m.drop(m.width / 2 - lane * m.span, 20, 'Star')
      m.nextSpawn = (stage === 'Asteroids' ? 0.63 : 0.45) - d * 0.2
    } else if (m.enemies.filter((e) => e.level === m.level).length < 9) {
      squad(m)
      m.nextSpawn = stage === 'Golden rush' ? 2.15 : max(2.25, 4.4 - d * 1.55 - m.pilot.gun * 0.063)
    }
  }
  if (m.nextEgg <= 0 && m.enemies.length) {
    // Defer a volley while earlier hazards are still crowding the arena.
    if (m.eggs.length + 3 * m.beams.length >= (boss ? 14 : 6)) {
      m.nextEgg = 0.2
      return
    }
    const active = m.enemies.filter((e) => e.level === m.level)
    if (!active.length) return
    const e = active[Math.floor(m.rand() * active.length)]
    const chief = active[0]
    if (boss && chief.kind === 'Boss') bossAttack(m, chief)
    else if (
      stage !== 'Golden rush' &&
      e.kind !== 'Rock' &&
      e.dive < 0 &&
      e.y > 30 &&
      e.y < m.height * 0.58
    ) {
      const aim = clamp(Math.atan2(m.p.x - e.x, max(60, m.p.y - e.y)), -0.63, 0.63)
      fire(m, e, m.rand() < 0.22 + 0.33 * d ? aim : 0)
      m.nextEgg = (1.48 - 0.79 * d) * (0.8 + m.rand() * 0.43)
    }
  }
}

export function moveEnemy(m: Mission, e: Enemy, dt: number) {
  e.hit = max(0, e.hit - dt)
  e.cool -= dt
  const t = (e.age += dt),
    c = m.width * 0.5,
    s = m.span,
    h = m.height
  const { stage, difficulty: d } = e.level
  if ((m.victoryTime || e.level !== m.level) && e.kind !== 'Rock' && e.dive < 0) {
    e.y -= h * 0.65 * dt
    if (e.y < -36) e.hp = 0
    return
  }
  if (t < 0) return
  function follow(x: number, y: number) {
    if (e.rejoining) e.rejoining = !approach(e, x, y, 240 * dt)
    else {
      e.x = x
      e.y = y
    }
  }
  if (e.kind === 'Rock') {
    follow(c + e.lane * s + sin(t * 3 + e.id) * 7, -12 + t * h * (0.27 + d * 0.14))
    if (e.y > h + 22) e.hp = 0
    return
  }
  if (e.kind === 'Boss') {
    e.orbit += dt * (0.51 + m.phase * 0.07)
    e.x = c + (s * 0.5 - 50) * 0.8 * sin(e.orbit)
    e.y = max(94, h * 0.22) + sin(t * 1.65) * 10 - 150 * max(0, 1 - t) ** 3
    return
  }
  if (e.dive >= 0) {
    const f = clamp(((e.dive += dt) - 0.63) / (1.65 - d * 0.4), 0, 1)
    follow(e.spawnX + (e.target - e.spawnX) * sin(f * PI * 0.5), e.spawnY + (h + 28 - e.spawnY) * f * f)
    if (f >= 1) e.hp = 0
    return
  }
  if (e.kind === 'Diver' && e.cool <= 0) {
    e.spawnX = e.x
    e.spawnY = e.y
    e.dive = 0
    e.target = m.p.x
    m.fx('duck')
    return
  }
  if (e.kind === 'Ninja' && e.cool <= 0) {
    m.burst(e, '#b288ff')
    e.lane = (m.rand() - 0.5) * 0.8
    e.cool = 2.2
  }
  if (e.kind === 'Medic' && e.cool <= 0) {
    const hurt = m.enemies.find((a) => a.level === m.level && a.hp > 0 && a.hp < a.max && a.kind !== 'Boss')
    if (hurt) {
      hurt.hp++
      m.popup(hurt, '+', '#7dffae')
    }
    e.cool = 1.8
  }
  const enter = max(0, 1 - t / 1.1) ** 3
  const retreat = max(0, t - (e.kind === 'Gold' ? 6 : 10))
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
  follow(clamp(x, c - s / 2 + 12, c + s / 2 - 12), max(43, y) - (y + 42) * enter - retreat * 130)
  if (retreat > 2) e.hp = 0
}
