import { colors, magnetDuration, skins, trails, weaponSymbols } from '../engine/content'
import { createArt } from './art'

const symbols = {
  Triple: '3X',
  Shield: 'S',
  Magnet: 'M',
  Freeze: 'F',
  Wingmen: 'W',
  Vortex: 'V',
  Lucky: '?',
  Drumstick: '+',
  Star: '$'
}
const ink = '#090d30',
  white = '#ffffff',
  gold = '#ffd541'
const { min, max, sin, cos, PI } = Math

export function createRenderer(canvas) {
  const g = createArt(canvas)
  const { ctx, stamp, glow, place, box, disc, label, line, vector } = g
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
    if (!frame || fraction >= 1) return item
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
    const { color, galaxy, foe } = m.level
    const { width: w, height: h } = m
    g.background(reduced ? 0 : t, false)
    const x = galaxy % 2 ? w * 0.84 : w * 0.16,
      y = h * (0.24 + 0.12 * (galaxy % 4))
    const disco = m.boss && foe === 'Disco Duck'
    glow(x, y, 180, color, disco ? 0.19 + 0.08 * sin(t * 12.67) : 0.14)
    glow(w - x, h - y, 130, color, 0.08)
    if (!galaxy) return
    ctx.save()
    ctx.globalAlpha = 0.13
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
  function boss(m, e, t) {
    const { foe, color } = m.level
    glow(e.x, e.y, 62, color, 0.56 + 0.1 * sin(t * 3))
    if (foe === 'Cosmic Egg' && m.phase < 3) {
      stamp(g.egg, e.x, e.y, 8, sin(t * 3) * 0.07)
      if (m.phase > 1)
        place(e.x, e.y, 1, 0, () => {
          vector('M-28 1 L-12 -7 -14 2 4 -4 13 4 28 -4', null, ink, 2.4)
          orb(0, -3, 3, '#ff4538')
        })
      return
    }
    stamp(foe === 'Duckmother' ? g.scout : g.duck, e.x, e.y, 1, 0.08 * sin(t * 3))
    place(e.x, e.y, 1, 0, () => {
      if (foe === 'Mecha Duck') {
        for (const d of [-1, 1]) {
          box(d * 39 - 7, -11, 14, 30, ink)
          box(d * 39 - 6, -10, 12, 23, '#919caf')
          box(d * 39 - 4, 9, 8, 7, '#ff5933')
        }
        box(-23, -10, 46, 12, ink)
        box(-20, -6, 40, 4, '#ff5136')
        glow(sin(t * 4) * 17, -4, 8, '#ff231e')
      } else if (foe === 'Disco Duck') {
        box(-24, -8, 48, 3, ink)
        for (const d of [-1, 1]) {
          box(d * 12 - 10, -9, 20, 12, ink)
          box(d * 12 - 8, -7, 16, 6, d === 1 ? '#e73aff' : '#1adfff')
          orb(d * 34, 0, 7, '#ea46ff', white, 1)
        }
      } else if (foe === 'Duckmother') {
        for (const d of [-1, 1]) disc(d * 10, -34, 11, 7, '#fb338d', ink, 1, d * 0.4)
        orb(0, -34, 6, '#ff99d9', ink)
      } else if (foe === 'King Quack') {
        if (g.modern) g.hdCrown({ x: 0, y: 0 }, t)
        else g.shape([-15, -46, -6, -41, 0, -50, 7, -41, 15, -46, 11, -35, -11, -35], gold)
      } else {
        for (let i = 0; i < 3; i++) orb(29 * cos(t + i * 2.09), -29 + 12 * sin(t + i * 2.09), 3, gold)
      }
    })
  }
  function enemy(m, e, t) {
    if (e.y < -50) return
    const { kind, x, y } = e
    if (kind === 'Boss') boss(m, e, t)
    else if (kind === 'Rock') {
      place(x, y, 1, t * 1.3 + e.id, () => {
        const meteor = m.level.stage === 'Meteors'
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
    if (e.hit) glow(x, y, e.w * 1.5, white, e.hit * 7)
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
    if (d.type === 'Drumstick') {
      stroke(x - 4, y + 4, x + 2, y - 2, white, 2.4)
      orb(x + 2, y - 2, 4, c)
      orb(x - 5, y + 5, 1.4, white)
    } else label(symbols[d.type], x, y - 3.5, c)
  }
  function craft(m, t, p) {
    const a = m.pilot
    if (m.wing) for (const d of [-22, 22]) g.drawShip(p.x + d, p.y + 5, 0.57, t, p.tilt)
    if (a.shield) {
      orb(p.x, p.y, 17, '#00cbff1c', '#6afaff', 0.9)
      glow(p.x, p.y, 21, '#00cbff', 0.26)
    }
    if (m.vortex) {
      glow(p.x, p.y, 145, '#b132ff', 0.38)
      for (let i = 0; i < 14; i++) {
        const r = i * 11 - ((t * 85) % 11)
        orb(p.x + r * cos(t * 6 + i), p.y + r * sin(t * 6 + i), 1.8, '#e598ff')
      }
    }
    if (p.immune > 0) ctx.globalAlpha = 0.72 + 0.27 * cos(t * 19)
    if (a.trail)
      for (const d of [-5, 5]) stroke(p.x + d, p.y + 12, p.x + d - p.tilt * 9, p.y + 26, trails[a.trail], 2)
    g.drawShip(p.x, p.y, 1, t, p.tilt, m.blitz > 0)
    place(p.x, p.y, 1, p.tilt, () => {
      for (const d of [-1, 1]) {
        if (a.skin) stroke(d * 5, -3, d * 12, 7, skins[a.skin], 2)
        if (a.ship === 1) orb(d * 11, 5, 3, null, '#3cfaff', 1)
        if (a.ship === 2) stroke(d * 6, 7, d * 14, -2, '#acfa91', 2)
        if (a.ship === 3) stroke(d * 7, 6, d * 8, -7, '#ffe047', 2)
      }
      if (a.gun === 15) glow(0, -4, 14, colors[a.weapon], 0.45)
    })
    ctx.globalAlpha = 1
  }
  function battle(m, reduced, fraction = 1) {
    const { width: w, height: h, pilot: a } = m,
      t = a.time
    backdrop(m, t, reduced)
    ctx.save()
    if (m.shake && !reduced) ctx.translate(sin(t * 90) * m.shake * 3, cos(t * 122) * m.shake * 3)
    for (const b of m.beams) {
      const x = b.x + (h - 30) * Math.tan(b.angle),
        live = b.age > 0.9
      stroke(b.x, 30, x, h, live ? '#fa2854' : '#ff829b98', live ? 7 : 0.8)
      if (live) stroke(b.x, 30, x, h, '#fffebe', 2)
      else label('!', b.x, 38, '#ff4767')
    }
    for (const shot of m.shots) {
      const s = sample(shot, fraction)
      const c = m.blitz ? gold : colors[s.weapon],
        r = s.weapon === 'Plasma' ? 3.2 : 1.28
      if (a.gun <= 6) glow(s.x, s.y, 6, c, 0.47)
      if (s.weapon === 'Plasma') orb(s.x, s.y, r, c, white)
      else {
        const len = s.weapon === 'Laser' ? 38 : 9
        stroke(s.x, s.y, s.x - (s.vx * len) / -s.vy, s.y + len, c, 2 * r)
        if (g.modern) stroke(s.x, s.y, s.x - (s.vx * len) / -s.vy, s.y + len, white, 0.76)
      }
    }
    for (const e of m.enemies) enemy(m, sample(e, fraction), t)
    for (const b of m.arcs) {
      const x = (b.a.x + b.b.x) / 2 + 5,
        y = (b.a.y + b.b.y) / 2 - 4
      stroke(b.a.x, b.a.y, x, y, '#b393ff', 2)
      stroke(x, y, b.b.x, b.b.y, '#f8daff', 2)
    }
    for (const d of m.drops) pickup(sample(d, fraction))
    if (!reduced)
      for (const p of m.particles) {
        ctx.globalAlpha = min(1, p.life * 6)
        box(p.x, p.y, 1.6, 1.6, p.color)
      }
    ctx.globalAlpha = 1
    const ship = sample(m.p, fraction)
    if (m.ring > 0 && !reduced) disc(ship.x, ship.y, (0.62 - m.ring) * w, (0.62 - m.ring) * w, null, gold, 1)
    craft(m, t, ship)
    for (const p of m.points) {
      ctx.globalAlpha = min(1, p.life * 4)
      const pad = p.label.length * 3.1 + 4
      label(p.label, max(pad, min(w - pad, p.x)), max(31, p.y), p.color)
    }
    ctx.restore()
    for (const egg of m.eggs) {
      const b = sample(egg, fraction)
      glow(b.x, b.y, 11, '#ff4a42', 0.82)
      if (b.odd)
        place(b.x, b.y, 1, b.angle, () => {
          box(-4, -3, 8, 7, '#ff8968')
          box(-2, -5, 4, 2, white)
          orb(-1, 0, 1.8, ink)
        })
      else stamp(g.egg, b.x, b.y, 1.18, 0.4 * sin(b.angle))
    }
    if (m.hurt > 0 && !reduced) {
      ctx.globalAlpha = m.hurt * 0.32
      box(0, 0, w, h, '#ff365a')
      ctx.globalAlpha = 1
    }
    if (m.freeze) box(0, h - 2, (w * m.freeze) / 5, 2, '#80fcff')
    if (m.magnet) box(0, h - (m.freeze ? 4 : 2), (w * m.magnet) / magnetDuration, 2, colors.Magnet)
  }
  return {
    capture,
    resetMotion() {
      previous = new WeakMap()
    },
    resize: g.resize,
    previews: g.previews,
    battle,
    home(time) {
      g.background(time, true)
      g.marquee(time)
      stamp(g.trophy, 19, 19)
    }
  }
}
