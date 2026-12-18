import { ref, shallowRef } from 'vue'
import { load, save } from './engine/profile'
import type { challenge } from './engine/week'
import type { Replay } from './engine/replay'

type Week = ReturnType<typeof challenge>
type Row = { alias: string; rank: number; completed: number; score: number; ticks: number }
export const available = import.meta.env.DEV && import.meta.env.VITE_WEEKLY === '1'
function attemptsLeft(count: number) {
  return count + (count === 1 ? ' attempt left' : ' attempts left')
}
export function competition(play: (week: Week) => void) {
  const week = shallowRef<Week & { remaining: number }>()
  const board = shallowRef<{ rows: Row[]; own?: Row }>()
  const status = ref(''),
    busy = ref(false)
  let token = load('weeklyGuest') || '',
    key = '',
    id = ''
  const pending = shallowRef<Replay>()
  async function api(path: string, body?: unknown) {
    const res = await fetch('/weekly/' + path, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000)
    })
    const data = await res.json()
    if (!res.ok) {
      if (data.error === 'unknown guest') {
        token = ''
        key = ''
      }
      if (data.error === 'week changed') key = ''
      if (
        [
          'expired',
          'wrong owner',
          'result mismatch',
          'invalid replay',
          'already submitted',
          'incompatible rules'
        ].includes(data.error)
      )
        pending.value = undefined
      throw Error(data.error)
    }
    return data
  }
  async function request(work: () => Promise<void>) {
    if (!available || busy.value) return
    busy.value = true
    status.value = 'Connecting…'
    try {
      await work()
    } catch (e) {
      status.value = 'Weekly unavailable · ' + (e instanceof Error ? e.message : 'Try again')
    } finally {
      busy.value = false
    }
  }
  async function refresh() {
    if (!token) {
      token = (await api('guests', {})).token
      save('weeklyGuest', token)
    }
    const current = await api('current')
    week.value = current
    board.value = await api('leaderboard?week=' + current.id + '&rules=' + current.rules)
    status.value = pending.value ? 'Result pending. Retry before the grace period ends.' : ''
  }
  return {
    week,
    board,
    busy,
    status,
    load: () => request(refresh),
    start: () =>
      request(async () => {
        if (!week.value || pending.value) return
        key ||= crypto.randomUUID()
        const issued = await api('attempts', { key, week: week.value.id })
        key = ''
        id = issued.id
        week.value = { ...issued.week, remaining: issued.remaining }
        status.value = attemptsLeft(issued.remaining)
        play(issued.week)
      }),
    submit: (replay?: Replay) =>
      request(async () => {
        pending.value = replay ?? pending.value
        if (!pending.value) return
        await api('attempts/' + id + '/finish', pending.value)
        pending.value = undefined
        await refresh()
        status.value = 'Verified · ' + attemptsLeft(week.value!.remaining)
      }),
    pending: () => !!pending.value
  }
}
