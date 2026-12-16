export const galaxies = [
  ['Violet Reach', '#786aff', 'King Quack'],
  ['Ember Belt', '#ff7859', 'Mecha Duck'],
  ['Mint Lagoon', '#31efb9', 'Duckmother'],
  ['Neon Disco', '#ff5dc8', 'Disco Duck'],
  ['Crystal Rift', '#4edcff', 'Cosmic Egg'],
  ['Solar Crown', '#ffa738', 'King Quack'],
  ['Iron Eclipse', '#759cff', 'Mecha Duck'],
  ['Coral Reef', '#ff6379', 'Duckmother'],
  ['Aurora Drift', '#6cfd86', 'Disco Duck'],
  ['Final Frontier', '#d78aff', 'Cosmic Egg']
] as const
export const ships = [
  { name: 'Comet', unlock: 0, ability: 'Shorter firing cooldown' },
  { name: 'Halo', unlock: 1, ability: 'Shield every other wave' },
  { name: 'Wisp', unlock: 3, ability: 'Faster flight and wider pickup range' },
  { name: 'Volt', unlock: 5, ability: '50% more Blitz from kills' }
]
export const skins = ['#ff415c', '#59f6ff', '#ffd056', '#b991ff']
export const trails = ['#44ebff', '#ff7bee', '#ffc35b', '#8aff9f']
export const weapons = ['Pulse', 'Laser', 'Plasma', 'Homing', 'Tesla', 'Shotgun'] as const
export type Weapon = (typeof weapons)[number]
export const weaponSymbols: Partial<Record<Weapon, string>> = {
  Laser: 'L',
  Plasma: 'P',
  Homing: 'H',
  Tesla: 'T',
  Shotgun: 'B'
}
export const weaponGuide: Record<Weapon, string> = {
  Pulse: 'Fast, straight shots',
  Laser: 'Beams pierce the flock',
  Plasma: 'Rounds burst on impact',
  Homing: 'Missiles follow targets',
  Tesla: 'Lightning arcs to nearby ducks',
  Shotgun: 'Heavy, slow-firing bursts'
}
export const enemies = [
  'Duck',
  'Armor',
  'Diver',
  'Ninja',
  'Medic',
  'Mother',
  'Gold',
  'Chick',
  'Boss',
  'Guard',
  'Sniper',
  'Miner',
  'Mine',
  'Conductor',
  'Banker',
  'Decoy',
  'Relay',
  'Courier',
  'Part',
  'Rock'
] as const
export type Kind = (typeof enemies)[number]
export const utilities = [
  'Triple',
  'Shield',
  'Magnet',
  'Freeze',
  'Wingmen',
  'Vortex',
  'Lucky',
  'Drumstick',
  'Star'
] as const
export type Drop = (typeof utilities)[number] | Weapon
export const magnetDuration = 12

export const colors: Record<Drop, string> = {
  Triple: '#76ff8e',
  Shield: '#54beff',
  Magnet: '#ec92ff',
  Freeze: '#83faff',
  Wingmen: '#b7e5ff',
  Vortex: '#df93ff',
  Lucky: '#ffce39',
  Drumstick: '#ff945f',
  Star: '#ffe946',
  Pulse: '#67ebff',
  Laser: '#ff516c',
  Plasma: '#4e9aff',
  Homing: '#63ff99',
  Tesla: '#ca85ff',
  Shotgun: '#ffe060'
}
export const specials = ['Asteroids', 'Treasure', 'Tornado', 'Meteors', 'Golden rush'] as const
export type Stage = (typeof specials)[number] | 'Flock' | 'Boss'
export const tips: Record<Stage, string> = {
  Asteroids: 'Dodge the indestructible rocks',
  Treasure: 'Trace three star paths for a cache',
  Tornado: 'Break the spiral',
  Meteors: 'Blast the falling rocks',
  'Golden rush': 'Clear each golden formation',
  Flock: '',
  Boss: ''
}
export const perGalaxy = 12,
  lastWave = galaxies.length * perGalaxy
export function levelInfo(wave: number, day = 0) {
  const galaxy = day ? day % galaxies.length : Math.floor((wave - 1) / perGalaxy)
  const local = ((wave - 1) % perGalaxy) + 1
  const boss = day ? local === 6 : local === perGalaxy
  const stage: Stage = boss
    ? 'Boss'
    : local % 3 === 0
      ? specials[(galaxy * 3 + local / 3 - 1) % specials.length]
      : 'Flock'
  const [name, color, foe] = galaxies[galaxy]
  return {
    galaxy,
    local,
    name,
    color,
    foe,
    stage,
    number: wave,
    duration: boss ? 0 : stage === 'Flock' ? 29 : 25,
    difficulty: day ? 0.42 : Math.min(1, (wave - 1) / 115)
  }
}
export type Level = ReturnType<typeof levelInfo>
export interface Loadout {
  ship: number
  skin: number
  trail: number
}
export interface Checkpoint extends Loadout {
  wave: number
  score: number
  gun: number
  weapon: Weapon
  lives: number
  shield: boolean
  food: number
  charge: number
  perfect: number
  kills: number
  time: number
  near: number
  recovery: number
  couriers: number
  day: number
}
export function fresh(loadout: Loadout, wave = 1, day = 0): Checkpoint {
  return {
    ship: loadout.ship,
    skin: loadout.skin,
    trail: loadout.trail,
    wave,
    day,
    recovery: 0,
    couriers: 0,
    score: 0,
    gun: 1,
    weapon: 'Pulse',
    lives: 3,
    shield: false,
    food: 0,
    charge: 0,
    perfect: 0,
    kills: 0,
    time: 0,
    near: 0
  }
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const guns = [1, 3, 6, 9, 12, 15]
export const clockText = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export function utcDay() {
  return Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
}
