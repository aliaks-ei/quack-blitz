import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission, STEP } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
import { idle } from '../src/engine/entities'
import { attack } from '../src/engine/finales'
import { incoming } from '../src/engine/combat'
import { loops, prepareLoop } from '../src/music'

function run(ship = 0, wave = 1, width = 480) {
  return new Mission(fresh({ ship, skin: 0, trail: 0 }, wave), width, width === 240 ? 520 : 300)
}

test('flight school can be completed on each hull and the real loadout stays fresh', () => {
  for (const ship of [0, 1, 2, 3]) {
    const m = run(ship, 1, ship % 2 ? 240 : 480)
    m.startLesson()
    const seen = new Set()
    for (let i = 0; i < 1200 && m.lesson !== 6; i++) {
      seen.add(m.lesson)
      const target = m.lesson === 1 ? m.enemies[0] : m.drops[0]
      const x = m.lesson === 5 && m.eggs.length ? m.width * 0.75 : (target?.x ?? m.p.x)
      m.tick({ ...idle(), target: { x, y: m.bottom } })
    }
    assert.equal(m.lesson, 6)
    assert.equal(seen.size, 5)
    assert.equal(m.pilot.charge,100)
    m.activate()
    assert.equal(m.lesson,7)
    assert.ok(m.ring)
    m.tick(idle())
    assert.ok(m.shots.length)
    assert.equal(m.tier, 2)
    assert.equal(m.checkpoint.gun, 1)
    assert.equal(m.checkpoint.score, 0)
  }
})
test('wing crossings cause one hit, even on a fast projectile', () => {
  for (const ship of [0, 1, 2, 3])
    for (const side of [-1, 1]) {
      const m = run(ship)
      m.p.immune = 0
      m.pilot.shield = false
      m.lastPilot = { ...m.p }
      m.eggs.push({
        kind: 'bolt',
        x: m.p.x + side * 15,
        y: m.p.y - 25,
        vx: 0,
        vy: 3000,
        near: false,
        odd: false,
        angle: 0
      })
      incoming(m, STEP)
      assert.equal(m.pilot.lives, 2)
      assert.equal(m.wingHit, side)
    }
})
test('fatal damage notifies the save owner before the explosion finishes', () => {
  const m = run(0, 47)
  m.p.immune = 0
  m.pilot.lives = 1
  let fatal = false
  m.onWave = () => {
    fatal = m.defeatTime > 0 && m.pilot.lives === 0
  }
  m.damage()
  assert.ok(fatal)
  assert.equal(m.state, 'flying')
})
test('a live phase two sweep crosses center and leaves an outside lane', () => {
  for (const width of [240, 480])
    for (const center of [false, true]) {
      const m = run(0, 120, width)
      m.tick(idle())
      const boss = m.enemies[0]
      m.phase = 2
      m.p.immune = 0
      m.pilot.shield = false
      m.p.x = width / 2 + (center ? 0 : m.span * 0.39)
      m.lastPilot = { ...m.p }
      attack(m, boss)
      m.enemies.length = 0
      for (let i = 0; i < 140; i++) incoming(m, STEP)
      assert.equal(m.pilot.lives, center ? 2 : 3)
    }
})
test('recovery assists briefly then drops straight and score labels coalesce', () => {
  const m = run()
  const d = m.drop(55, 20, 'Power Up', { recovery: true })!
  for (let i = 0; i < 60; i++) m.tick(idle())
  assert.ok(d.x > 55 && d.x < 100)
  assert.ok(Math.abs(d.driftX!) < 0.1)
  m.collect('Star')
  m.collect('Power Up')
  m.collect('Star')
  assert.equal(m.tier, 2)
  assert.ok(m.upgradeTime > 0)
  assert.ok(!m.points.some(point => point.label.includes('Lv')))
  assert.ok(m.points.some((p) => p.label === '+700'))
})
test('the last sample before each loop matches the sample preceding the restart', () => {
  assert.equal(loops.size, 6)
  for (const [track, [start, end]] of loops) {
    const samples = Float32Array.from({ length: 100000 }, (_, i) => Math.sin(i))
    const data = { sampleRate: 1000, numberOfChannels: 1, duration: 100, getChannelData: () => samples }
    prepareLoop(data as unknown as AudioBuffer, track)
    assert.equal(samples[Math.round(end * 1000) - 1], samples[Math.round(start * 1000) - 1])
  }
})
