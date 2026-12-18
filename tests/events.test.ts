import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collector } from '../src/events'
import { Mission } from '../src/engine/mission'
import { fresh } from '../src/engine/content'
test('segments guard repeated callbacks and tolerate tracker failure', () => {
  const m = new Mission(fresh({ ship: 0, skin: 0, trail: 0 }), 480, 300)
  const events: string[] = []
  for (const outcome of ['save', 'dead', 'won']) {
    const a = collector((name) => events.push(name))(m, 'campaign')
    a.emit('run_start')
    a.emit('run_start')
    m.collect('Power Up')
    m.collect('Power Up')
    a.end(outcome)
    a.end(outcome)
  }
  assert.deepEqual(events, Array(3).fill(['run_start', 'first_power', 'run_end']).flat())
  collector(() => {
    throw Error()
  })(m, 'practice').end('save')
})
