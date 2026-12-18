import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission, STEP } from '../src/engine/mission'
import { spawn, moveEnemy } from '../src/engine/director'
import { fresh, weapons, ships, guns, type Weapon } from '../src/engine/content'
import { fire, moveShot, incoming } from '../src/engine/combat'
import { idle, type Cause, type Shot } from '../src/engine/entities'
import { gate, guarded, advance } from '../src/engine/finales'

function arena(ship = 0, wave = 2) {
  const m = new Mission(fresh({ ship, skin: 0, trail: 0 }, wave), 480, 300)
  m.p.immune = 0
  m.nextSpawn = m.nextEgg = 100
  m.lastPilot = { x: m.p.x, y: m.p.y }
  return m
}
function bolt(weapon: Weapon = 'Pulse'): Shot {
  return { x: 240, y: 240, vx: 0, vy: -18000, weapon, life: 1, damage: 1, hit: [] }
}
function enemy(m: Mission, x: number, y: number, hp = 1) {
  return Object.assign(spawn(m, 'Duck', 0), { x, y, hp, max: hp })
}
function egg(x: number, y: number, vy = 60) {
  return { x, y, vx: 0, vy, angle: 0, odd: false, near: false }
}
test('first surface wins, including ties, crossings and exits in a single step', () => {
  for (const reverse of [false, true]) {
    const m = arena()
    const back = enemy(m, 240, 40),
      front = enemy(m, 240, 170),
      tie = enemy(m, 240, 170)
    if (reverse) m.enemies.reverse()
    const s = bolt()
    assert.equal(moveShot(m, s, STEP), false)
    assert.equal(front.hp, 0)
    assert.equal(back.hp + tie.hp, 2)
    assert.ok(s.y > 180 && s.y < 183)
    assert.equal(m.impacts[0].target, front.id)
    assert.equal(m.pilot.kills, 1)
  }
  const m = arena()
  const crossing = enemy(m, 280, 90)
  crossing.prev = { x: 200, y: 90 }
  moveShot(m, bolt(), STEP)
  assert.equal(crossing.hp, 0)
})
test('Laser tracks actual contact time, pierces in order and ticks at 100ms', () => {
  const m = arena()
  const front = enemy(m, 240, 160, 50),
    rear = enemy(m, 240, 90, 50)
  front.kind = 'Guard'
  front.age = 0.2
  rear.group = 3
  m.collect('Laser')
  fire(m)
  const laser = m.shots[0]
  for (let i = 0; i < 31; i++) {
    m.tickId++
    moveShot(m, laser, STEP)
  }
  assert.equal(front.hp + rear.hp, 100)
  for (let i = 0; i < 12; i++) {
    m.tickId++
    moveShot(m, laser, STEP)
  }
  assert.ok(front.hp < 50 && rear.hp < 50)
  const ticks = m.impacts.filter((i) => i.target === rear.id)
  assert.equal(ticks.length, 2)
  assert.equal(ticks[1].tick - ticks[0].tick, 6)
})
test('Laser fires immediately, tracks the pilot and scales live without stacking or retaining old targets', () => {
  const m = arena(1)
  m.collect('Laser')
  const target = enemy(m, 240, 110, 500)
  fire(m)
  const beam = m.shots[0]
  for (let i = 0; i < 600; i++) {
    m.tickId++
    if (i % 11 === 0) fire(m)
    assert.equal(m.shots.length, 1)
    assert.ok(moveShot(m, beam, STEP))
    assert.equal(beam.charging, false)
  }
  assert.ok(Math.abs(500 - target.hp - 100) < 1e-6)
  m.collect('Power Up')
  m.p.x += 60
  for (let i = 0; i < 7; i++) {
    m.tickId++
    moveShot(m, beam, STEP)
  }
  assert.equal(beam.x, m.p.x)
  assert.equal(beam.charging, false)
  assert.equal(beam.nextHit?.size, 0)
  assert.equal(beam.tier, 2)
  assert.equal(beam.damage, 1.24)
  m.blitz = 1
  moveShot(m, beam, STEP)
  assert.equal(beam.tier, 3)
  assert.ok(beam.damage > 1)
  m.collect('Laser')
  assert.equal(m.shots[0], beam)
  m.collect('Tesla')
  assert.equal(m.shots.length, 0)
  assert.equal(m.p.reload, 0)
  m.collect('Laser')
  fire(m)
  assert.equal(m.shots[0].life, 0)
})
test('Comet strengthens the live beam, escorts still fire and defeat cuts power', () => {
  const m = arena()
  m.collect('Laser')
  m.wing = 3
  const duck = enemy(m, 240, 100, 500)
  m.pilot.lives = 1
  m.pilot.shield = false
  let focused = false,
    normal = false
  const helpers = new Set<number>()
  for (let i = 0; i < 120; i++) {
    duck.x = m.p.x
    m.tick(idle())
    const beams = m.shots.filter((s) => s.weapon === 'Laser')
    assert.equal(beams.length, 1)
    for (const s of m.shots) if (s.source === 'Wingman') helpers.add(s.id!)
    assert.equal(beams[0].charging, false)
    if (m.flare) focused ||= beams[0].damage === 2
    else normal ||= beams[0].damage === 1
  }
  assert.ok(normal && focused)
  assert.ok(helpers.size > 2)
  m.damage('egg', m.p)
  assert.ok(!m.shots.some((s) => s.weapon === 'Laser'))
})
test('Tesla visits each neighbor once, Homing can be intercepted and Ricochet banks only once', () => {
  const m = arena()
  for (let i = 0; i < 6; i++) enemy(m, 240 + 35 * i, 110, 4)
  moveShot(m, { ...bolt('Tesla'), tier: 6 }, STEP)
  assert.equal(m.arcs.length, 4)
  assert.equal(new Set(m.impacts.map((i) => i.target)).size, 5)
  const n = arena(),
    target = enemy(n, 240, 40),
    escort = enemy(n, 240, 150)
  moveShot(n, { ...bolt('Homing'), lock: target.id }, STEP)
  assert.equal(escort.hp, 0)
  assert.equal(target.hp, 1)
  target.hp = 0
  const b = bolt('Ricochet')
  Object.assign(b, { x: 465, y: 160, vx: 1200, vy: 0, radius: 2 })
  assert.ok(moveShot(n, b, STEP))
  assert.equal(b.x, 459)
  assert.equal(b.vx, -1200)
  const body = enemy(n, 415, 160)
  moveShot(n, b, STEP)
  assert.equal(moveShot(n, b, STEP), false)
  assert.ok(body.hp <= 0)
})
test('all twenty loadouts can fire each power tier without mutating saved power', () => {
  for (const [ship] of ships.entries())
    for (const weapon of weapons)
      for (const gun of guns) {
        const m = arena(ship)
        Object.assign(m.pilot, { gun, weapon })
        enemy(m, 240, 100, 150)
        m.blitz = 0.5
        m.hold = 1
        fire(m)
        assert.ok(m.shots.length > 0 && m.shots.every((s) => s.weapon === weapon && s.tier! >= 3))
        assert.equal(m.pilot.gun, gun)
        assert.equal(
          m.shots.filter((s) => s.delay === 0.082).length,
          Number(ship === 0 && weapon !== 'Laser')
        )
      }
})
test('defenses resolve once, only eggs trigger Bubble and forward Halo', () => {
  for (const cause of ['egg', 'bolt', 'shard', 'mine', 'rock', 'beam', 'body'] as Cause[]) {
    for (const state of ['immune', 'bubble', 'halo', 'shield', 'bare', 'fatal']) {
      const m = arena(state === 'halo' ? 1 : 0)
      const egg = cause === 'egg' && (state === 'bubble' || state === 'halo')
      m.pilot.lives = state === 'fatal' ? 1 : 3
      m.pilot.gun = 6
      m.p.immune = state === 'immune' ? 1 : 0
      m.pilot.shield = state === 'shield'
      m.bubble = state === 'bubble' ? 1 : 0
      m.damage(cause, { x: 240, y: 239 }, 34)
      assert.equal(
        m.pilot.lives,
        state === 'fatal' ? 0 : state === 'immune' || state === 'shield' || egg ? 3 : 2,
        cause + ' ' + state
      )
      assert.equal(m.pilot.gun, egg || state === 'immune' || state === 'shield' ? 6 : 3)
      assert.equal(!!m.defeatTime, state === 'fatal')
      const left = m.pilot.lives
      if (!egg) {
        m.damage(cause)
        assert.equal(m.pilot.lives, left)
      }
    }
  }
  const m = arena(1)
  m.damage('egg', { x: 240, y: 258 })
  assert.equal(m.pilot.lives, 2)
})
test('swept eggs and beams cannot tunnel and a telegraph is harmless', () => {
  const m = arena()
  m.eggs.push(egg(240, 110, 12000))
  incoming(m, STEP)
  assert.equal(m.pilot.lives, 2)
  assert.equal(m.eggs.length, 0)
  m.p.immune = 0
  m.beams.push({ x: 240, angle: 0, age: 0.5, spin: 0 })
  incoming(m, STEP)
  assert.equal(m.pilot.lives, 2)
  m.beams[0].age = 1
  m.lastPilot.x = 219
  m.p.x = 260
  incoming(m, STEP)
  assert.equal(m.pilot.lives, 1)
})
test('Wisp reverses through eggs, Halo returns one, Volt earns its third spark', () => {
  const w = arena(2)
  for (let i = 0; i < 25; i++) w.tick({ ...idle(), dx: 1 })
  const x = w.p.x
  w.eggs.push(egg(x - 30, w.p.y))
  w.tick({ ...idle(), dx: -1 })
  assert.equal(w.p.x, x - 60)
  assert.equal(w.pilot.lives, 3)
  assert.equal(w.cooldown, 3)
  const h = arena(1)
  h.eggs.push(egg(240, 234))
  h.tick(idle())
  assert.equal(h.halo, 8)
  assert.equal(h.shots[0].source, 'Halo')
  const v = arena(3)
  for (let i = 0; i < 3; i++) {
    v.eggs.push(egg(262, 254))
    for (let j = 0; j < 20; j++) v.tick(idle())
  }
  assert.equal(v.pilot.charge, 49)
  assert.equal(v.sparks, 0)
})
test('Blitz awards at activation once and keeps only inert visuals around the original center', () => {
  const m = arena()
  const events: string[] = []
  m.fx = (k) => events.push(k)
  m.eggs.push(egg(80, 40))
  m.charge(100)
  m.charge(1)
  m.activate()
  m.activate()
  assert.equal(events.filter((e) => e === 'ready').length, 1)
  assert.equal(m.pilot.score, 50)
  assert.equal(m.copies.length, 1)
  m.eggs.push(egg(40, 40))
  for (let i = 0; i < 40; i++) m.tick({ ...idle(), dx: 1 })
  assert.equal(m.origin.x, 240)
  assert.equal(m.copies.length, 0)
  assert.equal(m.eggs.length, 1)
  assert.equal(m.pilot.score, 50)
})
test('score thresholds consume full slots and never restore lost hearts on retry', () => {
  const m = arena()
  m.pilot.score = 49900
  m.pilot.lives = 4
  m.collect('Star')
  assert.equal(m.pilot.lives, 5)
  m.award(50000)
  m.damage()
  m.collect('Star')
  assert.equal(m.pilot.lives, 4)
  m.award(100000)
  assert.equal(m.pilot.lives, 5)
  m.pilot.lives = 1
  m.age = 29
  m.tick(idle())
  const retry = new Mission(m.checkpoint, m.width, m.height)
  assert.equal(retry.pilot.lives, 1)
  assert.equal(retry.pilot.score, m.pilot.score)
})
test('Magnet has a fixed roll, consumes the galaxy flag and excludes cargo and route stars', () => {
  const m = arena()
  let count = 0
  for (let i = 0; i < 10000; i++) {
    m.pilot.magnetUsed = false
    if (m.reward() === 'Magnet') count++
  }
  assert.ok(count >= 335 && count <= 465, String(count))
  m.pilot.magnetUsed = false
  m.rand = () => 0
  assert.equal(m.reward(), 'Magnet')
  assert.equal(m.checkpoint.magnetUsed, true)
  assert.notEqual(m.reward(), 'Magnet')
  m.drop(22, 79, 'Laser')
  m.drop(33, 88, 'Star', { route: 0 })
  m.drop(44, 79, 'Shield')
  m.magnet = 0.05
  for (let i = 0; i < 5; i++) m.tick(idle())
  assert.equal(m.drops[0].x, 22)
  assert.equal(m.drops[1].x, 33)
  assert.ok(m.drops[2].x > 44 && m.drops[2].x < 70)
})
test('deferred drops never overwrite existing metadata or credit old routes', () => {
  const m = arena(0, 6)
  for (let i = 0; i < 24; i++) m.drop(20, i, 'Star')
  const end = m.drops.at(-1)!
  assert.equal(m.drop(70, 50, 'Power Up', { recovery: true }), undefined)
  assert.equal(end.recovery, undefined)
  m.drops[0].y = 400
  m.tick(idle())
  assert.equal(m.drops.at(-1)?.recovery, true)
  assert.equal(m.drops.length, 24)
  const d = m.drops[1]
  Object.assign(d, { x: m.p.x, y: m.p.y, wave: 5, route: 1 })
  m.tick(idle())
  assert.equal(m.routes[1], 0)
})
test('couriers stay in play and dashing ducks remain targetable', () => {
  const m = arena()
  const c = spawn(m, 'Courier', 0)
  c.cargo = 'Laser'
  c.age = 5.99
  moveEnemy(m, c, STEP)
  assert.ok(c.hp > 0)
  for (let i = 0; i < 90; i++) moveEnemy(m, c, STEP)
  assert.ok(c.hp > 0 && m.hasTarget(c))
  assert.equal(m.pilot.kills, 0)
  moveShot(m, { ...bolt('Pulse'), x: c.x, damage: 100 }, STEP)
  assert.equal(c.end, 'destroyed')
  assert.equal(m.koPoses[0], c)
  for (const kind of ['Ninja', 'Decoy'] as const) {
    const e = spawn(m, kind, 0.2)
    e.age = 2
    e.cool = 0
    e.y = 55
    moveEnemy(m, e, STEP)
    assert.ok(e.rejoining && m.hasTarget(e))
  }
})
test('four phases clamp overkill and final eye only takes damage when open', () => {
  const m = arena(0, 120)
  m.nextSpawn = 0
  for (let i = 0; i < 100; i++) m.tick(idle())
  const core = m.enemies[0]
  m.hit(core, 9999, core)
  assert.ok(Math.abs(core.hp - core.max * 0.7) < 1e-5)
  advance(m, core, STEP)
  assert.equal(m.phase, 1)
  for (const part of m.enemies.slice(1)) part.hp = 0
  for (const phase of [2, 3, 4]) {
    advance(m, core, STEP)
    assert.equal(m.phase, phase)
    assert.ok(guarded(m, core))
    m.locked = 0
    m.hit(core, 9999, core)
    if (phase === 4) assert.ok(core.hp > 0)
    else assert.ok(Math.abs(core.hp - core.max * gate(m)) < 1e-4)
  }
  m.window = 1.2
  m.hit(core, 9999, core)
  assert.equal(core.hp, 0)
})
test('Daily visits all ten shorter bosses from deterministic seeds', () => {
  const names = new Set<string>()
  for (let day = 20261210; day < 20261220; day++) {
    const m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }, 6, day), 480, 300)
    m.tick(idle())
    names.add(m.level.foe)
    const other = arena(0, (m.level.galaxy + 1) * 12)
    other.nextSpawn = 0
    other.tick(idle())
    assert.ok(m.enemies[0].max < other.enemies[0].max)
  }
  assert.equal(names.size, 10)
})

test('ordinary bolts reach the open eye across multiple ticks, and armor stops a miss', () => {
  const m = arena(0, 120)
  const boss = spawn(m, 'Boss', 0)
  Object.assign(boss, { x: 240, y: 110, hp: 100, age: 4 })
  m.phase = 4
  m.window = 1
  for (const x of [300, 240]) {
    const shot = { ...bolt(), x, vy: -380 }
    for (let i = 0; i < 30 && moveShot(m, shot, STEP); i++) {}
  }
  assert.deepEqual(
    m.impacts.map((i) => i.outcome),
    ['blocked', 'damaged']
  )
  assert.ok(m.impacts[1].y < 140)
})
test('continuous lifecycle at squad changes, including skipped deaths and resize', () => {
  const m = arena(0, 40)
  m.nextSpawn = 0
  m.nextEgg = 1
  m.p.immune = 100
  const live = new Set<number>()
  m.trace = (kind, e) => {
    if (kind === 'born') {
      assert.ok(!live.has(e.id!))
      live.add(e.id!)
      assert.ok(e.source && e.wave)
    } else {
      assert.ok(e.end)
      assert.ok(live.delete(e.id!))
    }
  }
  for (let i = 0; i < 60 * 36; i++) {
    if (i === 540) m.resize(240, 520)
    if (i === 680) m.resize(480, 300)
    m.tick(idle())
    for (const e of m.enemies) {
      if (!e.prev || e.age <= STEP || e.prev.y < 0 || e.y < 0) continue
      assert.ok(Math.hypot(e.x - e.prev.x, e.y - e.prev.y) < 24, 'jump ' + e.kind + ' ' + e.id)
    }
    assert.deepEqual(
      live,
      new Set([...m.enemies, ...m.shots, ...m.drops, ...m.beams, ...m.eggs].map((e) => e.id))
    )
  }
})
test('Afterburner scales steady speed exactly twice and stops at touch destinations', () => {
  const normal = arena(),
    fast = arena()
  fast.collect('Afterburner')
  for (let i = 0; i < 12; i++) fast.tick(idle())
  const input = { ...idle(), dx: 1 }
  for (let i = 0; i < 10; i++) {
    normal.tick(input)
    fast.tick(input)
  }
  assert.ok(Math.abs((normal.p.x - 240) * 2 - (fast.p.x - 240)) < 0.001)
  fast.tick({ ...idle(), target: { x: 345, y: 250 } })
  assert.equal(fast.p.x, 345)
})

test('skim reports actual gain and sustains only a live chain',()=>{
 for(const charge of [0,97,100]){
 const m=arena();m.pilot.charge=charge;m.skim(m.p)
 assert.equal(m.chain,0)
 assert.equal(m.points.at(-1)?.label,charge===100?'Close!':charge?'+3 Blitz':'+8 Blitz')
 m.chain=.4;m.combo=5;m.blitz=1;m.skim(m.p)
 assert.deepEqual([m.chain,m.combo,m.pilot.charge],[1.75,5,Math.min(100,charge+8)])
 }
})
test('feathers cap ordinary eggs and hits',()=>{
 const m=arena();m.feathers=true;m.pilot.charge=100
 const duck=enemy(m,240,147,4)
 for(let i=0;i<20;i++)m.eggs.push(egg(240,175))
 m.activate();assert.equal(m.shots.length,12);assert.equal(m.pilot.score,1000)
 for(let i=0;i<30;i++)for(const s of [...m.shots])if(!moveShot(m,s,STEP))m.shots.splice(m.shots.indexOf(s),1)
 assert.equal(duck.hp,2);assert.equal(m.shots.length,0)
})

test('two skims pay separately, a simultaneous heart loss ends the chain',()=>{
 const m=arena()
 m.chain=1;m.combo=4;m.pilot.shield=false
 m.eggs.push(egg(m.p.x-19,m.p.y-25,3000),egg(m.p.x+19,m.p.y-25,3000),egg(m.p.x,m.p.y-25,3000))
 m.tick(idle())
 assert.deepEqual([m.pilot.near,m.pilot.charge,m.pilot.score,m.chain,m.combo],[2,16,250,0,0])
 assert.equal(m.points.filter(p=>p.label==='+16 Blitz').length,1)
})
