import { Recorder, verifyLocal, type Replay } from './engine/replay'
import type { Mission } from './engine/mission'
import { load, save } from './engine/profile'
const key = 'ghost.1'
let generation = 0
export function clearGhost() {
  generation++
  return save(key, '')
}
export function ghosts(m: Mission) {
  const rec = new Recorder(m)
  if (m.mode === 'weekly') return
  const get = (): Replay[] => {
    try {
      const data = JSON.parse(load(key) ?? '[]')
      return Array.isArray(data)
        ? data.filter((r) => r?.mode === 'daily' || r?.mode === 'arcade').slice(0, 2)
        : []
    } catch {
      return []
    }
  }
  const epoch = generation
  const best = async () => {
    const previous = get().find((r) => r.mode === m.mode)
    if (previous)
      try {
        const { positions } = await verifyLocal(previous, rec.initial)
        if (
          epoch === generation &&
          m.width === rec.initial.width &&
          m.height === rec.initial.height &&
          !previous.changes.some((c) => c[1] === 'resize') &&
          !rec.changes.some((c) => c[1] === 'resize')
        )
          m.trackGhost = positions
        return previous.score
      } catch {}
    return -1
  }
  const score = best()
  return async () => {
    if (!m.recording || rec.changes.some((c) => c[1] === 'resize') || m.pilot.score <= (await score)) return
    try {
      const replay = rec.finish()
      await verifyLocal(replay, rec.initial, false)
      if (epoch !== generation) return
      const records = [replay, ...get().filter((r) => r.mode !== m.mode)]
      while (records.length && JSON.stringify(records).length > 2500000) records.pop()
      if (records.length) save(key, JSON.stringify(records))
    } catch {
      /* Storage and replay verification are optional. */
    }
  }
}
