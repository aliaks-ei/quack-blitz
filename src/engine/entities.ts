import type { Kind, Drop, Weapon, Level } from './content'
export interface Point {
  x: number
  y: number
}
export interface Enemy extends Point {
  group: number
  side: number
  exit: number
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
export interface Shot extends Point {
  vx: number
  vy: number
  weapon: Weapon
  damage: number
  hit: number[]
  life: number
}
export interface Hazard extends Point {
  vx: number
  vy: number
  angle: number
  near: boolean
  bounce?: boolean
  odd: boolean
}
export interface Beam {
  x: number
  angle: number
  age: number
  spin: number
}
export interface Loot extends Point {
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
  return e.hp > 0 && e.y >= 27 && e.y < height && !(e.kind === 'Rock' && e.level.stage === 'Asteroids')
}
