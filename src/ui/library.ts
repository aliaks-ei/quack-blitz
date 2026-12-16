import { ships, utilities, weapons, weaponGuide, durations } from '../engine/content'
const loot = {
  'Power Up':
    'Clear all green rings to earn one tier. Keep it when swapping guns. At level 6 it pays 1,000 points.',
  Shield: 'Block one hit without losing a heart or power. A second shield pays 500 points.',
  Wingmen: `Two helpers fire Pulse for ${durations.Wingmen}s, even when your gun changes.`,
  Freeze: `Slow threats for ${durations.Freeze}s. Your ship and pickups keep moving at full speed.`,
  Bubble: `Pop incoming eggs at the rim for ${durations.Bubble}s. Dodge beams, rocks and enemy fire.`,
  Afterburner: `Fly twice as fast for ${durations.Afterburner}s. Your fire rate stays the same.`,
  Magnet: `Pull utilities and Power Ups for ${durations.Magnet}s. Guns and route stars stay on course. At most one per galaxy.`,
  Star: 'Catch a star for 350 points and 3 Blitz. Complete a path of four for 750 more points.'
}
const entry = (name: string, text: string) => ({ name, text, id: name.toLowerCase().replaceAll(' ', '-') })
export const libraries = {
  Guns: weapons.map((w) => entry(w, weaponGuide[w])),
  Ships: ships.map((s) =>
    entry(s.name, s.ability + ' ' + (s.unlock ? 'Unlock in galaxy ' + (s.unlock + 1) + '.' : 'Starter ship.'))
  ),
  Loot: [
    ...utilities.map((k) => entry(k, loot[k])),
    entry(
      'Heart',
      'Score reward only. Every 50,000 points earns a heart up to five. Full slots cannot bank a heart.'
    )
  ]
}
export type Library = keyof typeof libraries
export function asset(id: string, extension: 'webm' | 'jpg') {
  const file = id + '.' + extension
  return document.getElementById('clip-' + file)?.textContent || '/previews/' + file
}
