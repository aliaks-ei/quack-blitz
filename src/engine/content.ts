export const galaxies = [
  ['Violet Reach', '#786aff', 'King Quack'],
  ['Ember Belt', '#ff7859', 'Mecha Duck'],
  ['Mint Lagoon', '#31efb9', 'Duckmother'],
  ['Neon Disco', '#ff5dc8', 'Disco Duck'],
  ['Crystal Rift', '#4edcff', 'Cosmic Egg'],
  ['Solar Crown', '#ffa738', 'Solstice'],
  ['Iron Eclipse', '#759cff', 'The Lodestone'],
  ['Coral Reef', '#ff6379', 'Admiral Inkwell'],
  ['Aurora Drift', '#6cfd86', 'Prismwing'],
  ['Final Frontier', '#d78aff', 'Quacknarok']
] as const
export const ships = [
  {
    name: 'Comet',
    unlock: 0,
    ability: 'Hold one lane for 0.8s to fire a focused double burst. Moving a hull width resets the charge.'
  },
  {
    name: 'Halo',
    unlock: 1,
    ability: 'Return one egg from the front. The crescent recharges after 8s without a hit. Watch your back.'
  },
  {
    name: 'Wisp',
    unlock: 3,
    ability:
      'Glide for 0.4s, then reverse to blink 60 units through eggs. Recharges in 3s. Wider pickup reach.'
  },
  {
    name: 'Volt',
    unlock: 5,
    ability:
      'Skim three eggs to gain 25 extra Blitz. Hits reset the sparks. Immunity and Blitz pause charging.'
  }
]
export const skins = ['#ff415c', '#59f6ff', '#ffd056', '#b991ff']
export const trails = ['#44ebff', '#ff7bee', '#ffc35b', '#8aff9f', '#ffdf54']
export const weapons = ['Pulse', 'Laser', 'Tesla', 'Homing', 'Ricochet'] as const
export type Weapon = (typeof weapons)[number]
export const weaponSymbols: Record<Weapon, string> = {
  Pulse: 'P',
  Laser: 'L',
  Tesla: 'T',
  Homing: 'H',
  Ricochet: 'R'
}
export const weaponGuide: Record<Weapon, string> = {
  Pulse: 'Staggered gold bolts stop at the first target. Power widens the fan, then speeds it up.',
  Laser: 'Fire a wide, piercing beam instantly. Hold on a Guard to open its shield. Power adds damage.',
  Tesla:
    'Hit one duck and arc to nearby neighbors. Power adds links, up to four. Isolated targets take extra damage.',
  Homing: 'Two darts split between targets or converge on a lone enemy. Power improves tracking.',
  Ricochet:
    'Fire straight ahead and bank a second bolt toward a target. Power widens the bolt and strengthens the rebound.'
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
  'Power Up',
  'Shield',
  'Wingmen',
  'Freeze',
  'Bubble',
  'Afterburner',
  'Magnet',
  'Star'
] as const
export type Drop = (typeof utilities)[number] | Weapon
export const durations = { Wingmen: 10, Freeze: 5, Bubble: 3, Afterburner: 4, Magnet: 5 }
export const milestone = 50000
export const colors: Record<Drop, string> = {
  'Power Up': '#76ff8e',
  Shield: '#54beff',
  Magnet: '#ec92ff',
  Freeze: '#83faff',
  Wingmen: '#b7e5ff',
  Bubble: '#5abaff',
  Afterburner: '#68ffd0',
  Star: '#ffe946',
  Pulse: '#ffdf4a',
  Laser: '#ff516c',
  Homing: '#63ff99',
  Tesla: '#ca85ff',
  Ricochet: '#65efff'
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
export type Mode =
  | 'campaign'
  | 'arcade'
  | 'daily'
  | 'practice'
  | 'boss'
  | 'rush'
  | 'feathers'
  | 'upgrades'
  | 'weekly'
  | 'lesson'
export interface Checkpoint extends Loadout {
  wave: number
  score: number
  gun: number
  weapon: Weapon
  reserve?: Exclude<Weapon, 'Pulse'>
  lives: number
  shield: boolean
  magnetUsed: boolean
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
    magnetUsed: false,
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

export function dailyRule(day: number) {
  return (['Normal', 'Double eggs', 'Permanent Ricochet', 'Blitz-only scoring'] as const)[day % 4]
}
