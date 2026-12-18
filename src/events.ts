import type { Mission } from './engine/mission'
export type Signal =
  | 'first_power'
  | 'first_skim'
  | 'blitz_ready'
  | 'blitz_used'
  | 'courier_seen'
  | 'special_taken'
  | 'weapon_swap'
  | 'wave_enter'
type Fields = Record<string, string | boolean | number>
type Sink = (name: string, fields: Fields) => void

export function collector(send: Sink) {
  return (m: Mission, mode: string, first = false, assisted = false) => {
    const seen = new Set<string>()
    const emit = (name: Signal | 'lesson_end' | 'run_start' | 'run_end' | 'retry', fields: Fields = {}) => {
      if (seen.has('run_end') || seen.has(name)) return
      if (name !== 'wave_enter') seen.add(name)
      try {
        send(name, {
          rules: 'q4.1',
          mode,
          first,
          assisted: assisted || m.assisted,
          viewport: m.width < m.height ? 'portrait' : 'landscape',
          steering: m.device,
          wave: m.pilot.wave,
          seconds: Math.floor(m.pilot.time),
          ...fields
        })
      } catch {
        /* Optional, never block a run. */
      }
    }
    m.signal = (name, fields) => emit(name, name === 'wave_enter' ? { lives: m.pilot.lives } : fields)
    return {
      emit,
      end: (outcome: string) =>
        emit('run_end', {
          outcome,
          cause: m.lastHit?.kind ?? 'none',
          used: seen.has('blitz_used'),
          special: seen.has('special_taken')
        })
    }
  }
}
type Tracker = Window & { umami?: { track: Sink } }
const queue: [string, Fields][] = []
let waiting = false
export const observe = collector((name, fields) => {
  if (!import.meta.env.PROD || location.hostname !== 'quackvasion.win' || !navigator.onLine) return
  const flush = () => {
    const api = (window as Tracker).umami
    if (!api) return false
    for (const args of queue.splice(0))
      try {
        api.track(...args)
      } catch {}
    return true
  }
  if (queue.length < 32) queue.push([name, fields])
  if (!flush() && !waiting) {
    waiting = true
    setTimeout(() => {
      waiting = false
      if (navigator.onLine) flush()
      queue.length = 0
    }, 5000)
  }
})
