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
    food: 4,
    charge: 59.9,
    time: 1840.56
  }
  return { profile, settings: { modern: false, audio: false, soundtrack: true, reduced: true } }
}

test('full and empty campaigns round trip with their records, settings and fractional charge', () => {
  const data = fixture()
  for (const checkpoint of [data.profile.checkpoint, null]) {
    data.profile.checkpoint = checkpoint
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
    '': { version: 2, extra: true },
    settings: { audio: 'false', reduced: null, soundtrack: 1, modern: undefined },
    profile: {
      version: 1,
      best: -1,
      kills: 1.1,
      seconds: 'NaN',
      unlocked: 10,
      highest: 121,
      ship: 9,
      skin: -1,
      trail: 4,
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
      food: 5,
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
  delete file.profile.medals
  delete file.profile.checkpoint.recovery
  delete file.profile.checkpoint.couriers
  assert.deepEqual(decodeBackup(JSON.stringify(file)), data)
  file.profile.checkpoint.couriers = 4
  assert.throws(() => decodeBackup(JSON.stringify(file)), /damaged/)
})
