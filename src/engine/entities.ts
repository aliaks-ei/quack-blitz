import type { Kind, Drop, Weapon, Level } from './content'
export interface Point {
  x: number
  y: number
}
export interface Entity {
  id?: number
  wave?: number
  source?: string
  prev?: Point
  end?: 'destroyed' | 'collected' | 'escaped' | 'expired' | 'transformed' | 'absorbed'
}
export interface Enemy extends Point, Entity {
  exposed?: number
  hot?: boolean
  role?: string
  split?: boolean

  group: number
  side: number
  slot?: number
  snap?: number
  cargo?: Weapon
  marked?: boolean
  hatch?: number
  links?: number[]
  level: Level
  id: number
  kind: Kind
  hp: number
  max: number
  age: number
  orbit: number
  rejoining: boolean
  hit: number
  w: number
  h: number
  cool: number
  lane: number
  row: number
  pattern: number
  target: number
  dive: number
  spawnX: number
  spawnY: number
}
export interface Shot extends Point, Entity {
  seek?: number
  offset?: number
  charging?: boolean
  tier?: number
  delay?: number
  bounced?: boolean
  lock?: number
  radius?: number
  beam?: number
  nextHit?: Map<number, number>
  contact?: Map<number, number>

  vx: number
  vy: number
  weapon: Weapon
  damage: number
  hit: number[]
  life: number
}
export interface Hazard extends Point, Entity {
  kind?: 'egg' | 'bolt' | 'shard' | 'mine'

  vx: number
  vy: number
  angle: number
  near: boolean
  closest?: Point & { d: number }
  pass?: 'candidate' | 'void'
  bounce?: boolean
  odd: boolean
}
export interface Beam extends Entity {
  owner?: number
  radius?: number
  duration?: number
  y?: number
  vx?: number

  x: number
  angle: number
  age: number
  spin: number
}
export interface Loot extends Point, Entity {
  age?: number
  driftX?: number
  driftY?: number

  recovery?: boolean
  route?: number
  type: Drop
  vy: number
}
export interface Spark extends Point {
  vx: number
  vy: number
  life: number
  color: string
}
export interface Popup extends Point {
  slot?: number
  label: string
  color: string
  life: number
}
export interface Arc {
  a: Point
  b: Point
  life: number
}
export interface Input {
  dx: number
  dy: number
  target: Point | null
}
export const idle = (): Input => ({ dx: 0, dy: 0, target: null })
export function compact<T>(items: T[], keep: (item: T) => boolean) {
  let j = 0
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const retained = keep(item)
    if (retained) items[j++] = item
  }
  items.length = j
}
export const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

// Travel at most one step, stopping exactly at the destination.
export function approach(p: Point, x: number, y: number, step: number) {
  const dx = x - p.x,
    dy = y - p.y
  const length = Math.hypot(dx, dy)
  if (length <= step) {
    p.x = x
    p.y = y
    return true
  }
  p.x += (dx * step) / length
  p.y += (dy * step) / length
  return false
}

export function targetable(e: Enemy, height: number) {
  return (
    e.role !== 'echo' &&
    e.age >= 0 &&
    e.hp > 0 &&
    e.y >= 27 &&
    e.y < height &&
    !(e.kind === 'Rock' && e.level.stage === 'Asteroids')
  )
}

export type Cause = 'egg' | 'rock' | 'bolt' | 'mine' | 'beam' | 'body' | 'shard'
export interface Impact extends Point {
  tick: number
  source: number
  target: number
  kind: Cause | Weapon | 'wall'
  dx: number
  dy: number
  outcome: 'blocked' | 'damaged' | 'destroyed' | 'absorbed' | 'reflected'
  damage: number
  life: number
}
// First intersection of a moving point with an expanded moving ellipse.
export function sweep(from: Point, to: Point, center: Point, rx: number, ry = rx, start = center) {
  const x = (from.x - start.x) / rx,
    y = (from.y - start.y) / ry
  const vx = (to.x - center.x) / rx - x,
    vy = (to.y - center.y) / ry - y
  const a = vx * vx + vy * vy,
    b = x * vx + y * vy,
    c = x * x + y * y - 1
  if (c <= 0) return 0
  if (b >= 0 || a === 0 || b * b < a * c) return Infinity
  const t = (-b - Math.sqrt(b * b - a * c)) / a
  return t <= 1 ? t : Infinity
}
export const lerp = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t
})
