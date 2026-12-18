import { type Checkpoint, fresh, galaxies, guns, lastWave, ships, skins, trails, weapons } from './content'

// Keep the original storage namespace so existing saves and open tabs stay in sync.
export function load(key: string, unavailable?: () => void) {
  try {
    return localStorage.getItem('quackblitz.' + key)
  } catch {
    unavailable?.()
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
function additions() {
  return {
    anchor: null as Checkpoint | null,
    legacyAnchor: false,
    legacyBest: 0,
    arcadeBest: 0,
    arcadeWave: 0,
    arcadeMedals: 0,
    encountered: 0,
    assisted: false,
    assistedBest: 0,
    spent: false,
    anchorSpent: false
  }
}
export function createProfile() {
  return {
    version: 4,
    ...additions(),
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
  speed: number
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
      (exactKeys(c, [...checkpointKeys, 'reserve']) &&
        c.weapon === 'Pulse' &&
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
    p.version === 4 &&
    count(p.legacyBest) &&
    count(p.arcadeBest) &&
    count(p.arcadeWave, 120) &&
    count(p.arcadeMedals, 7) &&
    count(p.encountered, 1023) &&
    count(p.assistedBest) &&
    typeof p.assisted === 'boolean' &&
    typeof p.spent === 'boolean' &&
    typeof p.anchorSpent === 'boolean' &&
    typeof p.legacyAnchor === 'boolean' &&
    (p.checkpoint === null
      ? p.anchor === null && !p.legacyAnchor
      : validCheckpoint(p.checkpoint) &&
        validCheckpoint(p.anchor) &&
        p.anchor.wave <= p.checkpoint.wave &&
        Math.floor((p.anchor.wave - 1) / 12) === Math.floor((p.checkpoint.wave - 1) / 12) &&
        p.legacyAnchor === (p.anchor.wave % 12 !== 1)) &&
    count(p.medals, 7) &&
    loadout(p) &&
    count(p.unlocked, galaxies.length - 1) &&
    count(p.ship) &&
    ships[p.ship].unlock <= p.unlocked &&
    count(p.best) &&
    count(p.highest, lastWave) &&
    (p.trail !== 4 || p.highest >= 12) &&
    [p.checkpoint, p.anchor].every(
      (c) =>
        !c ||
        (validCheckpoint(c) &&
          ships[c.ship].unlock <= Number(p.unlocked) &&
          (c.trail !== 4 || Number(p.highest) >= 12))
    ) &&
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
    exactKeys(s, ['modern', 'audio', 'soundtrack', 'reduced', 'speed']) &&
    [70, 85, 100].includes(Number(s.speed)) &&
    typeof s.speed === 'number' &&
    [s.audio, s.modern, s.soundtrack, s.reduced].every((v) => typeof v === 'boolean')
  )
}

// Keep the career fields at the top level. A single write commits an entire restore.
// Enrich only absent fields in pre-mastery saves. Still validate every supplied value.
function upgradeV2(p: unknown) {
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
function upgrade(p: unknown) {
  upgradeV2(p)
  if (!p || typeof p !== 'object' || !('version' in p) || p.version !== 3) return
  const keys = profileKeys.filter((k) => !(k in additions()))
  if (
    !exactKeys(p, keys) ||
    !count(p.best) ||
    !count(p.highest, 120) ||
    (p.checkpoint !== null && !validCheckpoint(p.checkpoint))
  )
    return
  if (p.trail === 4 || (p.checkpoint && p.checkpoint.trail === 4)) return
  const anchor = p.checkpoint && { ...p.checkpoint }
  const next = {
    ...p,
    ...additions(),
    version: 4,
    anchor,
    legacyAnchor: !!anchor && anchor.wave % 12 !== 1,
    legacyBest: p.best,
    best: 0,
    encountered: (1 << Math.floor(p.highest / 12)) - 1
  }
  if (validProfile(next)) Object.assign(p, next)
}
function migrateSettings(settings: unknown) {
  if (exactKeys(settings, ['modern', 'audio', 'soundtrack', 'reduced']))
    Object.assign(settings, { speed: 100 })
}
export function validCareer(raw: string) {
  try {
    const { settings, ...p } = JSON.parse(raw)
    if (p.version < 4) migrateSettings(settings)
    upgrade(p)
    return validProfile(p) && validSettings(settings)
  } catch {
    return false
  }
}
export function readCareer(raw: string | null): SaveData {
  const profile = createProfile()
  const best = Number(load('best'))
  if (count(best)) profile.best = best
  try {
    const { settings, ...p } = JSON.parse(raw || '{}')
    if (p.version < 4) migrateSettings(settings)
    upgrade(p)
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
      speed: 100,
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
  return JSON.stringify({ format: 'quackvasion', version: 2, profile, settings }, null, 2)
}
export function decodeBackup(text: string): SaveData {
  if (new TextEncoder().encode(text).length > maxBackupBytes) throw Error('Save exceeds 64 KiB.')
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
  if (data.version !== 1 && data.version !== 2) throw new Error('This game cannot read that save version.')
  if (data.version === 1) {
    if (
      !data.profile ||
      typeof data.profile !== 'object' ||
      !('version' in data.profile) ||
      ![2, 3].includes(Number(data.profile.version))
    )
      throw Error('This save is damaged or incomplete.')
    upgrade(data.profile)
    migrateSettings(data.settings)
  }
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
    ['Crown trail', p.highest >= 12, 'Clear galaxy 1 in Campaign'],
    ['Arcade ace', !!(p.arcadeMedals & 1), 'Clear galaxy 1 in Arcade'],
    ['Arcade veteran', !!(p.arcadeMedals & 2), 'Reach galaxy 5 in Arcade'],
    ['Arcade legend', !!(p.arcadeMedals & 4), 'Clear Arcade'],
    ['Star pilot', p.highest === lastWave, 'Clear all 120 waves']
  ] as const
}

export function saveCampaign(profile: Profile, m: import('./mission').Mission, won: boolean) {
  if (m.mode !== 'campaign') return
  const a = m.pilot
  profile.assisted = m.assisted
  if (m.assisted) profile.assistedBest = Math.max(profile.assistedBest, a.score)
  else profile.best = Math.max(profile.best, a.score)
  profile.highest = Math.max(profile.highest, a.wave - (won ? 0 : 1))
  profile.unlocked = Math.max(profile.unlocked, m.level.galaxy)
  if (won) {
    profile.checkpoint = profile.anchor = null
    profile.legacyAnchor = false
  } else {
    if (!profile.anchor || Math.floor((profile.anchor.wave - 1) / 12) !== m.level.galaxy) {
      profile.anchor = { ...m.checkpoint }
      profile.anchorSpent = m.entrySpent
      profile.legacyAnchor = m.checkpoint.wave % 12 !== 1
    }
    const lost = !!m.defeatTime || !a.lives
    profile.checkpoint = lost
      ? { ...profile.anchor, lives: Math.max(3, profile.anchor.lives) }
      : { ...m.checkpoint }
    profile.spent = lost ? profile.anchorSpent : m.entrySpent
  }
}
