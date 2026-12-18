import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
import { idle } from '../src/engine/entities'
const loadout = { ship: 0, skin: 0, trail: 0 }
test('fatal source survives callback and explosion', () => {
  const m = new Mission(fresh(loadout), 480, 300)
  m.pilot.lives = 1
  m.p.immune = 0
  m.damage('beam')
  assert.equal(m.lethal, undefined)
  m.p.immune = 0
  m.onWave = () => assert.equal(m.cause, 'An egg clipped your right wing')
  m.eggs.push({ x: m.p.x + 18, y: m.p.y - 10, angle: 0, near: false, odd: false, vx: 0, vy: 1200 })
  for (let i = 0; i < 140; i++) m.tick(idle())
  assert.equal(m.cause, 'An egg clipped your right wing')
})

test('Daily lock and Blitz score apply only on corresponding dates', () => {
  const m = new Mission(fresh(loadout, 1, 20261218), 240, 520)
  m.collect('Laser')
  m.swapWeapon()
  assert.equal(m.pilot.weapon, 'Ricochet')
  const b = new Mission(fresh(loadout, 1, 20261219), 240, 520)
  b.award(500)
  assert.equal(b.pilot.score, 0)
  b.pilot.charge = 100
  b.activate()
  b.award(500)
  b.award(900, 'wave')
  assert.equal(b.pilot.score, 500)
})

import { gameSeconds } from '../src/engine/speed'
test('fixed steps respect speed and cap only foreground contribution', () => {
  for (const rate of [60, 144])
    for (const speed of [100, 85, 70]) {
      assert.equal(Math.round(gameSeconds(1 / rate, speed, true) * 10 * rate * 60), 6 * speed)
      assert.equal(gameSeconds(0.8, speed, false), 0.1)
    }
})

test('Rush skips locked bosses and clears transient combat', () => {
  const m = new Mission({ ...fresh(loadout, 12), gun: 6 }, 480, 300, 'rush')
  m.rush = [12, 36]
  m.pilot.charge = 45
  m.freeze = 2
  m.blitz = 1
  m['finish']()
  assert.deepEqual([m.pilot.wave, m.pilot.charge, m.blitz, m.freeze, m.nextSpawn], [36, 45, 0, 0, 1.5])
  m['finish']()
  assert.equal(m.beaten, 2)
  assert.equal(m.finale, false)
})

test('one choice per boss, isolated stars and stacked effects', () => {
  const m = new Mission(fresh(loadout, 12), 480, 300, 'upgrades')
  for (const i of [0, 1, 2]) {
    m.pilot.wave = (i + 1) * 12
    m.level = new Mission(fresh(loadout, m.pilot.wave), 480, 300).level
    m['finish']()
    assert.ok(m.choosing)
    m.choose(i)
    m.choose(-1)
    assert.equal(m.pilot.wave, 13 + i * 12)
  }
  m.pilot.lives = 1
  assert.ok(m.lastStand)
  m.charge(10)
  assert.equal(m.pilot.charge, 8)
  const seed = m.seed
  for (let i = 0; i < 60; i++) m.eggs.push({ x: 120, y: 80, vx: 0, vy: 1, near: false, odd: false, angle: 0 })
  m.pilot.charge = 100
  m.activate()
  assert.equal(m.blitz, 4.2)
  assert.equal(m.seed, seed)
  assert.equal(m.drops.length + m.pending.length, 3)
})

import { saveCampaign, createProfile, decodeBackup, encodeBackup } from '../src/engine/profile'
test('galaxy anchor survives continued wave, death, retries, other modes and final victory', () => {
  for (const wave of [1, 13, 25, 109]) {
    const profile = createProfile()
    const entry = {
      ...fresh(loadout, wave),
      charge: 44,
      lives: 2,
      gun: 6,
      score: 180000,
      reserve: 'Laser' as const
    }
    saveCampaign(profile, new Mission(entry, 480, 300), false)
    const continued = new Mission({ ...entry, wave: wave + 4, score: 249999 }, 480, 300)
    saveCampaign(profile, continued, false)
    assert.equal(profile.checkpoint?.wave, wave + 4)
    continued.award(1)
    assert.equal(continued.pilot.lives, 3)
    continued.pilot.lives = 0
    for (let i = 0; i < 2; i++) saveCampaign(profile, continued, false)
    assert.deepEqual(profile.checkpoint, { ...entry, lives: 3, shield: true })
    assert.equal(profile.anchor?.lives, 2)
    assert.equal(profile.best, 250000)
    const before = JSON.stringify(profile)
    for (const mode of [
      'arcade',
      'practice',
      'boss',
      'upgrades',
      'feathers',
      'rush',
      'weekly',
      'daily'
    ] as const)
      saveCampaign(profile, new Mission(entry, 480, 300, mode), true)
    assert.equal(JSON.stringify(profile), before)
    const settings = { modern: true, soundtrack: true, audio: false, reduced: false, speed: 70 }
    assert.deepEqual(decodeBackup(encodeBackup({ profile, settings })).profile, profile)
    saveCampaign(profile, new Mission(fresh(loadout, 120), 480, 300), true)
    assert.equal(profile.anchor, null)
    assert.equal(profile.checkpoint, null)
  }
})

test('campaign opening reserves courier and training bonus without duplicating spent charge', () => {
  for (const width of [240, 480]) {
    const h = width === 240 ? 520 : 300
    for (const spent of [false, true]) {
      const m = new Mission(fresh(loadout, 2), width, h, 'campaign', spent)
      m.p.immune = 100
      m.p.reload = 100
      for (let i = 0; i < 1000; i++) m.tick(idle())
      assert.equal(m.sentCourier, true)
      assert.equal(m.pilot.charge, spent ? 0 : 100)
    }
    for (const wave of [1, 3, 4]) {
      const m = new Mission(fresh(loadout, wave), width, h)
      m.p.immune = m.p.reload = 100
      for (let i = 0; i < 1200; i++) m.tick(idle())
      assert.equal(m.sentCourier, false)
      if (wave === 1) assert.ok(m.arrowOffers >= 1 && m.arrowOffers <= 2)
      if (wave === 3) {
        assert.ok(m.flybyFired)
        assert.equal(m.boss, false)
      }
      if (wave === 4) assert.ok(m.utilitySent)
    }
  }
})
