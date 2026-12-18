// Copy into tests/ in Quackvasion, then run npm test.
// On 38f8f08 the first test passes and the other three expose feedback issues.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
import { idle } from '../src/engine/entities'

const comet = () => new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), 480, 300)

// Isolate a straight, slow egg in the dodge lesson or in live combat.
// Leave the ship stationary, level and unshielded in both cases.
function passEgg(offset: number, lesson = false) {
  const m = comet()
  if (lesson) m.lesson = 5
  m.nextSpawn = m.nextEgg = 10
  m.p.immune = 0
  m.pilot.shield = false
  m.eggs.push({
    kind: 'egg',
    x: m.p.x + offset,
    y: m.p.y - 25,
    vx: 0,
    vy: m.height * 0.19,
    angle: 0,
    near: false,
    odd: false
  })
  for (let tick = 0; tick < 60; tick++) m.tick(idle())
  return m
}

test('a clean skim rewards the Comet exactly once', () => {
  const m = passEgg(19)
  assert.equal(m.pilot.lives, 3)
  assert.equal(m.pilot.near, 1)
  assert.equal(m.pilot.score, 125)
  assert.equal(m.pilot.charge, 8)
})

test('a single egg that clips the wing cannot also award a close call', () => {
  const m = passEgg(18)
  assert.equal(m.pilot.lives, 2)
  assert.deepEqual(
    { near: m.pilot.near, score: m.pilot.score, charge: m.pilot.charge },
    { near: 0, score: 0, charge: 0 }
  )
})

test('Flight School accepts the same clean skim as combat', () => {
  const combat = passEgg(19)
  const lesson = passEgg(19, true)
  assert.equal(combat.pilot.lives, 3)
  assert.equal(lesson.lesson, 6, 'The egg passed the entire ship safely')
})

test('the first duck and hit effects disappear during the star lesson', () => {
  const m = comet()
  m.startLesson()
  for (let i = 0; i < 180 && m.lesson === 1; i++) {
    m.tick({ ...idle(), target: { x: m.enemies[0].x, y: m.p.y } })
  }
  assert.equal(m.lesson, 2)
  for (let i = 0; i < 30; i++) m.tick(idle())
  assert.deepEqual({ ducks: m.koPoses.length, impacts: m.impacts.length }, { ducks: 0, impacts: 0 })
})

for (const width of [240, 480])
  test('swept passes at ' + width, () => {
    for (const offset of [-19, 19, -18, 18, 18.3, 40, 0]) {
      const m = comet()
      m.resize(width, width === 240 ? 520 : 300)
      m.p.immune = 0
      m.nextSpawn = m.nextEgg = 10
      m.pilot.shield = false
      m.eggs.push({
        x: m.p.x + offset - (!offset ? 30 : 0),
        y: m.p.y - 25,
        vx: offset ? 0 : 3600,
        vy: 3000,
        angle: 0,
        near: false,
        odd: false
      })
      for (let i = 0; i < 121; i++) m.tick(idle())
      const skim = Math.abs(offset) === 19
      assert.deepEqual(
        [m.pilot.lives, m.pilot.near, m.pilot.score, m.pilot.charge, m.chain, m.sparks],
        [Math.abs(offset) < 18.4 ? 2 : 3, +skim, skim ? 125 : 0, skim ? 8 : 0, 0, 0]
      )
    }
  })
test('variant, turn, protection, resize, shield and erasure', () => {
  for (const mode of ['immune', 'blink', 'bubble', 'turn', 'shield', 'variant', 'resize', 'erase', 'wave']) {
    const m = comet()
    m.p.immune = 0
    m.pilot.shield = mode === 'shield'
    m.nextSpawn = m.nextEgg = 10
    if (mode === 'variant') m.eggWing = 3.4
    m.eggs.push({
      x: m.p.x + (mode === 'shield' ? 18 : mode === 'variant' ? 18.3 : 19),
      y: m.p.y - 2,
      vx: 0,
      vy: 60,
      angle: 0,
      near: false,
      odd: false
    })
    m.tick(idle())
    if (mode === 'immune') m.p.immune = 0.08
    if (mode === 'blink') m.blink = 0.08
    if (mode === 'bubble') m.bubble = 1
    if (mode === 'resize') m.resize(481, 300)
    if (mode === 'wave') m.age = m.level.duration
    if (mode === 'erase') {
      m.pilot.charge = 100
      m.activate()
    }
    for (let i = 0; i < 23; i++) m.tick({ ...idle(), dx: mode === 'turn' && i < 2 ? 1 : 0 })
    assert.equal(m.pilot.near, +['variant', 'resize', 'wave'].includes(mode), mode)
    if (mode === 'turn') assert.equal(m.pilot.lives, 2)
    if (mode === 'shield') assert.equal(m.pilot.shield, false)
  }
})

test('wide dodge teaches a real Blitz without campaign credit', () => {
  const m = passEgg(44, true)
  assert.equal(m.lesson, 6)
  assert.equal(m.pilot.charge, 100)
  m.activate()
  assert.equal(m.lesson, 7)
  assert.equal(m.eggs.length, 0)
  for (let i = 0; i < 60; i++) m.tick(idle())
  assert.equal(m.ring, 0)
  assert.ok(m.shots.length)
  assert.equal(m.pilot.score, 0)
})

import { hull, eggPass } from '../src/engine/combat'

test('the experimental edge stays 0.2 inside both tilted Comet wings', () => {
  for (const tilt of [-0.21, -0.1, 0, 0.1, 0.21]) {
    const m = comet()
    m.p.tilt = m.previousTilt = tilt
    m.lastPilot = { x: m.p.x, y: m.p.y }
    const parts = hull(m)
    for (const side of [-1, 1]) {
      const index = side < 0 ? 1 : 2
      const wing = parts[index].now
      const x = wing.x + side * 7.5
      const from = { x, y: wing.y - 20 }
      const egg = { x, y: wing.y + 20, vx: 0, vy: 40, angle: 0, odd: false, near: false }
      assert.equal(eggPass(parts, from, egg).part, index)
      const miss = eggPass(parts, from, egg, 3.4)
      assert.equal(miss.time, Infinity)
      assert.ok(miss.close && miss.clear)
    }
  }
})
