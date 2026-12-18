import { fleet } from './masters'
import { beamX } from '../engine/combat'
import { guarded } from '../engine/finales'
import { shielded } from '../engine/director'
import { colors, trails, weaponSymbols } from '../engine/content'
import { createArt } from './art'

const symbols = {
  'Power Up': '↑',
  Shield: 'S',
  Magnet: 'M',
  Freeze: 'F',
  Wingmen: 'W',
  Bubble: 'B',
  Afterburner: '»',
  Star: '$'
}
const ink = '#090d30',
  white = '#ffffff',
  gold = '#ffd541'
const { min, max, sin, cos, PI } = Math

export function createRenderer(canvas, invalidate = () => {}) {
  const g = createArt(canvas)
  const { ctx, stamp, glow, place, box, disc, label, line, vector } = g
  const art = fleet(ctx, invalidate)
  // Keep the last simulation step separate from collision and save state.
  let previous = new WeakMap()
  function remember(item) {
    let frame = previous.get(item)
    if (!frame) {
      frame = { view: {} }
      previous.set(item, frame)
    }
    frame.x = item.x
    frame.y = item.y
  }
  function capture(m) {
    remember(m.p)
    m.enemies.forEach(remember)
    m.shots.forEach(remember)
    m.drops.forEach(remember)
    m.eggs.forEach(remember)
  }
  function sample(item, fraction) {
    const frame = previous.get(item)
    if (!frame || item.bounced || fraction >= 1) return item
    const view = Object.assign(frame.view, item)
    view.x = frame.x + (item.x - frame.x) * fraction
    view.y = frame.y + (item.y - frame.y) * fraction
    return view
  }
  function orb(x, y, r, fill, edge, width = 0.6) {
    if (g.modern) disc(x, y, r, r, fill, edge, width)
    else {
      for (let j = -Math.floor(r); j <= r; j++) {
        const w = Math.round(Math.sqrt(r * r - j * j))
        if (fill) box(x - w, y + j, 2 * w + 1, 1, fill)
        if (edge) {
          box(x - w, y + j, 1, 1, edge)
          box(x + w, y + j, 1, 1, edge)
        }
      }
    }
  }
  function stroke(x, y, u, v, c, r = 1) {
    if (!g.modern) {
      line(x, y, u, v, c, Math.ceil(r))
      return
    }
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.lineWidth = r
    ctx.strokeStyle = c
    ctx.stroke()
  }
  function backdrop(m, t, reduced) {
    const blend = m.previous && m.previous.galaxy !== m.level.galaxy ? min(1, m.age / 2) : 1
    const disco = !reduced && m.boss && m.level.foe === 'Disco Duck'
    const baked = g.modern && blend === 1 && !disco
    g.background(reduced ? 0 : t, false, baked ? m.level : undefined, lighting)
    if (blend < 1) sky(m, m.previous, 1 - blend)
    sky(m, m.level, blend, baked, disco ? 0.19 + 0.08 * sin(t * 12.67) : 0.14)
    if (m.beforeBoss || m.boss) art.prepareBoss(m.level.galaxy, bossWidth(m.level.galaxy, m.span))
    if (m.previous?.stage === 'Boss' && !m.boss && m.age < 1.5 && !reduced) {
      const f = m.age / 1.5
      ctx.save()
      ctx.globalAlpha = 1 - f
      disc(m.width / 2, m.height * 0.3, f * m.width, f * m.width, null, m.previous.color, 2)
      ctx.restore()
    }
  }
  function lightPosition(galaxy, w, h) {
    return { x: galaxy % 2 ? w * 0.84 : w * 0.16, y: h * (0.24 + 0.12 * (galaxy % 4)) }
  }
  function lighting({ color, galaxy }, w, h, alpha = 1, strength = 0.14) {
    const { x, y } = lightPosition(galaxy, w, h)
    glow(x, y, 180, color, alpha * strength)
    glow(w - x, h - y, 130, color, 0.08 * alpha)
  }
  function sky(m, level, alpha, baked = false, strength = 0.14) {
    const { color, galaxy } = level
    const { width: w, height: h } = m
    if (!baked) lighting(level, w, h, alpha, strength)
    if (!galaxy) return
    const { x, y } = lightPosition(galaxy, w, h)
    ctx.save()
    ctx.globalAlpha = 0.13 * alpha
    place(x, y, 1, galaxy * 0.56, () => {
      const r = 20 + (galaxy % 3) * 7
      orb(0, 0, r, color)
      orb(-r * 0.21, -r * 0.15, r * 0.88, ink)
      if (galaxy % 3 === 0) disc(0, 0, r * 1.72, r * 0.29, null, color, 2)
      if (galaxy % 3 === 1) orb(-r * 1.6, r * 0.35, r * 0.26, color)
      if (galaxy % 3 === 2)
        for (let i = 0; i < 6; i++) stroke(-r + i * 3, r + i * 3, r, r + i * 3, color, 0.65)
    })
    ctx.restore()
  }

  function bossWidth(i, span) {
    return 450 * (i === 9 ? (span * 0.76) / 412 : 0.354)
  }
  function boss(m, e, t) {
    const i = e.level.galaxy
    const width = bossWidth(i, m.span)
    const x = e.x,
      y = e.y
    if (i !== 9) glow(x, y, width * 0.435, e.level.color, 0.5)
    if (i === 8) for (let k = 1; k <= 5; k++) orb(x - 4 * k * cos(e.orbit * 1.8), y - 6 * k, 3, '#85ffd0')
    art.boss(i, x, y, width)
    if (guarded(m, e)) disc(x, y, e.w, e.h, '#4e42ba33', '#8eccff', 1.2)
    if (i === 1 && m.window) {
      disc(x, y + 17, 12, 6, ink, gold, 1.3)
      orb(x, y + 17, 4, white)
      glow(x, y + 17, 15, gold, 0.7)
    }
    if (i === 4) {
      stroke(x - 13, y + 15, x + 2, y + 7, ice, 2)
      stroke(x + 2, y + 7, x + 12, y + 11, ice, 2)
      if (m.window) orb(x, y, 21, null, ice, 2)
    }
    if (i === 9) {
      for (const side of [-1, 1]) {
        if (!m.enemies.some((b) => b.role === 'seal' && b.side === side)) {
          const cx = x + side * m.span * 0.208,
            cy = y + m.span * 0.028
          orb(cx, cy, m.span * 0.046, '#191232', '#594978', 1.8)
          stroke(cx - 6, cy - 5, cx + 6, cy + 5, '#8670a1', 1.5)
          stroke(cx - 6, cy + 5, cx + 6, cy - 5, '#8670a1', 1.5)
        }
      }
      if (m.phase === 2)
        for (let j = 0; j < 12; j++) {
          const a = t * 3 + j * 2.4,
            r = j * 15 - ((t * 60) % 15)
          orb(x + cos(a) * r, y + sin(a) * r, 1.3, '#ffb9ff')
        }
      if (m.phase === 4) {
        disc(x, y, e.w * 0.66, e.h * 0.38, ink, m.window ? gold : '#bd709e', 2)
        if (m.window) {
          orb(x, y, e.w * 0.32, '#ff579f', gold, 2)
          orb(x, y, e.w * 0.18, white)
          glow(x, y, e.w, gold, 0.6)
        } else stroke(x - e.w * 0.5, y, x + e.w * 0.5, y, '#b67cfe', 3)
      }
    }
  }
  const ice = '#90f7ff'
  function warnings(m, t) {
    if (!m.boss) return
    if (m.warn > 0) {
      const x = m.gap
      g.shape([x - 10, 42, x - 6, 50, x + 6, 50, x + 10, 42, x + 4, 45, x, 40, x - 4, 45], gold)
      for (const d of [-1, 1]) for (let i = 0; i < 5; i++) box(x + d * 37, 49 + i * 9, 2, 4, gold)
    }
    const i = m.level.galaxy
    if (i === 5 && m.phase === 2 && m.window) label('HERE', m.gap, 50, ice)
    if (i === 4 && m.phase === 2 && m.window) {
      const chief = m.enemies[0]
      if (chief)
        for (let j = -1; j <= 1; j++) {
          const a = sin((m.attack + 1) * 0.64) * 0.65 * m.polarity + j * 0.27
          for (let d = 20; d < 90; d += 10) orb(chief.x + d * sin(a), chief.y + d * cos(a), 1.2, ice)
        }
    }
    if (i === 3 && m.beams.length) {
      for (const lane of [-1, 0, 1]) {
        const x = m.width / 2 + lane * m.span * 0.31
        const active = m.beams.find((b) => Math.abs(b.x - x) < 1)
        for (let j = -1; j <= 1; j++)
          box(x + j * 9 - 3, 42, 6, 3, active ? (active.age > 0.9 ? '#ff3884' : gold) : '#463e7a')
      }
    }
    if (i === 3 || i === 6 || (i === 9 && m.phase === 2)) {
      for (const d of [-1, 1]) {
        const x = m.width / 2 + d * m.span * 0.36,
          y = m.height * 0.48
        if (i === 6 && !m.enemies.some((e) => e.role === 'claw' && e.side === d)) continue
        const dir =
          i === 9
            ? -d
            : i === 3 && m.phase === 2 && m.attack % 4 === 3 && m.nextEgg < 0.55
              ? -m.polarity
              : m.polarity
        for (const off of [-5, 5]) {
          stroke(x + off, y - 5, x + off + dir * 6, y, ice, 2)
          stroke(x + off, y + 5, x + off + dir * 6, y, ice, 2)
        }
        if (i === 6)
          for (let j = 0; j < 8; j++) stroke(x - 6, y + 11 + j * 9, x + 5, y + 14 + j * 9, '#66cfff55', 3)
      }
    }
  }
  function enemy(m, e, t) {
    if (e.age < 0 || e.y < (e.kind === 'Boss' ? -190 : -54)) return
    const { kind, x, y } = e
    if (kind === 'Boss') boss(m, e, t)
    else if (kind === 'Mine') {
      orb(x, y, 7, '#941449', '#ffb04c', 1.5)
      orb(x, y, 8 + min(1, e.cool / 2) * 10, null, '#ff6655', 1)
      label('!', x, y - 3, white)
    } else if (kind === 'Part') {
      const c = e.role === 'seal' ? '#ff5097' : e.hot || e.hatch ? gold : ice
      if (e.role === 'echo') {
        ctx.save()
        ctx.globalAlpha = 0.52
        art.boss(8, x, y, 450 * 0.354)
        if (e.hatch)
          for (let d = 20; d < m.height; d += 12) orb(x + d * sin(e.target), y + d * cos(e.target), 1.6, ice)
        ctx.restore()
        return
      }
      const r = e.w
      if (e.role === 'vent' && !e.hot && m.phase === 2 && m.nextEgg < 0.68) orb(x, y, r + 3, null, gold, 2)
      if (e.hatch || (e.hot && e.role === 'vent')) glow(x, y, 25, c, 0.85)
      orb(x, y, r, ink, c, 1.6)
      if (e.role === 'nest' || e.role === 'decoy') {
        stamp(g.egg, x, y, 1.5)
        if (e.hatch) {
          box(x - 10, y - 17, 20 * min(1, e.hatch / 0.94), 2, gold)
          orb(x, y, 12 + 2 * sin(13 * t), null, gold, 1.6)
          stroke(x - 3, y, x + 2, y + 3, ink, 1.5)
        }
      } else if (e.role === 'vent') {
        for (let j = -1; j <= 1; j++) stroke(x - 6, y + j * 4, x + 6, y + j * 4, c, 2)
      } else if (e.role === 'scepter')
        g.shape([x - 7, y - 4, x - 3, y, x, y - 6, x + 3, y, x + 7, y - 4, x + 5, y + 5, x - 5, y + 5], c)
      else if (e.role === 'seal') {
        const locked = m.enemies[0].hp <= m.enemies[0].max * 0.7 + 1e-6
        glow(x, y, r * 1.6, c, locked ? 0.95 : 0.48)
        orb(x, y, r * 0.68, '#ed334c', gold, 1.4)
        orb(x, y, r * 0.3, white)
        for (let j = 0; j < 8; j++) {
          const a = (j * PI) / 4
          stroke(x + r * 0.76 * cos(a), y + r * 0.76 * sin(a), x + r * cos(a), y + r * sin(a), '#bccaf2', 2)
        }
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            const u = x + dx * (r + 2),
              v = y + dy * (r + 2)
            const accent = locked ? gold : '#62ffbd'
            stroke(u, v, u - dx * 5, v, accent, 2)
            stroke(u, v, u, v - dy * 5, accent, 2)
          }
        for (let j = 1; j <= 3; j++)
          if (e.hp <= (e.max * j) / 4) stroke(x, y, x + r * cos(j * 2), y + r * sin(j * 2), ink, 1.6)
      } else orb(x, y, r * 0.54, c, white)
      box(x - 9, y + r + 2, (18 * e.hp) / e.max, 1.5, c)
    } else if (kind === 'Rock') {
      const meteor = e.level.stage === 'Meteors'
      const spin = t * (meteor ? 0.65 + (e.id % 10) * 0.23 : 1.3) + e.id
      if (e.split || meteor) glow(x, y, e.w * 1.8, '#ff6636', 0.82)
      if (!g.modern || !art.stone(x, y, e.w * 2.25, spin))
        place(x, y, 1, spin, () => {
          if (meteor) glow(0, 0, 21, '#ff6826', 0.72)
          vector(
            'M-12 -3 L-7 -11 4 -12 12 -5 10 6 3 12 -8 9Z',
            meteor ? '#ae4e40' : '#766494',
            meteor ? '#ffbf69' : '#b0a9ce',
            1.2
          )
          orb(-4, -4, 3.8, '#352946')
          orb(4, 4, 2.7, '#352946')
        })
    } else {
      if (e.marked && !m.missedMark) orb(x, y, 17, null, '#6cffab', 1.3)
      if (e.dive >= 0 && e.dive < 0.63) stroke(x, y, e.target, m.height, '#ff715966')
      if (kind === 'Sniper' && e.cool < 0.95)
        stroke(x, y, e.target, m.bottom, e.cool < 0.55 ? '#ff675a' : '#ffe19b77', 1)
      if (kind === 'Banker' && e.cool < 0.9) {
        const edge = x < m.width / 2 ? 5 : m.width - 5
        const turn = y + Math.abs(x - edge) / Math.tan(0.84)
        stroke(x, y, edge, turn, '#ffae79aa')
        stroke(edge, turn, x, 2 * turn - y, '#ffae79aa')
      }
      if (kind === 'Conductor')
        for (const a of m.enemies) if (e.links?.includes(a.id)) stroke(x, y, a.x, a.y, '#ffcc57', 1.4)
      if (kind === 'Decoy') {
        ctx.save()
        ctx.globalAlpha = 0.47
        for (const d of [-1, 1]) stamp(g.scout, x + d * 30, y, 0.3)
        ctx.restore()
        disc(x, y + 12, 11, 2, ink)
      }
      if (
        (kind === 'Ninja' || kind === 'Decoy') &&
        e.cool < 0.65 &&
        e.level === m.level &&
        m.canFire &&
        e.y >= 30 &&
        !m.victoryTime &&
        (!m.boss || m.age > 1.3)
      ) {
        const sign = e.lane >= 0 ? -1 : 1
        const destination = m.width / 2 + sign * 0.3 * m.span
        ctx.save()
        ctx.globalAlpha = 0.42
        stamp(g.scout, destination, y, 0.31)
        ctx.restore()
        for (const step of [17, 23]) {
          const start = x + sign * step
          for (const dy of [-4, 4]) stroke(start, y + dy, start + sign * 4, y, '#d390ff', 1.8)
        }
      }
      const fear = m.pilot.gun === 15 && kind !== 'Gold'
      if (kind === 'Gold') glow(x, y, 21, gold, 0.78)
      if (e.dive >= 0 && e.dive < 0.63) {
        glow(x, y, 24, '#ff2856')
        label('!', x, y - 20, '#ff7452')
      }
      stamp(
        kind === 'Diver' ? g.duck : fear || kind !== 'Duck' ? g.scout : g.buddy,
        x,
        y,
        kind === 'Chick' ? 0.2 : kind === 'Mother' ? 0.37 : 0.32,
        e.dive >= 0 ? 0.22 * sin(8 * t) : 0.07 * sin(t * 3 + e.id)
      )
      if (kind === 'Guard' || kind === 'Relay') {
        box(x - 11, y - 11, 22, 4, '#47dcff')
        if (kind === 'Relay') orb(x, y - 12, 4, gold)
      }
      if (shielded(m, e)) disc(x, y + 6, 16, 10, null, '#43eeff', 2)
      if (kind === 'Sniper') {
        orb(x + 6, y, 6, ink, '#ff634e', 2)
        orb(x + 6, y, 2, white)
      }
      if (kind === 'Conductor') {
        stroke(x + 8, y, x + 15, y - 16, gold, 2)
        orb(x + 15, y - 16, 3, white)
      }
      if (kind === 'Miner') for (const d of [-1, 1]) orb(x + d * 10, y + 6, 5, '#941449', '#ffb04c', 1.5)
      if (kind === 'Banker') {
        const d = x < m.width / 2 ? -1 : 1
        stroke(x + d * 6, y, x + d * 15, y + 6, '#ffab62', 5)
      }
      if (kind === 'Mother') box(x - 9, y - 19, 18 * min(1, max(0, e.cool / 2)), 2, '#ffacd3')
      if (e.cargo) {
        place(x, y - 21, 0.78, 0, () => pickup({ type: e.cargo, x: 0, y: 0 }))
        if (m.enemies.some((a) => a.kind === 'Armor' && a.links?.includes(e.id))) orb(x, y, 16, null, gold, 2)
      }
      if (kind === 'Armor') {
        box(x - 11, y - 7, 22, 3, '#bacce4')
        box(x - 8, y - 10, 16, 3, '#6b819d')
      }
      if (kind === 'Ninja') {
        box(x - 9, y - 4, 18, 5, ink)
        for (const d of [-1, 1]) box(x + d * 4 - 1, y - 2, 3, 1, '#ff5089')
      }
      if (kind === 'Medic') {
        box(x - 6, y - 15, 12, 9, white)
        label('+', x, y - 14, '#de1647', 1, 'center', null)
      }
      if (kind === 'Mother') for (const d of [-1, 1]) orb(x + d * 3, y - 11, 4, '#ff478e')
      if (kind === 'Gold') {
        orb(x, y - 11, 4.7, gold, white)
        g.lightStar(x, y - 11, 3.5)
      }
      if (fear) {
        orb(x, y + 3, 1.58, ink)
        orb(x + 9, y - 5 + 2 * sin(t * 6), 1.6, '#70eaff')
      }
      if (e.max > 1) {
        box(x - 9, y + 13, 18, 1.45, ink)
        box(x - 9, y + 13, (18 * e.hp) / e.max, 1.45, kind === 'Gold' ? gold : '#ff87e0')
      }
    }
    if (e.hit) glow(x, y, e.w * 1.5, white, e.hit * 5)
  }
  const gunBadge = [-12, 0, -7, -8, 7, -8, 12, 0, 7, 8, -7, 8]
  function pickup(d) {
    const c = colors[d.type],
      x = d.x,
      y = d.y
    glow(x, y, 16, c, 0.4)
    if (d.type === 'Star') {
      g.lightStar(x, y, 8)
      orb(x, y, 2.6, gold)
      return
    }
    const symbol = weaponSymbols[d.type]
    if (symbol) {
      place(g.modern ? x : Math.round(x), g.modern ? y : Math.round(y), 1, 0, () => {
        if (g.modern) vector('M-12 0 L-7 -8 H7 L12 0 7 8 H-7 Z', c, ink, 1)
        else g.shape(gunBadge, c)
        box(-8, -2, 1, 4, ink)
        box(7, -2, 1, 4, ink)
        label(symbol, 0, -3.5, ink, 1, 'center', null)
      })
      return
    }
    orb(x, y, 9, ink, c, 1.3)
    if (d.type === 'Power Up' || d.type === 'Afterburner') {
      const up = d.type === 'Power Up'
      for (const j of [-3, 2]) {
        stroke(x - 4, y + j + 2, x, y + j - 2, c, 1.7)
        stroke(x + 4, y + j + 2, x, y + j - 2, c, 1.7)
        if (up) break
      }
      if (up) stroke(x, y - 4, x, y + 5, c, 1.7)
    } else if (d.type === 'Bubble') orb(x, y, 5, '#4d84ff55', ice, 1)
    else label(symbols[d.type], x, y - 3.5, c)
  }
  function exhaust(loadout, t, length, hot = false) {
    const color = trails[loadout.trail]
    for (const d of [-1, 1]) {
      const x = d * 5,
        tip = length + 1.5 * sin(t * 28 + d)
      glow(x, 12, hot ? 12 : 8, color, hot ? 0.94 : 0.64)
      const width = hot ? 3.7 : 2.8
      g.shape([x - width, 7, x - width * 0.7, 14, x, tip, x + width * 0.7, 14, x + width, 7], color)
      g.shape([x - 1.25, 8, x, tip * 0.73, x + 1.25, 8], white)
    }
  }
  function craft(m, t, p, reduced) {
    const a = m.pilot
    if (m.wing) for (const d of [-22, 22]) g.drawShip(p.x + d, p.y + 5, 0.57, t, p.tilt)
    if (a.shield) orb(p.x, p.y, 17, '#00cbff1c', '#6afaff', 1.2)
    if (m.bubble) {
      orb(p.x, p.y, 27, '#197aff29', '#5eaaff', 1.4)
      disc(p.x - 12, p.y - 17, 6, 2, '#dafbff', null, 0, -0.55)
    }
    if (p.immune > 0) orb(p.x, p.y, 15.5, null, '#fff7bd', 0.85)
    if (m.blink && !reduced) {
      ctx.save()
      ctx.globalAlpha = 0.4
      art.ship(2, a.skin, m.ghost.x, m.ghost.y, 33, 0)
      ctx.restore()
    }
    place(p.x, p.y, 1, p.tilt, () => {
      const hot = m.boost || m.blitz || m.flare
      const col = trails[a.trail]
      exhaust(a, reduced ? 0 : t, hot ? 28 : 21, hot)
      for (const d of [-1, 1]) {
        if (a.ship === 0 && m.hold > 0.68) glow(d * 5, 10, 8, white, 0.7)
        if (m.boost) {
          stroke(d * 12, 14, d * 16, 10, col, 1.6)
          stroke(d * 12, 14, d * 8, 10, col, 1.6)
        }
      }
      ctx.save()
      if (m.hurt && !reduced) {
        const hit = m.impacts.find((i) => !i.target && i.damage)
        if (hit) ctx.translate(-hit.dx * m.hurt * 4, hit.dy * m.hurt * 4)
        ctx.scale(1 + m.hurt * 0.3, 1 - m.hurt * 0.42)
      }
      if (!art.ship(a.ship, a.skin, 0, 0, 33, 0)) g.drawShip(0, 0, 1, t, 0, !!m.blitz)
      ctx.restore()
      if (a.ship === 1) {
        ctx.beginPath()
        ctx.arc(0, 0, 17, PI * 1.19, PI * 1.81)
        ctx.strokeStyle = m.haloReady ? ice : '#7890bf88'
        ctx.lineWidth = 2
        ctx.stroke()
      }
      if (a.ship === 2 && m.glide >= 0.4 && !m.cooldown && m.direction && !reduced) {
        const offset = max(
          13 - p.x + (m.width - m.span) / 2,
          min(m.width - (m.width - m.span) / 2 - 13 - p.x, -m.direction * 60)
        )
        ctx.save()
        ctx.globalAlpha = 0.28
        art.ship(2, a.skin, offset, -offset * p.tilt, 33, 0)
        ctx.restore()
      }
      if (a.ship === 3)
        for (let i = 0; i < 3; i++) orb((i - 1) * 5, 12, 2, i < m.sparks || m.flare ? gold : ink, gold, 0.75)
      if (m.wingFlash) glow(11 * m.wingHit, 4, 10, '#ff643e', m.wingFlash * 5)
      if (m.muzzle) glow(0, -12, 6, colors[a.weapon], 0.88)
    })
  }
  function impact(i, reduced) {
    const k = i.kind,
      blocked = i.outcome === 'blocked' || i.outcome === 'absorbed'
    const c = blocked
      ? ice
      : (colors[k] ??
        { rock: '#ff9849', egg: '#fff599', wall: ice, beam: '#f578ff', shard: '#a8dfff' }[k] ??
        '#ff676d')
    const f = 1 - i.life / 0.16
    ctx.save()
    ctx.globalAlpha = min(1, i.life * 13)
    place(i.x, i.y, 1, Math.atan2(i.dy, i.dx), () => {
      const r = reduced ? 4 : 2 + f * (blocked ? 14 : 8)
      orb(0, 0, 2, white)
      if (blocked || k === 'beam' || k === 'mine' || i.outcome === 'destroyed') orb(0, 0, r, null, c, 1.4)
      if (!reduced)
        for (let j = -2; j <= 2; j++) {
          const x = -r * cos(j * 0.64),
            y = r * sin(j * 0.64)
          if (k === 'rock' || k === 'egg') g.shape([x - 2, y, x + 1, y - 2, x + 2, y + 2], c)
          else stroke(x * 0.55, y * 0.55, x, y, c, 1.3)
        }
    })
    ctx.restore()
  }
  function popups(m, reduced) {
    if (!m.points.length) return
    const occupied = m.drops.map((d) => ({ x: d.x, y: d.y - 4, pad: 14 }))
    for (const e of m.enemies) {
      if (e.cargo || e.dive >= 0 || e.kind === 'Medic' || e.kind === 'Mine')
        occupied.push({ x: e.x, y: e.y - (e.kind === 'Mine' ? 3 : e.kind === 'Medic' ? 14 : 20), pad: 12 })
    }
    const top = m.bannerTime ? 78 : 42
    const bottom = m.height - 44
    for (const p of m.points) {
      const pad = Math.ceil(g.labelWidth(p.label) / 2) + 4
      const x = max(pad, min(m.width - pad, p.x))
      const origin = max(top, min(bottom, p.y))
      // Reserve a slot once. Suppress crowded scores instead of moving them around.
      if (p.slot === undefined) {
        p.slot = NaN
        for (let i = 0; i <= 2 * Math.ceil((bottom - top) / 14); i++) {
          const y = origin + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 14
          if (y < top || y > bottom) continue
          if (Math.abs(x - m.p.x) < pad + 17 && Math.abs(y + 4 - m.p.y) < 23) continue
          if (occupied.some((b) => Math.abs(b.x - x) < pad + b.pad && Math.abs(b.y - y) < 13)) continue
          p.slot = y
          break
        }
      }
      if (!Number.isFinite(p.slot)) continue
      const f = 1 - p.life / 0.85
      const y = max(42, min(bottom, p.slot - (reduced ? 0 : 11 * f * (2 - f))))
      occupied.push({ x, y, pad })
      const clearance = max(Math.abs(x - m.p.x) - pad - 17, Math.abs(y - m.p.y) - 23)
      ctx.globalAlpha = max(0, min(1, clearance / 6, (0.85 - p.life) / 0.08, p.life / 0.22))
      label(p.label, x, y, p.color)
    }
    ctx.globalAlpha = 1
  }
  function defeat(m, reduced) {
    const t = m.defeatTime,
      x = m.p.x,
      y = m.p.y
    ctx.save()
    if (t < 0.65 && !reduced) {
      ctx.globalAlpha = max(0, 1 - t / 0.65)
      glow(x, y, 42, '#ff8427', 0.95)
      orb(x, y, 6 + 72 * t, null, gold, 2)
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          r = (60 + i * 7) * t
        place(x + cos(a) * r, y + sin(a) * r + 80 * t * t, 1, a + 8 * t, () => {
          box(-3, -1, 6, 3, i % 2 ? '#65dcff' : white)
          box(-4, -1, 2, 3, '#ff6a42')
        })
      }
    }
    const laugh = t - 0.56
    if (laugh >= 0 && m.state !== 'dead') {
      ctx.globalAlpha = min(1, laugh * 7, (1.85 - t) * 4)
      box(0, 0, m.width, m.height, '#080723aa')
      const beat = reduced ? 0 : max(0, sin((laugh * PI) / 0.24)) ** 2
      const cx = m.width / 2,
        cy = m.height / 2 - beat * 6
      stamp(g.buddy, cx, cy, 1.04 + beat * 0.06, reduced ? 0 : 0.1 * sin((laugh * PI) / 0.24))
      for (const side of [-1, 1]) {
        label('HA!', cx + side * 58, cy - 14 + side * 7, gold, 1.6)
      }
    }
    ctx.restore()
  }
  function victory(m, reduced) {
    const elapsed = 7 - m.victoryTime,
      c = m.width / 2,
      h = m.height
    const t = reduced ? (elapsed < 2 ? 1 : elapsed < 5 ? 3.3 : 6) : elapsed
    const rise = min(1, max(0, (t - 1.6) / 3.6))
    const y = h * 0.3
    ctx.save()
    if (reduced)
      ctx.globalAlpha = min(1, (elapsed < 2 ? elapsed : elapsed < 5 ? elapsed - 2 : elapsed - 5) * 3)
    if (t < 2.4) {
      const collapse = max(0, 1 - t / 1.6)
      if (collapse) art.boss(9, c, y, bossWidth(9, m.span) * collapse)
      for (const side of [-1, 1]) glow(c + side * m.span * 0.208 * collapse, y, 26, gold, collapse)
      orb(c, y, 1 + t * m.span * 0.28, null, gold, 2)
      for (let j = 0; j < 8; j++) {
        const angle = j * 2.4,
          r = m.span * (0.19 + j * 0.022)
        const x = c + cos(angle) * r,
          v = y + sin(angle) * r * 0.48
        const f = t - r / (m.span * 0.28)
        if (f < 0) stamp(g.scout, x, v, 0.31)
        else if (f < 0.8)
          for (let k = 0; k < 6; k++)
            disc(
              x + cos(k) * f * 32,
              v + sin(k) * f * 32 + 12 * f * f,
              4 * (1 - f),
              1.5,
              k % 2 ? white : gold,
              null,
              0,
              k + f
            )
      }
    }
    const scale = 1 - rise ** 3
    if (scale > 0)
      place(
        m.p.x + (c - m.p.x) * rise + sin(rise * PI) * m.span * 0.12,
        m.p.y + (y - m.p.y) * rise ** 2,
        scale,
        0.32 * sin(rise * PI * 2),
        () => {
          exhaust(m.pilot, t, 22 + rise * 75)
          art.ship(m.pilot.ship, m.pilot.skin, 0, 0, 33, 0)
        }
      )
    if (t >= 5) {
      glow(c, y, 32, gold, 0.78)
      g.lightStar(c, y, 10)
      label('GALAXY ACE', c, h * 0.5, gold, 2.3)
    }
    ctx.restore()
  }

  function battle(m, reduced, fraction = 1) {
    const { width: w, height: h, pilot: a } = m,
      t = a.time + m.defeatTime
    backdrop(m, t, reduced)
    if (m.state === 'won' && !a.day && !m.practice) {
      // Keep the starfield behind the results instead of respawning the ship.
      glow(w / 2, h * 0.3, 32, gold, 0.78)
      g.lightStar(w / 2, h * 0.3, 10)
      return
    }
    if (m.finale) return victory(m, reduced)
    ctx.save()
    if (m.shake && !reduced) ctx.translate(sin(t * 90) * m.shake * 3, cos(t * 122) * m.shake * 3)
    const route=m.trackGhost, idx=m.tickId*3
    if(route&&!m.hideGhost&&idx>0&&idx<route.length){
      ctx.save()
      ctx.globalAlpha=.25
      place(route[idx],route[idx+1],1,route[idx+2],()=>{
        if(!art.ship(a.ship,a.skin,0,0,33,0))g.drawShip(0,0,1,t,0,false)
      })
      ctx.restore()
    }
    warnings(m, t)
    for (const b of m.echoes.length ? [...m.beams, ...m.echoes] : m.beams) {
      ctx.save()
      if (m.echoes.includes(b)) {
        if (reduced) {
          ctx.restore()
          continue
        }
        ctx.globalAlpha = min(1, m.ring * 2)
        ctx.beginPath()
        ctx.rect(-10, -10, w + 20, h + 20)
        ctx.arc(m.origin.x, m.origin.y, m.radius, 0, 2 * PI)
        ctx.clip('evenodd')
      }
      const x = beamX(b, h),
        live = b.age > 0.9,
        r = b.radius ?? 4
      const sun = b.source === 'Solstice',
        arm = b.source === 'Admiral Inkwell'
      const col = sun ? '#ffab40' : arm ? '#ff7694' : '#ff4167'
      const y = b.y ?? 30

      if (arm && !live)
        for (let j = 0; j < 5; j++) orb(x + sin(j * 3 + t * 4) * 6, h - 26 - j * 7, 3, null, col, 1)
      if (arm && !live) {
        ctx.restore()
        continue
      }
      if (!live && b.vx) {
        const to = x + b.vx * (b.duration - 0.9)
        const sign = Math.sign(b.vx)
        const mid = min(h - 58, max(h * 0.55, (m.enemies[0]?.y ?? 0) + m.span * 0.21))
        box(min(x, to) - r, y, Math.abs(to - x) + 2 * r, h - y, col + '15')
        stroke(x, mid, to, mid, col, 1)
        for (const dy of [-5, 5]) stroke(to - sign * 6, mid + dy, to, mid, col, 1.8)
      }
      g.shape([b.x - r, y, b.x + r, y, x + r, h, x - r, h], col + (live ? '88' : '24'))
      stroke(b.x, y, x, h, live ? col : col + '99', live ? min(7, 2 * r) : 1)
      if (arm && live) {
        orb(x, y, 10, '#fb7699', white, 1.3)
        orb(x, y, 5, ice)
      } else if (live) stroke(b.x, y, x, h, '#ffefcc', 1.8)
      else label('!', b.x, 38, '#ff907a')
      ctx.restore()
    }
    if(m.previewKing)art.boss(0,m.width/2,55-100*Math.max(0,1-Math.min(m.age-8,14-m.age)),Math.min(96,m.span*.32))
    for (const shot of m.shots) {
      if (shot.delay > 0) continue
      const s = sample(shot, fraction),
        c = shot.source === 'Halo' ? ice : colors[s.weapon]
      if(shot.source==='Feather'){
        ctx.globalAlpha=min(1,shot.life*6)
        stroke(s.x-3,s.y+4,s.x+3,s.y-4,gold,2)
        stroke(s.x,s.y,s.x-2,s.y-3,white,1)
        ctx.globalAlpha=1
        continue
      }
      if (s.weapon === 'Laser') {
        const width = a.ship === 0 && m.flare ? 9 : 6
        stroke(s.x, s.y, s.x, s.beam ?? 0, c, s.charging ? 0.68 : width)
        if (!s.charging) {
          stroke(s.x, s.y, s.x, s.beam ?? 0, white, width / 3)
          glow(s.x, s.y, width * 2, c, 0.85)
        }
        continue
      }
      if (s.lock) {
        const e = m.enemies.find((a) => a.id === s.lock)
        if (e) orb(e.x, e.y, e.w + 3, null, c, 0.8)
      }
      place(s.x, s.y, 1, Math.atan2(s.vx, -s.vy), () => {
        const r = s.radius ?? 1.5
        g.shape([-r, 0, 0, 15, r, 0], c)
        stroke(0, 0, 0, 7, white, 0.82)
        orb(0, 0, r, c)
        orb(0, 0, r * 0.56, white)
      })
    }
    if (!reduced)
      for (const e of m.koPoses) {
        const f = 1 - e.snap / 0.16
        ctx.save()
        ctx.globalAlpha = (1 - f) ** 2
        const sprite = e.kind === 'Diver' ? g.duck : e.kind === 'Duck' && a.gun !== 15 ? g.buddy : g.scout
        const size = e.kind === 'Chick' ? 0.2 : e.kind === 'Mother' ? 0.37 : 0.32
        stamp(sprite, e.x, e.y - 12 * sin((f * PI) / 2), size * (1 - f * 0.35), -0.3 * f)
        ctx.restore()
      }
    for (const e of m.enemies) {
      ctx.save()
      if (e.snap && !reduced) {
        const boss = e.kind === 'Boss'
        const f = 1 - e.snap / (boss ? 0.23 : 0.16)
        const heavy = boss || e.kind === 'Armor' || e.kind === 'Guard' || e.kind === 'Part'
        const kick = sin(PI * f ** 0.58) * (1 - f) ** 2 * (heavy ? 1 : 2)
        ctx.translate(e.x, e.y - kick * 3.5)
        ctx.rotate(-kick * 0.09)
        ctx.scale(1 + kick * 0.04, 1 - kick * 0.04)
        ctx.translate(-e.x, -e.y)
      }
      enemy(m, sample(e, fraction), t)
      ctx.restore()
    }
    for (const i of m.impacts) if (i.target || i.kind === 'wall') impact(i, reduced)
    for (const b of m.arcs) {
      const x = (b.a.x + b.b.x) / 2 + 5,
        y = (b.a.y + b.b.y) / 2 - 4
      stroke(b.a.x, b.a.y, x, y, '#b393ff', 2)
      stroke(x, y, b.b.x, b.b.y, '#f8daff', 2)
    }
    for (const drop of m.drops) {
      const d = sample(drop, fraction)
      if (weaponSymbols[d.type] && d.age < 0.16)
        place(d.x, d.y, 0.78 + d.age * 1.375, 0, () => pickup({ type: d.type, x: 0, y: 0 }))
      else pickup(d)
    }
    if (!reduced)
      for (const p of m.particles) {
        ctx.globalAlpha = min(1, p.life * 6)
        box(p.x, p.y, 1.6, 1.6, p.color)
      }
    ctx.globalAlpha = 1
    const ship = m.blink ? m.p : sample(m.p, fraction)
    if (m.ring > 0 && !reduced) {
      const { x, y } = m.origin
      const radius = m.radius
      ctx.save()
      ctx.globalAlpha = min(1, m.ring * 9)
      for (let i = 0; i < 3; i++)
        disc(
          x,
          y,
          max(1, radius - i * 6),
          max(1, radius - i * 6),
          null,
          ['#ff70bc', '#ff70bc70', '#ff70bc33'][i],
          6
        )
      disc(x, y, radius, radius, null, white, 1.6)
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          dx = radius * cos(a),
          dy = radius * sin(a)
        stroke(x + dx * 0.78, y + dy * 0.78, x + dx, y + dy, i % 2 ? gold : white, 1.2)
      }
      ctx.restore()
    }
    if(!reduced && m.streak && m.tickId-m.streak.tick<11){
      const {x,y,tick}=m.streak
      stroke(x,y,x,y+12-(m.tickId-tick),'#70ffff',2)
    }
    if (!m.defeatTime) craft(m, t, ship, reduced)
    for (const i of m.impacts) if (!i.target && i.kind !== 'wall') impact(i, reduced)
    popups(m, reduced)
    ctx.restore()
    for (const egg of reduced ? m.eggs : [...m.eggs, ...m.copies]) {
      const b = sample(egg, fraction)
      if (m.copies.length && m.copies.includes(egg)) ctx.globalAlpha = min(1, m.ring * 2)
      glow(b.x, b.y, 11, '#ff4a42', 0.82)
      if (b.kind && b.kind !== 'egg') {
        const c = b.kind === 'shard' ? ice : b.kind === 'mine' ? gold : '#ff5059'
        g.shape([b.x, b.y - 6, b.x + 4, b.y, b.x, b.y + 6, b.x - 4, b.y], c)
        orb(b.x, b.y, 1.6, white)
      } else if (b.odd)
        place(b.x, b.y, 1, b.angle, () => {
          box(-4, -3, 8, 7, '#ff8968')
          box(-2, -5, 4, 2, white)
          orb(-1, 0, 1.8, ink)
        })
      else stamp(g.egg, b.x, b.y, 1.18, 0.4 * sin(b.angle))
    }
    ctx.globalAlpha = 1
    if (m.hurt > 0 && !reduced) {
      ctx.globalAlpha = m.hurt * 0.32
      box(0, 0, w, h, '#ff365a')
      ctx.globalAlpha = 1
    }
    if (m.lesson === 5 && m.eggs.length) {
      const egg = m.eggs[0]
      const dir = egg.x > w / 2 ? -1 : 1
      const x = egg.x + dir * 44
      for (const dy of [-5, 5]) stroke(x - dir * 7, ship.y + dy, x, ship.y, ice, 2)
    }
    if (m.defeatTime) return defeat(m, reduced)
  }
  return {
    capture,
    resetMotion() {
      previous = new WeakMap()
    },
    resize: g.resize,
    previews: g.previews,
    battle,
    home(time, loadout) {
      g.background(time, true)
      const { x, y } = g.marquee(time)
      place(x, y, 1.56, 0, () => {
        exhaust(loadout, time, 21)
        art.ship(loadout.ship, loadout.skin, 0, 0, 33, 0)
      })
      stamp(g.trophy, 19, 19)
    }
  }
}
