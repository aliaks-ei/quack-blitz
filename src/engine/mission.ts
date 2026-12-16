import {
  levelInfo,
  clamp,
  colors,
  guns,
  lastWave,
  magnetDuration,
  tips,
  weapons,
  type Checkpoint,
  type Drop,
  type Weapon,
  type Level
} from './content'
import {
  approach,
  targetable,
  compact,
  distance,
  type Point,
  type Enemy,
  type Hazard,
  type Shot,
  type Loot,
  type Spark,
  type Arc,
  type Popup,
  type Input,
  type Beam
} from './entities'
import { direct, moveEnemy, shielded } from './director'

const { max, min, hypot, cos, sin, abs } = Math
const fireDelay: Record<Weapon, number> = {
  Pulse: 0.145,
  Laser: 0.165,
  Plasma: 0.23,
  Homing: 0.24,
  Tesla: 0.19,
  Shotgun: 0.41
}
const powerUps: Exclude<Drop, 'Lucky'>[] = [
  'Triple',
  'Shield',
  'Magnet',
  'Freeze',
  'Wingmen',
  'Vortex',
  'Drumstick'
]
export const STEP = 1 / 60

// Simulation time, randomness and input are independent of Vue and the display refresh rate.
export class Mission {
  pilot: Checkpoint
  level: Level
  state: 'flying' | 'dead' | 'won' = 'flying'
  p = { x: 0, y: 0, tilt: 0, immune: 1.75, reload: 0 }
  enemies: Enemy[] = []
  shots: Shot[] = []
  eggs: Hazard[] = []
  beams: Beam[] = []
  drops: Loot[] = []
  particles: Spark[] = []
  points: Popup[] = []
  arcs: Arc[] = []
  serial = 0
  age = 0
  phase = 1
  attack = 0
  squads = 0
  nextEgg = 1.85
  nextSpawn = 0.4
  damageTaken = 0
  previewRock = false
  lastSize = 0
  lastSpawn = 0
  sentCourier = false
  utilitySent = false
  missedMark = false
  phaseClean = true
  medals = 0
  hits = 0
  killCharge = 0
  routes = [0, 0, 0]
  previous?: Level
  get approaching() {
    return !this.boss && this.level.local === (this.pilot.day ? 5 : 11) && this.level.duration - this.age <= 3
  }
  combo = 0
  chain = 0
  blitz = 0
  wing = 0
  freeze = 0
  magnet = 0
  ring = 0
  shake = 0
  hurt = 0
  victoryTime = 0
  defeatTime = 0
  compactBanner = false
  banner = ''
  sub = ''
  bannerTime = 0
  slow = 0
  vortex = 0
  seed = 1
  checkpoint: Checkpoint
  fx: (name: string) => void = () => {}
  onWave: () => void = () => {}
  constructor(
    start: Checkpoint,
    public width: number,
    public height: number
  ) {
    this.pilot = { ...start }
    this.checkpoint = { ...start }
    this.p.x = width / 2
    this.p.y = height - 50
    this.level = levelInfo(start.wave, start.day)
    this.begin()
  }
  get span() {
    return min(this.width - 12, 480)
  }
  get boss() {
    return this.level.stage === 'Boss'
  }
  get top() {
    return max(153, this.height * 0.48)
  }
  get bottom() {
    return this.height - 35
  }
  hasTarget = (e: Enemy) => targetable(e, this.height)
  get canFire() {
    return (
      !this.defeatTime &&
      (!['Asteroids', 'Treasure'].includes(this.level.stage) || this.enemies.some(this.hasTarget))
    )
  }
  get canBlitz() {
    return (
      !this.defeatTime && !this.victoryTime && (this.canFire || this.eggs.length > 0 || this.beams.length > 0)
    )
  }
  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  resize(w: number, h: number) {
    const center = this.width / 2,
      f = min(w - 12, 480) / this.span
    const map = (n: number) => w / 2 + (n - center) * f
    for (const a of [
      this.p,
      ...this.enemies,
      ...this.shots,
      ...this.eggs,
      ...this.drops,
      ...this.points,
      ...this.particles
    ]) {
      a.x = map(a.x)
      a.y *= h / this.height
    }
    for (const egg of this.eggs) {
      egg.vx *= f
      egg.vy *= h / this.height
    }
    for (const drop of this.drops) drop.vy *= h / this.height
    for (const e of this.enemies) {
      e.target = map(e.target)
      e.spawnX = map(e.spawnX)
      e.spawnY *= h / this.height
    }
    for (const b of this.beams) b.x = map(b.x)
    this.width = w
    this.height = h
  }
  private begin(bonus = 0) {
    const afterBoss = this.boss
    const a = this.pilot
    this.previous = this.level
    this.level = levelInfo(a.wave, a.day)
    this.hits = this.killCharge = this.lastSize = this.lastSpawn = 0
    this.previewRock = this.missedMark = this.sentCourier = this.utilitySent = false
    this.routes = [0, 0, 0]
    this.phaseClean = true
    if (this.level.local === 1) a.couriers = 0
    this.seed = (a.day || 173) * 397 + a.wave * 1733
    if ((a.ship === 1 && a.wave % 2 === 0) || this.level.local === 1 || this.boss) a.shield = true
    this.checkpoint = { ...a }
    this.age = this.damageTaken = this.squads = this.attack = 0
    this.phase = 1
    const { stage, foe, name, local } = this.level
    const ordinary = stage === 'Flock' && local !== 1
    this.nextSpawn = afterBoss && bonus ? 1.8 : this.boss ? 0 : bonus ? 0.08 : 0.35
    this.nextEgg = this.boss ? 2.45 : this.nextSpawn + 1.25
    const title = this.boss ? foe : stage === 'Flock' ? (local === 1 ? name : 'Wave ' + a.wave) : stage
    const reward = bonus === 1500 ? 'Perfect! +1,500' : bonus === 900 ? 'No lives lost +900' : '+500'
    const hint = tips[stage] || (a.wave === 1 ? 'Move to dodge · auto fire' : name)
    if (bonus && ordinary) this.message(title, 1.2, reward, true)
    else this.message(title, 1.65, bonus ? reward + ' · ' + hint : hint, !!bonus)
    this.onWave()
  }
  message(title: string, duration: number, sub = '', compact = false) {
    this.compactBanner = compact
    this.banner = title
    this.sub = sub
    this.bannerTime = duration
  }
  popup(p: Point, label: string, color = '#ffffff') {
    if (this.points.length < 14)
      this.points.push({ x: p.x, y: p.y - (p === this.p ? 30 : 11), label, color, life: 0.85 })
  }
  burst(p: Point, color: string, n = 8) {
    for (let i = 0; i < n && this.particles.length < 150; i++) {
      const t = i * 2.4,
        v = 24 + ((i * 19) % 58)
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: cos(t) * v,
        vy: sin(t) * v,
        life: 0.22 + (i % 5) * 0.055,
        color
      })
    }
  }
  charge(n: number) {
    if (this.pilot.charge >= 100 || this.blitz > 0) return
    this.pilot.charge = min(100, this.pilot.charge + n)
    if (this.pilot.charge === 100) {
      this.fx('ready')
      this.popup(this.p, 'Blitz ready', '#ffdf46')
    }
  }
  activate() {
    if (!this.canBlitz || this.state !== 'flying' || this.blitz > 0) return
    if (this.pilot.charge < 100) {
      if (!this.points.some((p) => p.label === 'Charging')) this.popup(this.p, 'Charging')
      return
    }
    this.pilot.charge = 0
    this.phaseClean = false
    this.blitz = 3.2
    this.ring = 0.62
    this.shake = 0.23
    this.fx('blitz')
    this.p.immune = max(this.p.immune, 1)
    this.pilot.score += this.eggs.length * 50
    this.eggs.length = this.beams.length = 0
  }
  damage() {
    const a = this.pilot
    if (this.p.immune > 0 || this.state !== 'flying' || this.victoryTime) return
    this.phaseClean = false
    this.hits++
    this.p.immune = 2.1
    this.shake = 0.28
    if (a.shield) {
      a.shield = false
      this.fx('pop')
      this.burst(this.p, colors.Shield)
      this.popup(this.p, 'Shield lost', colors.Shield)
      return
    }
    this.fx('hurt')
    this.burst(this.p, '#ff5533', 24)
    this.damageTaken++
    this.chain = this.combo = 0
    this.hurt = 0.32
    if (a.gun > 1) {
      a.gun = guns[guns.indexOf(a.gun) - 1]
      this.popup(this.p, a.gun + 'x spread', '#ff8899')
    }
    if (--a.lives <= 0) {
      this.defeatTime = STEP
      this.bannerTime = this.ring = 0
      this.points.length = 0
      this.burst(this.p, '#ffdc69', 32)
    }
  }
  reward(): Drop {
    const choices: Drop[] = ['Drumstick']
    if (!this.pilot.shield && this.pilot.ship !== 1) choices.push('Shield')
    if (!this.wing) choices.push('Wingmen')
    if (!this.freeze) choices.push('Freeze')
    if (!this.magnet) choices.push('Magnet')
    if (!this.vortex) choices.push('Vortex')
    return choices[Math.floor(this.rand() * choices.length)]
  }
  drop(x: number, y: number, type: Drop) {
    if (this.drops.length < 24)
      this.drops.push({ x, y, type, vy: this.height * (type === 'Star' ? 0.32 : 0.227) })
  }
  collect(type: Drop) {
    const a = this.pilot
    if (type === 'Lucky') type = powerUps[Math.floor(this.rand() * powerUps.length)]
    let msg: string = type
    switch (type) {
      case 'Triple':
        if (a.gun === 15) {
          a.score += 1000
          msg = '+1000'
        } else {
          a.recovery = 0
          a.gun = guns[guns.indexOf(a.gun) + 1]
          msg = a.gun + 'x ' + a.weapon
        }
        break
      case 'Shield':
        if (a.shield) {
          a.score += 500
          msg = '+500'
        }
        a.shield = true
        break
      case 'Magnet':
        if (this.magnet) {
          a.score += 500
          msg = '+500'
        } else this.magnet = magnetDuration
        break
      case 'Freeze':
        this.freeze = 5
        break
      case 'Wingmen':
        this.wing = 10
        break
      case 'Vortex':
        this.vortex = 1.7
        this.p.immune = max(this.p.immune, 1.7)
        break
      case 'Drumstick':
        msg = ++a.food + '/5'
        if (a.food >= 5) {
          a.food = 0
          if (a.lives < 5) {
            a.lives++
            msg = '+1 life'
          } else {
            a.score += 1500
            msg = '+1500'
          }
        }
        break
      case 'Star':
        a.score += 350
        this.charge(3)
        msg = '+350'
        break
      default:
        a.weapon = type
        msg = a.gun + 'x ' + type
    }
    this.fx('pickup')
    this.popup(this.p, msg, colors[type])
    this.burst(this.p, colors[type])
  }
  private kill(e: Enemy) {
    const a = this.pilot
    a.kills++
    this.combo = this.chain ? min(5, this.combo + 1) : 1
    this.chain = 1.75
    const boss = e.kind === 'Boss'
    const pts = boss ? 5000 : e.kind === 'Gold' ? 800 : 100 * this.combo
    a.score += pts
    const interrupt = ['Part', 'Mine', 'Conductor', 'Sniper', 'Mother', 'Diver'].includes(e.kind)
    const value = (a.ship === 3 ? 1.5 : 1) * (interrupt ? 4 : 1.15)
    const charge = min(value, max(0, (a.ship === 3 ? 105 : 78) - this.killCharge))
    if (!this.blitz) this.killCharge += charge
    this.charge(boss ? 25 : charge)
    this.burst(e, e.kind === 'Gold' ? '#ffcd16' : '#60edff', boss ? 85 : 9)
    this.fx('pop')
    if (e.level === this.level) {
      const cleared = !this.enemies.some(
        (b) =>
          b !== e &&
          b.hp > 0 &&
          b.level === e.level &&
          b.group === e.group &&
          (e.marked ? b.marked : b.kind === 'Gold')
      )
      if (e.marked && cleared && !this.missedMark && a.gun < 15) {
        this.drop(e.x, e.y, 'Triple')
        this.drops[this.drops.length - 1].recovery = a.gun === 1
      }
      if (e.cargo) {
        this.drop(e.x, e.y, e.cargo)
        a.couriers = min(3, a.couriers + 1)
        if (a.couriers === 3) this.medals |= 1
      }
      if (e.kind === 'Gold' && cleared && e.level.stage === 'Golden rush' && !this.missedMark) {
        this.drop(e.x, e.y, 'Star')
        if (++this.routes[0] === 3) this.drop(e.x, e.y, this.reward())
      }
    }
    if (e.kind === 'Part') {
      this.popup(e, 'Disabled', '#7dffae')
      this.nextEgg = max(this.nextEgg, 0.8)
    }
    if (boss) {
      if (!this.hits && this.level.foe === 'Disco Duck') this.medals |= 2
      if (this.phase === 3 && this.phaseClean) this.medals |= 4
      this.p.immune = max(this.p.immune, 2)
      this.shake = 0.34
      for (const module of this.enemies) if (module.kind === 'Part') module.hp = 0
      this.slow = 0.9
    }
  }
  private hit(e: Enemy, amount: number) {
    if (e.hp <= 0) return
    if (!e.hit && e.kind !== 'Boss') this.fx('hit')
    if (e.kind === 'Boss') {
      const parts = this.enemies.filter((a) => a.kind === 'Part' && a.level === e.level && a.hp > 0).length
      // An exposed core rewards precision. Reduce the advantage of huge spreads.
      amount *= (1 - 0.12 * parts) * (this.pilot.gun >= 9 ? 0.74 : this.pilot.gun === 1 ? 1.85 : 1.28)
      this.charge(amount * 0.29)
    }
    if (e.cargo && this.enemies.some((a) => a.kind === 'Armor' && a.links?.includes(e.id) && a.hp > 0)) return
    e.hp -= amount
    e.hit = 0.075
    if (e.hp <= 0) this.kill(e)
  }
  private finish() {
    const a = this.pilot,
      perfect = this.hits === 0 && !['Treasure', 'Golden rush'].includes(this.level.stage)
    if (this.level.stage === 'Flock') a.recovery = a.gun === 1 ? min(2, a.recovery + 1) : 0
    if (perfect) a.perfect++
    if (this.boss) a.lives = min(5, a.lives + 1)
    const bonus = perfect ? 1500 : this.damageTaken === 0 ? 900 : 500
    a.score += bonus
    this.fx('clear')
    if (a.wave === (a.day ? 6 : lastWave)) {
      this.victoryTime = 3.5
      this.p.immune = this.victoryTime
      this.message(perfect ? 'Perfect wave!' : 'Wave clear!', 3.25, '+' + bonus + ' bonus')
      return
    }
    ++a.wave
    this.begin(bonus)
  }
  private fly(input: Input, dt: number) {
    const p = this.p,
      dir = input.target,
      edge = this.span * 0.5 - 13
    let x = input.dx,
      y = input.dy
    const speed = clamp(this.span * 0.68, 190, 306) * (this.pilot.ship === 2 ? 1.18 : 1) * dt
    if (dir) {
      x = clamp(dir.x, this.width / 2 - edge, this.width / 2 + edge) - p.x
      y = clamp(dir.y, this.top, this.bottom) - p.y
    }
    const ratio = dir ? min(1, speed / max(0.001, hypot(x, y))) : speed / max(1, hypot(x, y))
    p.x = clamp(p.x + x * ratio, this.width / 2 - edge, this.width / 2 + edge)
    p.y = clamp(p.y + y * ratio, this.top, this.bottom)
    p.tilt += (((x * ratio) / speed) * 0.21 - p.tilt) * dt * 13
    p.immune = max(0, p.immune - dt)
    p.reload -= dt
    if (p.reload <= 0 && this.canFire && !this.victoryTime && this.enemies.some(this.hasTarget)) this.fire()
  }
  private fire() {
    const { gun, weapon, ship } = this.pilot,
      over = this.blitz > 0,
      p = this.p
    p.reload = fireDelay[weapon] * (over ? 0.63 : 1) * (ship === 0 ? 0.9 : 1)
    const n = max(over ? 5 : gun, weapon === 'Shotgun' ? 5 : 1)
    const speed = max(335, this.height * 1.18) * (weapon === 'Laser' ? 1.6 : 1)
    const damage =
      (weapon === 'Shotgun'
        ? 2.3
        : weapon === 'Plasma'
          ? 1.85
          : weapon === 'Homing'
            ? 1.18
            : weapon === 'Laser'
              ? 0.92
              : 1) /
      (1 + (n - 1) * 0.075)
    const width = weapon === 'Shotgun' ? 0.68 : n === 1 ? 0 : min(0.61, 0.15 + n * 0.034)
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * width
      this.shots.push({
        x: p.x + a * 14,
        y: p.y - 8,
        vx: sin(a) * speed,
        vy: -cos(a) * speed,
        weapon,
        damage,
        hit: [],
        life: 1.6
      })
    }
    if (this.wing)
      for (const d of [-22, 22])
        this.shots.push({
          x: p.x + d,
          y: p.y,
          vx: 0,
          vy: -speed,
          weapon: 'Pulse',
          damage: 1,
          hit: [],
          life: 1.5
        })
    this.fx('fire')
  }
  private moveShot(a: Shot, dt: number) {
    if (a.weapon === 'Homing') {
      let closest = Infinity,
        target: Enemy | undefined
      for (const e of this.enemies)
        if (this.hasTarget(e) && e.y < a.y) {
          const d = distance(a, e)
          if (d < closest) {
            closest = d
            target = e
          }
        }
      if (target) a.vx += (clamp((target.x - a.x) * 9, -420, 420) - a.vx) * dt * 10
    }
    a.x += a.vx * dt
    a.y += a.vy * dt
    if (a.y < 0 || a.x < 0 || a.x > this.width || (a.life -= dt) <= 0) return false
    for (const e of this.enemies) {
      if (!this.hasTarget(e) || abs(a.x - e.x) > e.w + 1 || abs(a.y - e.y) > e.h + 4 || a.hit.includes(e.id))
        continue
      if (shielded(this, e) && abs(a.vx) < abs(a.vy) * 0.24) return false
      this.hit(e, a.damage)
      if (a.weapon === 'Laser') {
        a.hit.push(e.id)
        continue
      }
      if (a.weapon === 'Plasma' || a.weapon === 'Tesla') {
        const chain = a.weapon === 'Tesla'
        if (!chain) this.burst(a, colors.Plasma, 6)
        let count = 0
        for (const b of this.enemies) {
          if (e === b || !this.hasTarget(b) || shielded(this, b) || distance(b, e) > (chain ? 7800 : 1550))
            continue
          if (chain) this.arcs.push({ a: e, b, life: 0.13 })
          this.hit(b, a.damage * 0.68)
          if (++count === 3) break
        }
      }
      return false
    }
    return true
  }
  tick(input: Input, dt = STEP) {
    if (this.state !== 'flying') return
    if (this.defeatTime) {
      // Stop combat and the run clock immediately. Keep the final explosion on the simulation clock.
      const before = this.defeatTime
      this.defeatTime += dt
      this.shake = max(0, this.shake - dt)
      this.hurt = max(0, this.hurt - dt)
      this.moveParticles(dt)
      for (const cue of [0.6, 0.84, 1.08]) if (before < cue && this.defeatTime >= cue) this.fx('duck')
      if (this.defeatTime >= 1.85) {
        this.state = 'dead'
        this.fx('end')
      }
      return
    }
    const a = this.pilot
    a.time += dt
    const elapsed = dt
    this.slow = max(0, this.slow - dt)
    if (this.slow > 0) dt *= 0.45
    this.age += dt
    for (const key of [
      'bannerTime',
      'shake',
      'hurt',
      'ring',
      'blitz',
      'chain',
      'wing',
      'freeze',
      'magnet',
      'vortex'
    ] as const)
      this[key] = max(0, this[key] - dt)
    if (!this.chain) this.combo = 0
    this.fly(input, dt)
    const world = dt * (this.freeze ? 0.28 : 1)
    if (!this.victoryTime) direct(this, world, elapsed)
    for (const e of this.enemies) {
      if (
        this.vortex &&
        e.kind !== 'Boss' &&
        e.kind !== 'Part' &&
        this.hasTarget(e) &&
        e.level.stage !== 'Asteroids' &&
        distance(e, this.p) < 150 ** 2
      ) {
        approach(e, this.p.x, this.p.y, 300 * dt)
        e.rejoining = true
        this.hit(e, dt * 14)
      } else {
        moveEnemy(this, e, e.kind === 'Boss' || e.kind === 'Part' ? dt : world)
        if (e.hp <= 0 && e.level === this.level && (e.marked || e.kind === 'Gold')) this.missedMark = true
      }
    }
    const chief = this.boss ? this.enemies[0] : undefined
    compact(this.shots, (b) => this.moveShot(b, dt))
    compact(this.enemies, (e) => {
      if (e.hp <= 0) return false
      if (abs(e.x - this.p.x) < e.w + 5 && abs(e.y - this.p.y) < e.h + 5) this.damage()
      return true
    })
    compact(this.eggs, (b) => {
      b.x += b.vx * world
      b.y += b.vy * world
      if (b.bounce && (b.x < 5 || b.x > this.width - 5)) {
        b.vx *= -1
        b.bounce = false
        b.x = clamp(b.x, 5, this.width - 5)
      }
      b.angle += world * 3
      const d = distance(b, this.p)
      if (this.vortex && d < 160 ** 2) {
        this.burst(b, colors.Vortex, 4)
        return false
      }
      if (d < 100) {
        this.damage()
        return false
      }
      if (!b.near && b.y > this.p.y + 3 && d < 18 ** 2 && !this.p.immune) {
        b.near = true
        a.near++
        a.score += 125
        this.charge(8)
        this.popup(this.p, 'Close!', '#70ffff')
      }
      return b.x > -7 && b.x < this.width + 7 && b.y < this.height + 8
    })
    compact(this.beams, (b) => {
      b.age += world
      if (b.age > 0.9) {
        b.angle += b.spin * world
        if (abs(b.x + (this.p.y - 30) * Math.tan(b.angle) - this.p.x) < 9) this.damage()
      }
      return b.age < 1.65
    })
    if (a.lives <= 0) return
    const complete = this.boss ? chief?.kind === 'Boss' && chief.hp <= 0 : this.age >= this.level.duration
    if (!this.victoryTime && complete) this.finish()
    compact(this.drops, (d) => {
      if (d.recovery) approach(d, this.p.x, d.y, 110 * dt)
      if ((this.magnet && !weapons.some((w) => w === d.type) && d.route === undefined) || this.victoryTime) {
        approach(d, this.p.x, this.p.y, max(420, this.height) * dt)
      } else d.y += d.vy * dt
      const diff = distance(d, this.p)
      if (diff < (a.ship === 2 ? 28 : 20) ** 2) {
        this.collect(d.type)
        if (d.route !== undefined && this.level.stage === 'Treasure' && ++this.routes[d.route] === 4) {
          a.score += 750
          this.popup(this.p, 'Path clear', '#ffdf46')
          if (d.route === 2) this.drop(this.width / 2, 36, this.reward())
        }
        return false
      }
      return d.y < this.height + 10
    })
    compact(this.points, (b) => {
      b.y -= dt * 21
      return (b.life -= dt) > 0
    })
    this.moveParticles(dt)
    compact(this.arcs, (b) => (b.life -= dt) > 0)
    if (this.victoryTime && (this.victoryTime -= dt) <= 0) this.state = 'won'
  }
  private moveParticles(dt: number) {
    compact(this.particles, (b) => {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy += dt * 84
      return (b.life -= dt) > 0
    })
  }
}
