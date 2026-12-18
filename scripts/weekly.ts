import { randomUUID, createHash } from 'node:crypto'
import { challenge } from '../src/engine/week'
import { verify, type Replay } from '../src/engine/replay'

type Row = { alias: string; completed: number; score: number; ticks: number }
type Attempt = {
  owner: string
  key: string
  week: ReturnType<typeof challenge>
  digest?: string
  result?: Row
  error?: string
}
function compare(a: Row, b: Row) {
  return b.completed - a.completed || b.score - a.score || a.ticks - b.ticks
}
function fail(reason: string): never {
  throw Error(reason)
}
export class Weekly {
  private attempts = new Map<string, Attempt>()
  private guests = new Map<string, string>()
  constructor(private now = Date.now) {}
  guest() {
    if (this.guests.size >= 500) fail('guest limit')
    const token = randomUUID()
    this.guests.set(token, 'Pilot ' + (this.guests.size + 1))
    return token
  }
  current(owner: string) {
    if (!this.guests.has(owner)) fail('unknown guest')
    const now = this.now(),
      week = challenge(now)
    let remaining = 3
    for (const [id, a] of this.attempts) {
      if (a.week.expires + 8 * 86400000 < now) this.attempts.delete(id)
      else if (a.owner === owner && a.week.id === week.id) remaining--
    }
    return { ...week, remaining, now }
  }
  issue(owner: string, key: string, weekId: string) {
    const current = this.current(owner)
    if (typeof key !== 'string' || !/^[-a-zA-Z0-9]{1,64}$/.test(key)) fail('invalid key')
    for (const [id, a] of this.attempts)
      if (a.owner === owner && a.key === key && a.week.id === weekId)
        return { id, week: a.week, remaining: current.remaining }
    if (weekId !== current.id) fail('week changed')
    if (!current.remaining) fail('no attempts left')
    const id = randomUUID(),
      week = challenge(current.now)
    this.attempts.set(id, { week, owner, key })
    return { id, week, remaining: current.remaining - 1 }
  }
  finish(owner: string, id: string, replay: Replay) {
    const attempt = this.attempts.get(id)
    if (!attempt || attempt.owner !== owner) return fail('wrong owner')
    const body = JSON.stringify(replay)
    if (!body || Buffer.byteLength(body) > 2000000) fail('payload too large')
    const digest = createHash('sha256').update(body).digest('hex')
    if (attempt.digest) {
      if (attempt.digest !== digest) fail('already submitted')
      if (attempt.error) fail(attempt.error)
      return attempt.result!
    }
    if (this.now() > attempt.week.expires + 900000) fail('expired')
    // No await between reservation, bounded verification and publication.
    try {
      const { m } = verify(replay, attempt.week.start, false)
      const result = {
        alias: this.guests.get(owner)!,
        completed: m.pilot.wave - attempt.week.start.start.wave + Number(m.state === 'won'),
        score: m.pilot.score,
        ticks: Math.round(m.pilot.time * 60)
      }
      Object.assign(attempt, { digest, result })
      return result
    } catch (e) {
      if (
        !(e instanceof Error) ||
        !/^(incompatible rules|invalid replay|result mismatch|early terminal|divergent tick)/.test(e.message)
      )
        throw e
      attempt.digest = digest
      attempt.error = e.message
      throw e
    }
  }
  board(owner: string, week: string, rules: string, page = 0) {
    this.current(owner)
    const best = new Map<string, Row>()
    for (const a of this.attempts.values()) {
      if (a.week.id !== week || a.week.rules !== rules || !a.result) continue
      const old = best.get(a.owner)
      if (!old || compare(a.result, old) < 0) best.set(a.owner, a.result)
    }
    let rank = 0
    const rows = [...best.values()].sort(compare).map((r, i, list) => {
      if (!i || compare(list[i - 1], r)) rank = i + 1
      return { ...r, rank }
    })
    return {
      rows: rows.slice(page * 25, page * 25 + 25),
      own: rows.find((r) => r.alias === this.guests.get(owner))
    }
  }
}
