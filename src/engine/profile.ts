import { type Checkpoint, fresh, galaxies, guns, lastWave, ships, skins, trails, weapons } from './content'

// Keep the original storage namespace so existing saves and open tabs stay in sync.
export function load(key: string) {
  try {
    return localStorage.getItem('quackblitz.' + key)
  } catch {
    return null
  }
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem('quackblitz.' + key, value)
    return true
  } catch {
    return false
  }
}
export function createProfile() {
  return {
    version: 3,
    medals: 0,
    ship: 0,
    skin: 0,
    trail: 0,
    best: 0,
    unlocked: 0,
    kills: 0,
    near: 0,
    perfect: 0,
    seconds: 0,
    highest: 0,
    bosses: 0,
    maxGun: false,
    dailyDate: 0,
    dailyScore: 0,
    dailyWon: false,
    checkpoint: null as Checkpoint | null
  }
}
export type Profile = ReturnType<typeof createProfile>
export interface Settings {
  modern: boolean
  audio: boolean
  soundtrack: boolean
  reduced: boolean
}
export interface SaveData {
  profile: Profile
  settings: Settings
}

function exactKeys<K extends string>(value: unknown, keys: K[]): value is Record<K, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  )
}
function count(n: unknown, max = Number.MAX_SAFE_INTEGER): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max
}
function decimal(n: unknown, max = Number.MAX_SAFE_INTEGER) {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max
}
function loadout(p: Record<'ship' | 'skin' | 'trail', unknown>) {
  return (
    count(p.ship, ships.length - 1) && count(p.skin, skins.length - 1) && count(p.trail, trails.length - 1)
  )
}
const profileKeys = Object.keys(createProfile()) as (keyof Profile)[]
const checkpointKeys = Object.keys(fresh(createProfile())) as (keyof Checkpoint)[]
function validCheckpoint(c: unknown): c is Checkpoint {
  return (
    (exactKeys(c, checkpointKeys) ||
      (exactKeys(c, [...checkpointKeys, 'reserve']) && c.weapon === 'Pulse' &&
        weapons.some((w) => w !== 'Pulse' && w === c.reserve))) &&
    count(c.recovery, 2) &&
    count(c.couriers, 3) &&
    loadout(c) &&
    count(c.wave, lastWave) &&
    c.wave >= 1 &&
    count(c.gun) &&
    guns.includes(c.gun) &&
    weapons.some((weapon) => weapon === c.weapon) &&
    c.day === 0 &&
    count(c.lives, 5) &&
    c.lives >= 1 &&
    typeof c.shield === 'boolean' &&
    typeof c.magnetUsed === 'boolean' &&
    decimal(c.charge, 100) &&
    count(c.score) &&
    count(c.perfect, lastWave) &&
    count(c.kills) &&
    count(c.near) &&
    decimal(c.time)
  )
}
function validProfile(p: unknown): p is Profile {
  return (
    exactKeys(p, profileKeys) &&
    p.version === 3 &&
    count(p.medals, 7) &&
    loadout(p) &&
    count(p.unlocked, galaxies.length - 1) &&
    count(p.ship) &&
    ships[p.ship].unlock <= p.unlocked &&
    count(p.best) &&
    count(p.highest, lastWave) &&
    count(p.bosses) &&
    count(p.kills) &&
    count(p.near) &&
    count(p.perfect) &&
    decimal(p.seconds) &&
    typeof p.maxGun === 'boolean' &&
    count(p.dailyDate, 99991231) &&
    count(p.dailyScore) &&
    typeof p.dailyWon === 'boolean' &&
    (p.checkpoint === null || validCheckpoint(p.checkpoint))
  )
}
function validSettings(s: unknown): s is Settings {
  return (
    exactKeys(s, ['modern', 'audio', 'soundtrack', 'reduced']) &&
    Object.values(s).every((value) => typeof value === 'boolean')
  )
}

// Keep the career fields at the top level. A single write commits an entire restore.
// Enrich only absent fields in pre-mastery saves. Still validate every supplied value.
function upgrade(p: unknown) {
  if (!p || typeof p !== 'object' || !('version' in p) || p.version !== 2) return
  if (!Object.hasOwn(p, 'medals')) Object.assign(p, { medals: 0 })
  const c = 'checkpoint' in p ? p.checkpoint : null
  if (c && typeof c === 'object') {
    if (!Object.hasOwn(c, 'recovery')) Object.assign(c, { recovery: 0 })
    if (!Object.hasOwn(c, 'couriers')) Object.assign(c, { couriers: 0 })
    const legacy = [...checkpointKeys.filter((k) => k !== 'magnetUsed'), 'food']
    if (
      !exactKeys(c, legacy) ||
      !count(c.food, 4) ||
      !['Shotgun', 'Plasma', 'Pulse', 'Laser', 'Homing', 'Tesla'].some((w) => w === c.weapon)
    )
      return
    const { food, weapon, ...rest } = c
    const next = {
      ...rest,
      magnetUsed: false,
      weapon: weapon === 'Shotgun' ? 'Pulse' : weapon === 'Plasma' ? 'Tesla' : weapon
    }
    if (!validCheckpoint(next)) return
    Object.assign(p, { checkpoint: next })
  }
  Object.assign(p, { version: 3 })
}
export function readCareer(raw: string | null): SaveData {
  const profile = createProfile()
  const best = Number(load('best'))
  if (count(best)) profile.best = best
  try {
    const { settings, ...p } = JSON.parse(raw || '{}')
    upgrade(p)
    if (!validCheckpoint(p.checkpoint)) p.checkpoint = null
    if (validProfile(p)) {
      if (validSettings(settings)) return { profile: p, settings }
      Object.assign(profile, p, { best: Math.max(profile.best, p.best) })
    }
  } catch {
    // A damaged local record can still have readable legacy preferences.
  }
  const motion = load('reduced')
  return {
    profile,
    settings: {
      modern: load('graphics') !== 'pixel',
      audio: load('muted') !== 'true',
      soundtrack: load('music') !== 'off',
      reduced:
        motion === null
          ? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          : motion === 'true'
    }
  }
}

export const maxBackupBytes = 64 * 1024
export function encodeBackup({ profile, settings }: SaveData) {
  return JSON.stringify({ format: 'quackvasion', version: 1, profile, settings }, null, 2)
}
export function decodeBackup(text: string): SaveData {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Choose a JSON file exported from Quackvasion.')
  }
  if (
    !exactKeys(data, ['format', 'version', 'profile', 'settings']) ||
    (data.format !== 'quackvasion' && data.format !== 'quack-blitz')
  )
    throw new Error('Choose a Quackvasion save file.')
  if (data.version !== 1) throw new Error('This game cannot read that save version.')
  upgrade(data.profile)
  if (!validProfile(data.profile) || !validSettings(data.settings))
    throw new Error('This save is damaged or incomplete. Try a different file.')
  return { profile: data.profile, settings: data.settings }
}
export function awards(p: Profile) {
  return [
    ['First flight', p.kills > 0, 'Down a duck'],
    ['No scratches', p.perfect >= 1, 'Finish a combat wave without a hit'],
    ['Close call', p.near >= 10, 'Dodge 10 eggs by a whisker'],
    ['Full power', p.maxGun, 'Reach gun level 6'],
    ['Crown collector', p.bosses >= 5, 'Beat 5 bosses'],
    ['Daily ace', p.dailyWon, 'Win a daily run'],
    ['Courier ace', !!(p.medals & 1), 'Intercept three couriers in one galaxy'],
    ['On beat', !!(p.medals & 2), 'Beat Disco Duck without a hit'],
    ['Steady hand', !!(p.medals & 4), 'Clear a final boss phase without hits or Blitz'],
    ['Star pilot', p.highest === lastWave, 'Clear all 120 waves']
  ] as const
}
