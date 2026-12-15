import type { Kind, Drop, Weapon } from './content'
export interface Point {
  x: number
  y: number
}
export interface Enemy extends Point {
  id: number
  kind: Kind
  hp: number
  max: number
  age: number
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
  odd: boolean
}
export interface Beam {
  x: number
  angle: number
  age: number
  spin: number
}
export interface Loot extends Point {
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
    if (keep(item)) items[j++] = item
  }
  items.length = j
}
export const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
