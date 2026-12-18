import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Weekly } from '../scripts/weekly'
import { Recorder } from '../src/engine/replay'
import { Mission } from '../src/engine/mission'
import { idle } from '../src/engine/entities'
test('atomic starts, verified ties, ownership, expiry and immutable outcomes', async () => {
  let time = Date.UTC(2026, 11, 18)
  const service = new Weekly(() => time)
  const a = service.guest(),
    b = service.guest()
  const week = service.current(a)
  const start = (key: string) => service.issue(a, key, week.id)
  const first = start('one'),
    second = start('two')
  assert.equal(start('two').id, second.id)
  const race = await Promise.allSettled(['last', 'fourth'].map(async (key) => start(key)))
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(service.current(a).remaining, 0)
  const spec = week.start
  const m = new Mission(spec.start, spec.width, spec.height, 'weekly', false, spec.seed)
  const rec = new Recorder(m)
  while (m.state === 'flying' && m.tickId < 54000) {
    rec.input(idle())
    m.tick(idle())
    rec.after()
  }
  const replay = rec.finish()
  const board = () => service.board(a, week.id, week.rules)
  assert.throws(() => service.finish(b, first.id, replay), /owner/)
  assert.throws(() => service.finish(a, second.id, { ...replay, score: -1 }), /mismatch/)
  assert.equal(board().rows.length, 0)
  const other = service.issue(b, 'first', week.id)
  const late = service.issue(b, 'late', week.id)
  const result = service.finish(a, first.id, replay)
  assert.deepEqual(service.finish(a, first.id, replay), result)
  assert.throws(() => service.finish(a, first.id, { ...replay, ticks: 1 }), /submitted/)
  for (const bad of [
    { rules: 'old' },
    { ticks: 90000 },
    { changes: [[-1, 'swap']] },
    { changes: [[0, 'resize', 240, 520]] },
    { rules: 'x'.repeat(2000001) }
  ]) {
    const guest = service.guest()
    assert.throws(() =>
      service.finish(guest, service.issue(guest, 'bad', week.id).id, { ...replay, ...bad } as typeof replay)
    )
  }
  time = week.expires + 1000
  assert.equal(service.current(a).remaining, 3)
  service.finish(b, other.id, replay)
  assert.deepEqual(
    board().rows.map((r) => r.rank),
    [1, 1]
  )
  time += 900000
  assert.throws(() => service.finish(b, late.id, replay), /expired/)
})

import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { port, weeklyRequest } from '../scripts/weekly-http'
test('local HTTP handlers issue and replay a real JSON submission without opening a socket', async () => {
  let token = ''
  async function request(url: string, body?: unknown) {
    const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
      url,
      method: body ? 'POST' : 'GET',
      headers: {
        host: '127.0.0.1:' + port,
        authorization: 'Bearer ' + token,
        'content-type': 'application/json'
      },
      socket: { remoteAddress: '127.0.0.1' }
    })
    let text = ''
    const res = {
      statusCode: 200,
      setHeader() {},
      end(s: string) {
        text = s
      }
    }
    await weeklyRequest(req as unknown as IncomingMessage, res as unknown as ServerResponse)
    assert.equal(res.statusCode, 200, text.slice(0, 100))
    return JSON.parse(text)
  }
  token = (await request('/guests', {})).token
  const week = await request('/current')
  const issue = await request('/attempts', { key: 'test', week: week.id })
  assert.equal(issue.remaining, 2)
  const s = issue.week.start
  const m = new Mission(s.start, s.width, s.height, 'weekly', false, s.seed)
  const rec = new Recorder(m)
  while (m.state === 'flying' && m.tickId < 54000) {
    rec.input(idle())
    m.tick(idle())
    rec.after()
  }
  const score = await request('/attempts/' + issue.id + '/finish', rec.finish())
  const board = await request('/leaderboard?week=' + week.id + '&rules=' + week.rules)
  assert.equal(board.own.score, score.score)
  assert.equal(board.rows.length, 1)
})
