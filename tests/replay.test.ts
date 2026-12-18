import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mission } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
import { idle } from '../src/engine/entities'
import { Recorder, verify } from '../src/engine/replay'
test('daily input deltas, commands, resize and tampering', () => {
  const m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }, 1, 20261216), 480, 300)
  const rec = new Recorder(m)
  for (let i = 0; i < 30000 && m.state === 'flying'; i++) {
    if (i === 21) {
      m.swapWeapon()
      m.activate()
      m.swapWeapon()
    }
    if (i === 50) m.resize(533, 300)
    const input = i < 10 ? { ...idle(), dx: 1 } : i < 40 ? { ...idle(), target: { x: 147, y: 220 } } : idle()
    rec.input(input)
    m.tick(input)
    rec.after()
  }
  const r = rec.finish()
  assert.equal(verify(JSON.parse(JSON.stringify(r)), rec.initial).m.pilot.score, m.pilot.score)
  for (const change of [{ rules: 'old' }, { ticks: r.ticks - 1 }, { checks: [] }, { score: 1.5 }])
    assert.throws(() => verify({ ...r, ...change }, rec.initial))
  r.changes[0][2] = -1
  assert.throws(() => verify(r, rec.initial))
})

import { ghosts, clearGhost } from '../src/ghost'
test('ghost storage is optional and a matching verified ghost has no gameplay effects', async () => {
  let raw = '',
    denied = false
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() {
        return raw
      },
      setItem(_: string, value: string) {
        if (denied) throw Error('quota')
        raw = value
      }
    }
  })
  const fly = async () => {
    const game = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }, 1, 20261216), 480, 300)
    const finish = ghosts(game)
    for (let i = 0; i < 30000 && game.state === 'flying'; i++) {
      game.recording!.input(idle())
      game.tick(idle())
      game.recording!.after()
    }
    await finish!()
    return game
  }
  const first = await fly()
  assert.ok(raw.length)
  const second = await fly()
  assert.deepEqual(second.pilot, first.pilot)
  assert.ok(second.trackGhost)
  clearGhost()
  assert.equal(raw, '')
  denied = true
  assert.deepEqual((await fly()).pilot, first.pilot)
})
