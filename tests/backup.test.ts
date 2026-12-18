import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../src/engine/content'
import { createProfile, decodeBackup, encodeBackup, maxBackupBytes, readCareer } from '../src/engine/profile'

function fixture() {
  const profile = createProfile()
  Object.assign(profile, {
    ship: 2,
    skin: 1,
    trail: 3,
    unlocked: 5,
    best: 748302,
    highest: 61,
    seconds: 1890.43,
    kills: 2780,
    dailyWon: true,
    dailyScore: 31294,
    dailyDate: 20261215
  })
  profile.checkpoint = {
    ...fresh(profile, 62),
    weapon: 'Laser',
    gun: 12,
    magnetUsed: false,
    charge: 59.9,
    time: 1840.56
  }
  profile.anchor = { ...profile.checkpoint, wave: 61 }
  return { profile, settings: { speed: 100, modern: false, audio: false, soundtrack: true, reduced: true } }
}

test('full and empty campaigns round trip with their records, settings and fractional charge', () => {
  const data = fixture()
  for (const checkpoint of [data.profile.checkpoint, null]) {
    data.profile.checkpoint = checkpoint
    if (!checkpoint) data.profile.anchor = null
    const file = encodeBackup(data)
    assert.ok(file.length < maxBackupBytes)
    assert.deepEqual(decodeBackup(file), data)
  }
})

test('Quackvasion imports backups from before the rename', () => {
  const data = fixture()
  const file = JSON.parse(encodeBackup(data))
  assert.equal(file.format, 'quackvasion')
  assert.deepEqual(decodeBackup(JSON.stringify({ ...file, format: 'quack-blitz' })), data)
})

test('invalid input, foreign formats, future versions and malformed fields are rejected', () => {
  const valid = encodeBackup(fixture())
  for (const bad of ['', '{', 'null', '[]', '{}', valid.replace('quackvasion', 'other-game')]) {
    assert.throws(() => decodeBackup(bad))
  }
  const badFields = {
    '': { version: 3, extra: true },
    settings: { speed: 80, audio: 'false', reduced: null, soundtrack: 1, modern: undefined },
    profile: {
      version: 1,
      best: -1,
      kills: 1.1,
      seconds: 'NaN',
      unlocked: 10,
      highest: 121,
      ship: 9,
      skin: -1,
      trail: 5,
      checkpoint: {},
      bosses: null,
      maxGun: 1,
      dailyWon: 'yes',
      constructor: {}
    },
    'profile.checkpoint': {
      weapon: 'unknown',
      gun: 17,
      charge: 101,
      day: 20250101,
      magnetUsed: 1,
      lives: 0,
      shield: 0,
      wave: 121,
      near: -1,
      score: 1e22,
      ship: 6,
      time: null
    }
  }
  for (const [path, fields] of Object.entries(badFields)) {
    for (const [key, value] of Object.entries(fields)) {
      const file = JSON.parse(valid)
      const target = path ? path.split('.').reduce((obj, k) => obj[k], file) : file
      target[key] = value
      assert.throws(() => decodeBackup(JSON.stringify(file)), path + '.' + key)
    }
  }
})

test('loads existing v2 saves and preferences, and replacing a save can lower the old high score', () => {
  const legacy: Record<string, string> = {
    best: '900000',
    graphics: 'pixel',
    muted: 'true',
    music: 'off',
    reduced: 'true'
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => legacy[key.slice('quackblitz.'.length)] ?? null }
  })
  const { profile, settings } = fixture()
  const old = readCareer(JSON.stringify(profile))
  assert.deepEqual(old.profile, { ...profile, best: 900000 })
  assert.deepEqual(old.settings, { ...settings, soundtrack: false })
  assert.deepEqual(readCareer(JSON.stringify({ ...profile, settings })), { profile, settings })
})

test('pre-mastery backups gain only default counters', () => {
  const data = fixture()
  const file = JSON.parse(encodeBackup(data))
  file.version = 1
  for (const key of 'anchor legacyAnchor legacyBest arcadeBest arcadeWave arcadeMedals encountered assisted assistedBest spent anchorSpent'.split(
    ' '
  ))
    delete file.profile[key]
  data.profile.anchor = { ...data.profile.checkpoint! }
  Object.assign(data.profile, { legacyAnchor: true, legacyBest: data.profile.best, best: 0, encountered: 31 })
  file.profile.version = 2
  delete file.profile.checkpoint.magnetUsed
  file.profile.checkpoint.food = 4
  delete file.profile.medals
  delete file.profile.checkpoint.recovery
  delete file.profile.checkpoint.couriers
  assert.deepEqual(decodeBackup(JSON.stringify(file)), data)
  file.profile.checkpoint.couriers = 4
  assert.throws(() => decodeBackup(JSON.stringify(file)), /damaged/)
})

test('v2 imports validate legacy gun and food before migration', () => {
  for (const [old, current] of [
    ['Shotgun', 'Pulse'],
    ['Plasma', 'Tesla']
  ]) {
    const file = JSON.parse(encodeBackup(fixture()))
    file.version = 1
    for (const key of 'anchor legacyAnchor legacyBest arcadeBest arcadeWave arcadeMedals encountered assisted assistedBest spent anchorSpent'.split(
      ' '
    ))
      delete file.profile[key]
    file.profile.version = 2
    const c = file.profile.checkpoint
    delete c.magnetUsed
    Object.assign(c, { weapon: old, food: 4, lives: 1 })
    const next = decodeBackup(JSON.stringify(file)).profile
    assert.deepEqual(next, readCareer(JSON.stringify({ ...file.profile, settings: file.settings })).profile)
    assert.equal(next.checkpoint?.weapon, current)
    assert.equal(next.checkpoint?.lives, 1)
    assert.equal(next.checkpoint?.magnetUsed, false)
    assert.ok(!('food' in next.checkpoint!))
    c.food = 5
    assert.throws(() => decodeBackup(JSON.stringify(file)))
    c.food = 1
    c.weapon = 'Ricochet'
    assert.throws(() => decodeBackup(JSON.stringify(file)))
  }
})

test('v3 reserve and legacy mid-galaxy retry migrate exactly, future keys rejected', () => {
  const old = {
    version: 3,
    medals: 1,
    ship: 0,
    skin: 0,
    trail: 1,
    best: 4500,
    unlocked: 1,
    kills: 10,
    near: 1,
    perfect: 1,
    seconds: 60,
    highest: 16,
    bosses: 1,
    maxGun: false,
    dailyDate: 0,
    dailyScore: 0,
    dailyWon: false,
    checkpoint: { ...fresh({ ship: 0, skin: 0, trail: 1 }, 17), reserve: 'Laser', score: 4200 }
  }
  const file = {
    version: 1,
    format: 'quack-blitz',
    profile: old,
    settings: { audio: true, soundtrack: false, reduced: true, modern: true }
  }
  const migrated = decodeBackup(JSON.stringify(file))
  assert.equal(migrated.settings.speed, 100)
  assert.deepEqual(migrated.profile.anchor, old.checkpoint)
  assert.equal(migrated.profile.legacyBest, 4500)
  assert.equal(migrated.profile.arcadeBest, 0)
  assert.equal(migrated.profile.legacyAnchor, true)
  assert.throws(() => decodeBackup(JSON.stringify({ ...file, profile: { ...old, extra: true } })))
  assert.equal(
    decodeBackup(JSON.stringify({ ...file, profile: { ...old, checkpoint: null } })).profile.anchor,
    null
  )
  migrated.profile.anchor!.wave = 25
  assert.throws(() => decodeBackup(encodeBackup(migrated)))
})
