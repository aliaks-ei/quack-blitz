import { Mission } from './mission'
import { idle, type Input } from './entities'
import type { Checkpoint } from './content'

export const rules = 'q4.1'
type Action = 'skip' | 'input' | 'swap' | 'blitz' | 'resize'
type Change = [number, Action, ...number[]]
export interface Start {
  mode: Mission['mode']
  start: Checkpoint
  width: number
  height: number
  seed: number
}
export interface Replay extends Start {
  version: 1
  rules: string
  speed: 100
  modifier: string
  changes: Change[]
  checks: [number, number][]
  ticks: number
  score: number
  result: string
}
function state(m: Mission) {
  const raw = JSON.stringify(
    [
      m.pilot,
      m.p,
      m.seed,
      m.serial,
      m.age,
      m.phase,
      m.squads,
      m.combo,
      m.chain,
      m.blitz,
      m.nextSpawn,
      m.nextEgg,
      m.eggs,
      m.enemies,
      m.beams,
      m.shots,
      m.drops,
      m.pending,
      m.timers,
      m.state
    ],
    (_, v) => (v instanceof Map ? [...v] : typeof v === 'number' ? Math.round(v * 1e7) : v)
  )
  let h = 2166136261
  for (let i = 0; i < raw.length; i++) h = Math.imul(h ^ raw.charCodeAt(i), 16777619)
  return h >>> 0
}
export class Recorder {
  changes: Change[] = []
  checks: [number, number][] = []
  initial: Start
  private last = 0
  private previousX = NaN
  private previousY = NaN
  private targeted = false
  private wave = 0
  constructor(private m: Mission) {
    this.initial = {
      start: { ...m.checkpoint },
      mode: m.mode,
      width: m.width,
      height: m.height,
      seed: m.challengeSeed
    }
    this.wave = m.pilot.wave
    m.recording = this
  }
  action(kind: Action, ...args: number[]) {
    if (this.changes.length >= 120000) {
      this.m.recording = undefined
      return
    }
    this.changes.push([this.m.tickId - this.last, kind, ...args])
    this.last = this.m.tickId
  }
  input(input: Input) {
    const x = input.target?.x ?? input.dx
    const y = input.target?.y ?? input.dy
    if (x === this.previousX && y === this.previousY && this.targeted === !!input.target) return
    this.previousX = x
    this.previousY = y
    this.targeted = !!input.target
    if (input.target) this.action('input', x, y, 1)
    else this.action('input', x, y)
  }
  after() {
    const m = this.m
    if (m.tickId % 300 === 0 || this.wave !== m.pilot.wave || m.state !== 'flying') {
      this.checks.push([m.tickId, state(m)])
      this.wave = m.pilot.wave
    }
  }
  finish(): Replay {
    return {
      ...this.initial,
      version: 1,
      rules,
      speed: 100,
      modifier: this.m.rule,
      changes: this.changes,
      checks: this.checks,
      ticks: this.m.tickId,
      score: this.m.pilot.score,
      result: this.m.state
    }
  }
}
function requireValid(value: unknown, reason = 'invalid replay'): asserts value {
  if (!value) throw Error(reason)
}
function* simulate(r: Replay, expected: Start, track: boolean) {
  const weekly = expected.mode === 'weekly'
  requireValid(['weekly', 'daily', 'arcade'].includes(expected.mode))
  requireValid(
    r &&
      r.version === 1 &&
      r.rules === rules &&
      r.speed === 100 &&
      r.mode === expected.mode &&
      r.width === expected.width &&
      r.height === expected.height &&
      r.seed === expected.seed &&
      JSON.stringify(r.start) === JSON.stringify(expected.start),
    'incompatible rules'
  )
  requireValid(
    Number.isInteger(r.ticks) &&
      r.ticks > 0 &&
      r.ticks <= (weekly ? 54000 : 360000) &&
      Array.isArray(r.changes) &&
      r.changes.length <= (weekly ? 56000 : 120000) &&
      Array.isArray(r.checks) &&
      r.checks.length <= r.ticks / 300 + 122 &&
      ['won', 'dead'].includes(r.result)
  )
  let at = 0,
    commands = 0
  for (const entry of r.changes) {
    requireValid(Array.isArray(entry) && entry.length >= 2 && entry.length <= 5)
    const [delta, kind, ...args] = entry
    if (delta) commands = 0
    at += delta
    requireValid(
      Number.isInteger(delta) && delta >= 0 && at < r.ticks && ++commands <= 12 && args.every(Number.isFinite)
    )
    if (kind === 'resize')
      requireValid(
        !weekly && args.length === 2 && args.every((n) => Number.isInteger(n) && n >= 240 && n <= 4096)
      )
    else if (kind === 'input')
      requireValid(
        args.length === 2
          ? args.every((n) => [-1, 0, 1].includes(n))
          : args.length === 3 && args[2] === 1 && args.every((n) => Math.abs(n) <= 16384)
      )
    else
      requireValid(
        (kind === 'swap' || kind === 'blitz' || (kind === 'skip' && r.mode === 'arcade')) && !args.length
      )
  }
  const m = new Mission(expected.start, r.width, r.height, r.mode, false, r.seed)
  requireValid(m.rule === r.modifier)
  const positions = new Float32Array(track ? (r.ticks + 1) * 3 : 0)
  let index = 0,
    next = r.changes[0]?.[0],
    input = idle(),
    check = 0
  for (let t = 0; t < r.ticks; t++) {
    requireValid(m.state === 'flying', 'early terminal')
    while (index < r.changes.length && next === t) {
      const [, kind, x, y, target] = r.changes[index++]
      if (kind === 'skip') {
        requireValid(m.finale)
        m.victoryTime = 1 / 60
      } else if (kind === 'resize') m.resize(x, y)
      else if (kind === 'blitz') m.activate()
      else if (kind === 'swap') m.swapWeapon()
      else input = target ? { dx: 0, dy: 0, target: { x, y } } : { dx: x, dy: y, target: null }
      next += r.changes[index]?.[0] ?? 0
    }
    if (t % 120 === 119) yield
    const wave = m.pilot.wave
    m.tick(input)
    if (track) {
      const i = m.tickId * 3
      positions[i] = m.p.x
      positions[i + 1] = m.p.y
      positions[i + 2] = m.p.tilt
    }
    if (m.tickId % 300 === 0 || wave !== m.pilot.wave || m.state !== 'flying') {
      const point = r.checks[check++]
      requireValid(point?.[0] === m.tickId && point[1] === state(m), 'divergent tick ' + m.tickId)
    }
  }
  requireValid(
    check === r.checks.length && m.state === r.result && m.pilot.score === r.score,
    'result mismatch'
  )
  return { m, positions }
}

export function verify(r: Replay, expected: Start, track = true) {
  const runner = simulate(r, expected, track)
  let step = runner.next()
  while (!step.done) step = runner.next()
  return step.value
}

// Let the renderer run during long Arcade verifications.
export async function verifyLocal(r: Replay, expected: Start, track = true) {
  const runner = simulate(r, expected, track)
  let slice = performance.now()
  let step = runner.next()
  while (!step.done) {
    if (performance.now() - slice > 5) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      slice = performance.now()
    }
    step = runner.next()
  }
  return step.value
}
