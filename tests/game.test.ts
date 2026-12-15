import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, galaxies, guns, lastWave, levelInfo, specials, weapons } from '../src/engine/content'
import { idle } from '../src/engine/entities'
import { Mission } from '../src/engine/mission'
import { spawn } from '../src/engine/director'
import { createProfile, readCareer, load, save } from '../src/engine/profile'

const start = { ship: 0, skin: 0, trail: 0 }
const game = (wave = 1, ship = 0) => new Mission(fresh({ ...start, ship }, wave), 480, 300)
function step(m: Mission, n: number) {
  const input = idle()
  for (let i = 0; i < n; i++) m.tick(input)
}

test('persistent stacks, cap, shield and damage', () => {
  const m = game()
  for (const n of guns.slice(1)) {
    m.collect('Triple')
    assert.equal(m.pilot.gun, n)
  }
  m.collect('Triple')
  assert.equal(m.pilot.score, 1000)
  m.p.immune = 100
  step(m, 12 * 60)
  assert.equal(m.pilot.gun, 15)
  m.p.immune = 0
  m.damage()
  assert.equal(m.pilot.gun, 15)
  assert.equal(m.pilot.lives, 3)
  m.p.immune = 0
  m.damage()
  assert.equal(m.pilot.gun, 1)
  assert.equal(m.pilot.lives, 2)
})
test('all weapon swaps preserve stacks and emit their own volleys', () => {
  for (const weapon of weapons) {
    const m = game()
    m.collect('Triple')
    m.collect('Triple')
    m.collect(weapon)
    spawn(m, 'Duck', 0)
    step(m, 1)
    assert.equal(m.pilot.gun, 6)
    assert.equal(m.shots.length, 6)
    assert.ok(m.shots.every((a) => a.weapon === weapon))
  }
})
test('Blitz preserves gun, charges once and removes attacks', () => {
  const m = game()
  m.collect('Triple')
  m.nextSpawn = 10 // Keep new pickups out of the Blitz expiry check.
  m.charge(100)
  m.eggs.push({ x: 1, y: 2, vx: 0, vy: 1, angle: 0, odd: false, near: false })
  m.beams.push({ x: 1, age: 1, angle: 0, spin: 0 })
  m.activate()
  assert.equal(m.eggs.length + m.beams.length, 0)
  assert.equal(m.pilot.charge, 0)
  step(m, 240)
  assert.equal(m.blitz, 0)
  assert.equal(m.pilot.gun, 3)
})
test('loot, time limited powers, and healing', () => {
  const m = game(2)
  for (const type of ['Shield', 'Magnet', 'Freeze', 'Wingmen', 'Vortex', 'Lucky'] as const) m.collect(type)
  assert.ok(m.pilot.shield && m.magnet && m.freeze && m.wing && m.vortex)
  const before = m.pilot.lives
  for (let i = 0; i < 5; i++) m.collect('Drumstick')
  assert.equal(m.pilot.lives, before + 1)
  m.p.immune = 30
  step(m, 60 * 19)
  assert.equal(m.freeze + m.magnet + m.wing + m.vortex, 0)
})
test('ships modify shields, speed and Blitz', () => {
  assert.equal(game(2, 1).pilot.shield, true)
  const wisp = game(2, 2),
    comet = game(2)
  for (const m of [wisp, comet]) m.tick({ ...idle(), dx: 1 })
  assert.ok(wisp.p.x > comet.p.x)
  assert.equal(game(2, 3).pilot.ship, 3)
})
test('five bonus rounds and ten boss encounters across 120 waves', () => {
  const all = Array.from({ length: lastWave }, (_, i) => levelInfo(i + 1))
  assert.equal(all.filter((a) => a.stage === 'Boss').length, galaxies.length)
  assert.equal(new Set(all.filter((a) => a.stage === 'Boss').map((a) => a.foe)).size, 5)
  for (const name of specials) assert.equal(all.filter((a) => a.stage === name).length, 6)
  const m = game(3)
  step(m, 180)
  assert.ok(m.enemies.some((e) => e.kind === 'Rock'))
  assert.equal(m.shots.length, 0)
})
test('each boss changes phase, has a reward and the last one ends the campaign', () => {
  for (let w = 12; w <= 120; w += 12) {
    const m = game(w)
    step(m, 100)
    const boss = m.enemies[0]
    assert.equal(boss.kind, 'Boss')
    for (const phase of [2, 3]) {
      boss.hp = boss.max * (phase === 2 ? 0.5 : 0.2)
      m.nextEgg = 0
      step(m, 1)
      assert.equal(m.phase, phase)
      assert.equal(m.pilot.shield, true)
    }
    boss.hp = 0.1
    m.shots.push({ x: boss.x, y: boss.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 1, life: 1 })
    step(m, 260)
    if (w === 120) assert.equal(m.state, 'won')
    else assert.equal(m.checkpoint.wave, w + 1)
  }
})
test('daily wave seeds are reproducible and wave six is a boss', () => {
  const c = fresh(start, 1, 20261215)
  const a = new Mission(c, 480, 300),
    b = new Mission(c, 480, 300)
  step(a, 360)
  step(b, 360)
  assert.deepEqual(a.enemies, b.enemies)
  assert.deepEqual(a.eggs, b.eggs)
  assert.equal(levelInfo(6, c.day).stage, 'Boss')
})
test('round trip a checkpoint without adding profile fields or accepting corrupt saves', () => {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem: (k: string, v: string) => data.set(k, v), getItem: (k: string) => data.get(k) }
  })
  const p = createProfile()
  p.checkpoint = { ...fresh(p, 58), gun: 12, score: 5115 }
  save('career', JSON.stringify(p))
  assert.deepEqual(readCareer(load('career')).profile.checkpoint, p.checkpoint)
  assert.ok(!('checkpoint' in p.checkpoint))
  p.checkpoint.wave = 501
  save('career', JSON.stringify(p))
  assert.equal(readCareer(load('career')).profile.checkpoint, null)
})
