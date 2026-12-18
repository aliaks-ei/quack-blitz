import {
  levelInfo,
  clamp,
  colors,
  guns,
  lastWave,
  durations,
  milestone,
  tips,
  weapons,
  type Checkpoint,
  type Drop,
  type Level
} from './content'
import {
  sweep,
  type Impact,
  type Cause,
  type Entity,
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
import { isDuck, direct, moveEnemy, spawn } from './director'
import { fire, moveShot, incoming, beamX, hull, eggPass } from './combat'
import { dailyRule } from './content'
import { gate, guarded, partBroken, force } from './finales'

const { max, min, hypot, cos, sin, abs } = Math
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
  goldClearTime = 0
  routes = [0, 0, 0]
  previous?: Level
  get beforeBoss() {
    return !this.boss && this.level.local === (this.pilot.day ? 5 : 11)
  }
  bossDelay = 0
  get clearing() {
    return this.beforeBoss && this.age >= this.level.duration
  }
  get rule() {
    return dailyRule(this.pilot.day)
  }
  get alternate() {
    if (this.rule === 'Permanent Ricochet') return undefined
    return this.pilot.weapon === 'Pulse' ? this.pilot.reserve : 'Pulse'
  }
  skipEnding() {
    if (!this.finale) return
    // Record a normal terminal tick even if the player skips the celebration.
    if (this.recording) {
      this.recording.action('skip')
      this.victoryTime = STEP
      this.tick({ dx: 0, dy: 0, target: null })
      this.recording.after()
    } else this.state = 'won'
  }
  recording?: import('./replay').Recorder
  trackGhost?: Float32Array
  hideGhost = false
  swapWeapon() {
    this.recording?.action('swap')
    const next = this.alternate
    if (!next || this.defeatTime || this.victoryTime) return
    const a = this.pilot
    if (a.weapon === 'Laser') this.stopLaser()
    if (a.weapon === 'Pulse') delete a.reserve
    else a.reserve = a.weapon
    a.weapon = next
    this.signal?.('weapon_swap', { gun: next })
    this.fx('pickup')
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
  get practice() {
    return this.mode === 'practice' || this.mode === 'boss'
  }
  traits = new Set<number>()
  choosing = false
  activations = 0
  helperTick = 0
  get lastStand() {
    return this.traits.has(2) && this.pilot.lives === 1
  }
  choose(index: number) {
    if (!this.choosing || this.traits.has(index) || ![-1, 0, 1, 2].includes(index)) return
    if (index >= 0) this.traits.add(index)
    this.choosing = false
    ++this.pilot.wave
    this.begin()
  }
  rush: number[] = []
  beaten = 0
  assisted = false
  get variableSpeed() {
    return this.practice || this.mode === 'campaign'
  }
  get career() {
    return this.mode === 'campaign' || this.mode === 'daily'
  }
  entrySpent = false
  signal?: (name: import('../events').Signal, fields?: Record<string, string | number>) => void
  device = 'unknown'
  priorBest = 0
  lethal?: Readonly<{ kind: Cause; id: number; part?: number; wave: number; tick: number }>
  get cause() {
    const hit = this.lethal
    if (!hit) return 'Ship lost'
    return {
      egg:
        hit.part === 1
          ? 'An egg clipped your left wing'
          : hit.part === 2
            ? 'An egg clipped your right wing'
            : 'Hit by an egg',
      rock: 'Hit an asteroid',
      bolt: 'Hit by a bolt',
      mine: 'Hit a mine',
      beam: 'Caught in a beam',
      body: 'Collided with a foe',
      shard: 'Hit by a shard'
    }[hit.kind]
  }
  lastHit?: { kind: Cause; id: number; part?: number }
  eggWing = 3.6
  passTrace?: (id: number, event: 'candidate' | 'contact' | 'reward', part: number) => void
  get opening() {
    return this.mode === 'campaign' && !this.lesson && this.level.galaxy === 0
  }
  arrowOffers = 0
  caughtArrow = false
  spent = false
  starter = false
  flybyFired = false
  get previewKing() {
    return this.opening && this.pilot.wave === 3 && this.age >= 8 && this.age < 14
  }
  lesson = 0
  lessonTime = 0
  upgradeTime = 0
  previousTilt = 0
  wingHit = 0
  wingFlash = 0
  victoryTime = 0
  get finale() {
    return (
      this.victoryTime > 0 &&
      !this.pilot.day &&
      !this.practice &&
      this.mode !== 'rush' &&
      this.mode !== 'weekly'
    )
  }
  defeatTime = 0
  compactBanner = false
  banner = ''
  sub = ''
  bannerTime = 0
  slow = 0
  bubble = 0
  boost = 0
  halo = 0
  sparks = 0
  hold = 0
  lane = 0
  bank = 1
  blink = 0
  glide = 0
  direction = 0
  cooldown = 0
  flare = 0
  muzzle = 0
  restored = 0
  // Brief visual poses for one-hit kills. They never participate in combat.
  koPoses: Enemy[] = []
  tickId = 0
  impacts: Impact[] = []
  pending: Loot[] = []
  lastPilot = { x: 0, y: 0 }
  ghost = { x: 0, y: 0 }
  origin = { x: 0, y: 0 }
  copies: Hazard[] = []
  echoes: Beam[] = []
  lit = false
  window = 0
  locked = 0
  warn = 0
  gap = 0
  previousGap = 0
  polarity = 1
  beat = 0
  trace?: (event: 'born' | 'end', entity: Entity) => void
  onMagnet: () => void = () => {}
  get timers() {
    return {
      Shield: Number(this.pilot.shield),
      Wingmen: this.wing,
      Freeze: this.freeze,
      Bubble: this.bubble,
      Afterburner: this.boost,
      Magnet: this.magnet
    }
  }
  get tier() {
    return guns.indexOf(this.pilot.gun) + 1
  }
  get haloReady() {
    return this.pilot.ship === 1 && !this.halo
  }
  get radius() {
    return (
      hypot(max(this.origin.x, this.width - this.origin.x), max(this.origin.y, this.height - this.origin.y)) *
      (1 - this.ring / 0.62)
    )
  }
  track(e: Entity) {
    if (e.wave !== undefined) return
    e.id ??= ++this.serial
    e.wave = this.pilot.wave
    e.source ??= 'arena'
    this.trace?.('born', e)
  }
  end(e: Entity, reason: Entity['end']) {
    e.end = reason
    this.trace?.('end', e)
  }
  impact(
    source: number,
    target: number,
    kind: Impact['kind'],
    at: Point,
    v: Point,
    outcome: Impact['outcome'],
    damage: number
  ) {
    const norm = hypot(v.x, v.y) || 1
    this.impacts.push({
      source,
      target,
      kind,
      x: at.x,
      y: at.y,
      dx: v.x / norm,
      dy: v.y / norm,
      outcome,
      damage,
      tick: this.tickId,
      life: 0.16
    })
  }
  award(n: number, source: 'play' | 'wave' | 'clear' = 'play') {
    if (this.rule === 'Blitz-only scoring' && (source === 'wave' || (!this.blitz && source !== 'clear')))
      return
    const a = this.pilot
    if (!a.lives || this.defeatTime) return
    const earned = Math.floor((a.score + n) / milestone) - Math.floor(a.score / milestone)
    a.score += n
    if (earned && a.lives < 5) {
      const gain = min(5 - a.lives, earned)
      a.lives += gain
      this.restored = 0.7
      this.fx('heart')
      this.popup(this.p, '+' + gain + (gain === 1 ? ' heart' : ' hearts'), '#ff789a')
    }
  }
  seed = 1
  checkpoint: Checkpoint
  fx: (name: string) => void = () => {}
  onWave: () => void = () => {}
  constructor(
    start: Checkpoint,
    public width: number,
    public height: number,
    public mode: import('./content').Mode = start.day ? 'daily' : 'campaign',
    spent = false,
    public challengeSeed = 0
  ) {
    this.spent = spent
    this.feathers = mode === 'feathers'
    this.pilot = { ...start }
    if (this.rule === 'Permanent Ricochet') {
      this.pilot.weapon = 'Ricochet'
      delete this.pilot.reserve
    }
    this.checkpoint = { ...start }
    this.lane = this.p.x = width / 2
    this.p.y = min(height - 50, this.bottom)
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
    return max(this.boss && this.level.galaxy === 9 ? min(200, this.height * 0.66) : 153, this.height * 0.48)
  }
  get bottom() {
    // Portrait controls take 30 units. Leave room for the ship and shield above them.
    return this.height - (this.width <= this.height ? 58 : 35)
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
    this.recording?.action('resize', w, h)
    this.trackGhost = undefined
    const center = this.width / 2,
      f = min(w - 12, 480) / this.span
    const map = (n: number) => w / 2 + (n - center) * f
    for (const a of [
      this.p,
      ...this.enemies,
      ...this.shots,
      ...this.eggs,
      ...this.drops,
      ...this.pending,
      ...this.copies,
      ...this.impacts,
      ...this.koPoses,
      this.ghost,
      this.origin,
      this.lastPilot,
      ...this.points,
      ...this.particles
    ]) {
      a.x = map(a.x)
      a.y *= h / this.height
    }
    for (const egg of this.eggs) {
      if (egg.closest) {
        egg.closest.x = map(egg.closest.x)
        egg.closest.y *= h / this.height
      }
      egg.vx *= f
      egg.vy *= h / this.height
    }
    for (const drop of [...this.drops, ...this.pending]) {
      drop.vy *= h / this.height
      if (drop.driftY) drop.driftY *= h / this.height
      if (drop.driftX) drop.driftX *= f
    }
    for (const e of this.enemies) {
      // Formation coordinates use fixed row spacing. Rejoin instead of
      // snapping to the new row after an orientation change.
      if (e.age > 0) e.rejoining = true
      e.target = map(e.target)
      e.spawnX = map(e.spawnX)
      e.spawnY *= h / this.height
    }
    for (const b of [...this.beams, ...this.echoes]) {
      b.x = map(b.x)
      if (b.y) b.y *= h / this.height
    }
    for (const e of this.enemies) {
      e.prev = { x: e.x, y: e.y }
      if (e.level.galaxy === 9 && (e.kind === 'Boss' || e.role === 'seal')) {
        e.w *= f
        e.h *= f
      }
    }
    for (const obj of [...this.shots, ...this.drops, ...this.eggs, ...this.beams]) {
      if (obj.prev) obj.prev = { x: obj.x, y: obj.y ?? 30 }
    }
    for (const b of [...this.beams, ...this.echoes]) {
      if (b.radius) b.radius *= f
      if (b.vx) b.vx *= f
    }
    for (const shot of this.shots) {
      shot.vx *= f
      shot.vy *= h / this.height
      if (shot.beam) shot.beam *= h / this.height
    }
    this.lane = map(this.lane)
    this.gap = map(this.gap)
    this.previousGap = map(this.previousGap)
    this.width = w
    this.height = h
  }
  private begin(bonus = 0) {
    const afterBoss = this.boss
    const a = this.pilot
    this.bossDelay = 0
    let slot = 0
    for (const e of this.enemies) {
      if (!isDuck(e)) continue
      e.slot = slot++
      e.rejoining = true
      e.marked = false
      e.cool = Infinity
      if (e.kind !== 'Armor') e.links = undefined
    }
    this.previous = this.level
    this.level = levelInfo(a.wave, a.day)
    this.hits = this.killCharge = this.lastSize = this.lastSpawn = 0
    this.previewRock = this.missedMark = this.sentCourier = this.utilitySent = false
    this.goldClearTime = 0
    this.routes = [0, 0, 0]
    this.phaseClean = true
    if (this.level.local === 1 && bonus) {
      a.couriers = 0
      a.magnetUsed = false
    }
    this.warn = this.window = this.locked = this.beat = 0
    this.polarity = 1
    this.previousGap = this.gap = this.width / 2
    this.seed = (this.challengeSeed || a.day || 173) * 397 + a.wave * 1733
    if (this.level.local === 1 || this.boss) a.shield = true
    this.entrySpent = this.spent
    this.checkpoint = { ...a }
    this.age = this.damageTaken = this.squads = this.attack = 0
    this.phase = 1
    const { stage, foe, name, local } = this.level
    const ordinary = stage === 'Flock' && local !== 1
    this.nextSpawn = afterBoss && bonus ? 1.8 : this.boss ? 0 : bonus ? 0.08 : 0.35
    this.nextEgg = this.opening && a.wave === 1 ? 19 : this.boss ? 2.45 : this.nextSpawn + 1.25
    const title = this.boss ? foe : stage === 'Flock' ? (local === 1 ? name : 'Wave ' + a.wave) : stage
    const reward =
      this.rule === 'Blitz-only scoring'
        ? 'Wave clear'
        : bonus === 1500
          ? 'Perfect! +1,500'
          : bonus === 900
            ? 'No lives lost +900'
            : '+500'
    const hint = tips[stage] || (a.wave === 1 ? 'Move to dodge · auto fire' : title === name ? '' : name)
    if (bonus && ordinary) this.message(title, 1.2, reward, true)
    else this.message(title, 1.65, bonus ? reward + ' · ' + hint : hint, !!bonus)
    this.signal?.('wave_enter')
    this.onWave()
  }
  message(title: string, duration: number, sub = '', compact = false) {
    this.compactBanner = compact
    this.banner = title
    this.sub = sub
    this.bannerTime = duration
  }
  popup(p: Point, label: string, color = '#ffffff') {
    if (label.includes('Lv ')) {
      this.upgradeTime = 1.3
      return
    }
    if (label === '+350') {
      const group = this.points.find(
        (point) =>
          point.color === color &&
          point.life > 0.6 &&
          /^\+\d+$/.test(point.label) &&
          Number(point.label) % 350 === 0 &&
          distance(point, p) < 70 ** 2
      )
      if (group) {
        group.label = '+' + (Number(group.label) + 350)
        group.life = 0.85
        return
      }
    }
    if (this.points.length < 8)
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
  feathers = false
  featherHits = new Map<number, number>()
  featherKills = 0
  streak?: Point & { tick: number; gain: number; spark: boolean }
  private lastCue = -10
  private skimCharging = false
  skim(at: Point) {
    this.skimCharging = true
    const before = this.pilot.charge
    this.charge(8)
    const spark = this.pilot.ship === 3 && !this.blitz && ++this.sparks === 3
    if (spark) {
      this.sparks = 0
      this.charge(25)
      this.flare = 0.3
    }
    this.skimCharging = false
    if (this.chain > 0) this.chain = 1.75
    if (this.tickId - this.lastCue >= 6) {
      this.fx('skim')
      this.lastCue = this.tickId
    }
    const prior = this.streak && this.tickId - this.streak.tick <= 9 ? this.streak : undefined
    const gain = this.pilot.charge - before + (prior?.gain ?? 0)
    this.streak = { x: at.x, y: at.y, tick: this.tickId, gain, spark: spark || !!prior?.spark }
    const label =
      (this.streak.spark ? 'Spark! ' : '') +
      (gain > 0 ? '+' + (+gain.toFixed(2) || '<0.01') + ' Blitz' : 'Close!')
    const old = prior && this.points.find((p) => p.color === '#70ffff')
    if (old) {
      old.label = label
      old.life = 0.85
    } else this.popup(this.p, label, '#70ffff')
  }
  charge(n: number) {
    if (this.pilot.charge >= 100 || this.blitz > 0) return
    this.pilot.charge = min(100, this.pilot.charge + n * (this.traits.has(1) ? 0.8 : 1))
    if (this.pilot.charge === 100) {
      this.signal?.('blitz_ready')
      this.fx('ready')
      if (!this.skimCharging && !this.lesson) this.popup(this.p, 'Blitz ready', '#ffdf46')
    }
  }
  activate() {
    this.recording?.action('blitz')
    if ((this.lesson && this.lesson !== 6) || !this.canBlitz || this.state !== 'flying' || this.blitz > 0)
      return
    if (this.pilot.charge < 100) {
      if (!this.points.some((p) => p.label === 'Charging')) this.popup(this.p, 'Charging')
      return
    }
    if (this.lesson === 6) {
      this.lesson = 7
      this.lessonTime = 0
    }
    this.pilot.charge = 0
    this.spent = true
    this.phaseClean = false
    this.blitz = this.traits.has(1) ? 4.2 : 3.2
    this.ring = 0.62
    this.shake = 0.12
    this.fx('blitz')
    this.p.immune = max(this.p.immune, 1)
    const points = this.eggs.filter((e) => !e.kind || e.kind === 'egg').length * 50
    this.signal?.('blitz_used', { eggs: points / 50 })
    if (!this.lesson) this.award(points, 'clear')
    if (points) this.popup(this.p, '+' + points, '#ffe97c')
    this.origin = { x: this.p.x, y: this.p.y }
    for (const e of [...this.eggs, ...this.beams]) this.track(e)
    for (const egg of this.eggs) egg.pass = 'void'
    for (const egg of this.eggs) this.track(egg)
    if (this.traits.has(0)) {
      this.activations++
      let stars = 0
      for (const egg of this.eggs) {
        if (egg.kind && egg.kind !== 'egg') continue
        let hash = Math.imul(this.activations, 2654435761) ^ egg.id! ^ this.pilot.wave
        hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
        hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
        if ((hash >>> 0) / 4294967296 < 0.15) {
          this.drop(egg.x, egg.y, 'Star', { source: 'Scrambled' })
          if (++stars === 3) break
        }
      }
    }
    if (this.feathers && !this.boss) {
      this.featherHits.clear()
      const order = (p: Point) => (a: Point & Entity, b: Point & Entity) =>
        distance(a, p) - distance(b, p) || a.id! - b.id!
      const eggs = this.eggs
        .filter((e) => !e.kind || e.kind === 'egg')
        .sort(order(this.p))
        .slice(0, 12)
      const claimed = new Map<number, number>()
      for (const e of eggs) {
        const target = this.enemies
          .filter(
            (t) =>
              t.kind === 'Duck' &&
              this.hasTarget(t) &&
              distance(e, t) <= 96 ** 2 &&
              (claimed.get(t.id) ?? 0) < 2
          )
          .sort(order(e))[0]
        if (target) claimed.set(target.id, (claimed.get(target.id) ?? 0) + 1)
        this.shots.push({
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          source: 'Feather',
          seek: target?.id,
          weapon: 'Pulse',
          life: 0.45,
          damage: 1,
          hit: []
        })
      }
    }
    this.copies = this.eggs.splice(0)
    this.echoes = this.beams.splice(0)
    this.lit = false
    for (const b of [...this.copies, ...this.echoes]) this.end(b, 'transformed')
  }
  damage(kind: Cause = 'body', at: Point = this.p, id = 0, v: Point = { x: 0, y: 1 }, part?: number) {
    const a = this.pilot
    if (this.defeatTime || this.state !== 'flying' || this.victoryTime) return
    if (this.p.immune > 0) {
      if (['egg', 'bolt', 'mine', 'shard'].includes(kind)) this.impact(id, 0, kind, at, v, 'absorbed', 0)
      return
    }
    if (abs(at.x - this.p.x) > 7) {
      this.wingHit = Math.sign(at.x - this.p.x)
      this.wingFlash = 0.18
    }
    const block = () => {
      this.fx('block')
      this.impact(id, 0, kind, at, v, 'blocked', 0)
      this.burst(at, colors.Shield, 6)
    }
    if (kind === 'egg') {
      if (this.bubble) {
        block()
        return
      }
      if (this.haloReady && at.y <= this.p.y && v.y > 0) {
        this.halo = 8
        this.flare = 0.24
        block()
        this.shots.push({
          x: at.x,
          y: at.y,
          vx: 0,
          vy: -max(350, this.height),
          weapon: 'Pulse',
          life: 1.6,
          damage: 3,
          hit: [],
          source: 'Halo'
        })
        return
      }
    }
    this.sparks = 0
    if (a.ship === 1) this.halo = 8
    this.phaseClean = false
    this.lastHit = { kind, id, part }
    this.hits++
    this.p.immune = 2.1
    this.shake = 0.28
    if (a.shield) {
      a.shield = false
      block()
      this.popup(this.p, 'Shield lost', colors.Shield)
      return
    }
    this.impact(id, 0, kind, at, v, a.lives === 1 ? 'destroyed' : 'damaged', 1)
    this.fx(kind)
    this.fx('hurt')
    this.burst(this.p, '#ff5533', 24)
    this.damageTaken++
    this.chain = this.combo = 0
    this.hurt = 0.32
    if (a.gun > 1) {
      a.gun = guns[guns.indexOf(a.gun) - 1]
      this.popup(this.p, 'Lv ' + this.tier, '#ff8899')
    }
    if (--a.lives <= 0) {
      this.lethal = Object.freeze({ kind, id, part, wave: a.wave, tick: this.tickId })
      this.stopLaser()
      for (const egg of this.eggs) egg.pass = 'void'
      this.defeatTime = STEP
      this.onWave()
      this.bannerTime = this.ring = 0
      this.points.length = 0
      this.upgradeTime = 0
      this.burst(this.p, '#ffdc69', 32)
    }
  }
  private stopLaser() {
    const index = this.shots.findIndex((s) => s.weapon === 'Laser')
    if (index < 0) return
    this.end(this.shots.splice(index, 1)[0], 'expired')
    this.fx('release')
  }
  reward(): Drop {
    if (
      !this.pilot.magnetUsed &&
      !this.magnet &&
      !this.drops.some((d) => d.type === 'Magnet') &&
      this.rand() < 0.04
    ) {
      this.pilot.magnetUsed = this.checkpoint.magnetUsed = true
      this.onMagnet()
      return 'Magnet'
    }
    const pool: [Drop, number, number | boolean][] = [
      ['Shield', 24, this.pilot.shield],
      ['Wingmen', 20, this.wing],
      ['Freeze', 18, this.freeze],
      ['Bubble', 16, this.bubble],
      ['Afterburner', 18, this.boost]
    ]
    const options = pool.filter((x) => !x[2])
    let roll = this.rand() * options.reduce((n, x) => n + x[1], 0)
    for (const [name, weight] of options) if ((roll -= weight) < 0) return name
    return 'Star'
  }
  drop(x: number, y: number, type: Drop, extra: Partial<Pick<Loot, 'route' | 'recovery' | 'source'>> = {}) {
    if (this.opening && this.pilot.wave === 1 && type === 'Power Up') this.arrowOffers++
    if (this.rule === 'Permanent Ricochet' && ['Laser', 'Homing', 'Ricochet', 'Tesla'].includes(type))
      type = 'Power Up'
    const item: Loot = {
      x,
      y,
      type,
      vy: this.height * (type === 'Star' ? 0.32 : 0.227),
      wave: this.pilot.wave,
      id: ++this.serial,
      source: y < 0 ? 'edge' : 'release',
      ...extra
    }
    if (this.drops.length >= 24) {
      this.pending.push(item)
      return
    }
    this.trace?.('born', item)
    this.drops.push(item)
    return item
  }
  collect(type: Drop) {
    if (this.rule === 'Permanent Ricochet' && ['Laser', 'Homing', 'Ricochet', 'Tesla'].includes(type))
      type = 'Power Up'
    const a = this.pilot
    if (['Laser', 'Homing', 'Ricochet', 'Tesla'].includes(type)) this.signal?.('special_taken', { gun: type })
    let msg: string = type
    switch (type) {
      case 'Power Up':
        this.caughtArrow = true
        this.signal?.('first_power')
        if (a.gun === 15) {
          this.award(1000)
          msg = '+1000'
        } else {
          a.recovery = 0
          a.gun = guns[guns.indexOf(a.gun) + 1]
          msg = a.weapon + ' Lv ' + this.tier
        }
        break
      case 'Shield':
        if (a.shield) {
          this.award(500)
          msg = '+500'
        }
        a.shield = true
        break
      case 'Magnet':
        if (this.magnet) {
          this.award(500)
          msg = '+500'
        } else this.magnet = durations.Magnet
        break
      case 'Freeze':
        this.freeze = durations.Freeze
        break
      case 'Wingmen':
        this.wing = durations.Wingmen
        break
      case 'Bubble':
        this.bubble = durations.Bubble
        break
      case 'Afterburner':
        this.boost = durations.Afterburner
        break
      case 'Star':
        this.award(350)
        this.charge(3)
        msg = '+350'
        break
      default:
        if (type !== a.weapon) {
          if (a.weapon === 'Laser') this.stopLaser()
          if (a.weapon === 'Laser' || type === 'Laser') this.p.reload = 0
        }
        if (type !== 'Pulse') delete a.reserve
        a.weapon = type
        msg = type + ' Lv ' + this.tier
    }
    this.fx('pickup')
    this.popup(this.p, msg, colors[type])
    this.burst(this.p, colors[type])
  }
  private kill(e: Enemy, at: Point) {
    const a = this.pilot
    e.end = 'destroyed'
    if (isDuck(e) && this.koPoses.length < 24) {
      e.snap = 0.16
      this.koPoses.push(e)
    }
    a.kills++
    this.combo = this.chain ? min(5, this.combo + 1) : 1
    this.chain = 1.75
    const boss = e.kind === 'Boss'
    const pts = boss ? 5000 : e.kind === 'Gold' ? 800 : 100 * this.combo
    this.award(pts)
    const interrupt = ['Part', 'Mine', 'Conductor', 'Sniper', 'Mother', 'Diver'].includes(e.kind)
    const value = interrupt ? 4 : 1.15
    const charge = min(value, max(0, 78 - this.killCharge))
    if (!this.blitz) this.killCharge += charge
    this.charge(boss ? 25 : charge)
    this.burst(e, e.kind === 'Gold' ? '#ffcd16' : '#60edff', boss ? 85 : 9)
    this.fx('pop')
    if (e.cargo) this.drop(at.x, at.y, e.cargo)
    if (e.level === this.level) {
      const cleared = !this.enemies.some(
        (b) =>
          b !== e &&
          b.hp > 0 &&
          b.level === e.level &&
          b.group === e.group &&
          (e.marked ? b.marked : b.kind === 'Gold')
      )
      if (
        !(this.opening && a.wave === 1 && this.arrowOffers) &&
        e.marked &&
        cleared &&
        !this.missedMark &&
        a.gun < 15
      ) {
        this.drop(at.x, at.y, 'Power Up', { recovery: a.gun === 1, source: String(e.id) })
      }
      if (e.cargo) {
        a.couriers = min(3, a.couriers + 1)
        if (a.couriers === 3) this.medals |= 1
      }
      if (e.kind === 'Gold' && cleared && e.level.stage === 'Golden rush' && !this.missedMark) {
        this.drop(at.x, at.y, 'Star')
        if (++this.routes[0] === 3) this.drop(at.x, at.y, this.reward())
      }
    }
    if (e.kind === 'Part') {
      partBroken(this, e)
      this.popup(e, 'Disabled', '#7dffae')
      this.nextEgg = max(this.nextEgg, 0.8)
    }
    if (boss) {
      if (!this.hits && this.level.foe === 'Disco Duck') this.medals |= 2
      if (this.phase === (this.level.galaxy === 9 ? 4 : 2) && this.phaseClean) this.medals |= 4
      this.p.immune = max(this.p.immune, 2)
      this.shake = 0.34
      for (const module of this.enemies)
        if (module.kind === 'Part') {
          module.hp = 0
          module.end = 'destroyed'
          this.burst(module, this.level.color)
        }
      this.slow = 0.9
    }
  }
  hit(e: Enemy, amount: number, at: Point) {
    if (e.hp <= 0) return
    if (e.kind === 'Boss') {
      if (guarded(this, e)) return
      const floor = gate(this) * e.max
      const exposure =
        this.level.galaxy === 9 && this.phase === 4
          ? 3.5
          : this.level.galaxy === 8
            ? 1.31
            : this.level.galaxy === 3
              ? 1.32
              : this.level.galaxy === 5 && this.span > 335
                ? 1.82
                : this.level.galaxy === 4 && this.window
                  ? 1.55
                  : 1
      amount = min(
        amount * exposure * (this.tier === 1 ? 1.6 : this.tier < 4 ? 1.18 : 0.82),
        max(0, e.hp - floor)
      )
      this.charge(amount * 0.29)
    }
    e.hp -= amount
    e.hit = 0.075
    if (!e.snap || e.snap <= 0.04) e.snap = e.kind === 'Boss' ? 0.23 : 0.16
    if (e.hp < 1e-7) this.kill(e, at)
  }
  private finish() {
    const a = this.pilot,
      perfect = this.hits === 0 && !['Treasure', 'Golden rush'].includes(this.level.stage)
    if (this.level.stage === 'Flock') a.recovery = a.gun === 1 ? min(2, a.recovery + 1) : 0
    if (perfect) a.perfect++
    const bonus = perfect ? 1500 : this.damageTaken === 0 ? 900 : 500
    this.award(bonus, 'wave')
    this.fx('clear')
    if (this.mode === 'rush') {
      const wave = this.rush[++this.beaten]
      this.enemies = []
      this.eggs = []
      this.shots = []
      this.drops = []
      this.pending = []
      this.beams = []
      this.points = []
      this.koPoses = []
      this.impacts = []
      this.particles = []
      this.copies = []
      this.echoes = []
      this.blitz =
        this.bubble =
        this.boost =
        this.freeze =
        this.wing =
        this.magnet =
        this.slow =
        this.ring =
          0
      this.halo =
        this.sparks =
        this.cooldown =
        this.hold =
        this.glide =
        this.blink =
        this.combo =
        this.chain =
          0
      this.hurt =
        this.shake =
        this.flare =
        this.wingFlash =
        this.upgradeTime =
        this.muzzle =
        this.direction =
          0
      this.bank = 1
      Object.assign(this.p, { immune: 1.75, reload: 0, tilt: 0, x: this.width / 2, y: this.bottom })
      if (!wave) {
        this.victoryTime = 2
        this.message('Rush clear!', 2)
        return
      }
      a.wave = wave
      this.begin()
      this.nextSpawn = 1.5
      this.nextEgg += 1.5
      this.message(this.level.foe, 1.5, 'Boss ' + (this.beaten + 1) + ' of ' + this.rush.length)
      return
    }
    if (this.mode === 'weekly' && this.boss) {
      this.victoryTime = 2
      this.p.immune = 2
      return
    }
    if ((this.practice && this.boss) || a.wave === (a.day ? 6 : lastWave)) {
      for (const egg of this.eggs) egg.pass = 'void'
      if (!a.day && !this.practice) {
        for (const drop of [...this.drops, ...this.pending]) {
          this.collect(drop.type)
          this.end(drop, 'collected')
        }
        this.drops.length = this.pending.length = 0
        this.eggs.length = this.beams.length = this.shots.length = 0
        this.victoryTime = 7
        this.onWave()
        return
      }
      this.victoryTime = 3.5
      this.p.immune = this.victoryTime
      this.message(perfect ? 'Perfect wave!' : 'Wave clear!', 3.25, '+' + bonus + ' bonus')
      return
    }
    if (this.mode === 'upgrades' && this.boss && a.wave <= 36) {
      this.choosing = true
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
    const speed =
      clamp(this.span * 0.68, 190, 306) * (1 + clamp(min(this.boost, 4 - this.boost) / 0.15, 0, 1)) * dt
    if (dir) {
      x = clamp(dir.x, this.width / 2 - edge, this.width / 2 + edge) - p.x
      y = clamp(dir.y, this.top, this.bottom) - p.y
    }
    const ratio = dir ? min(1, speed / max(0.001, hypot(x, y))) : speed / max(1, hypot(x, y))
    this.previousTilt = p.tilt
    this.lastPilot = { x: p.x, y: p.y }
    const sign = Math.sign(x)
    if (this.pilot.ship === 2) {
      if (sign && (!dir || abs(x) > 7)) {
        if (sign !== this.direction) {
          if (!this.cooldown && this.glide >= 0.4 - 1e-8) {
            this.ghost = { x: p.x, y: p.y }
            const stop = clamp(p.x + sign * 60, this.width / 2 - edge, this.width / 2 + edge)
            for (let i = 1; i <= 60; i++) {
              const nx = p.x + sign
              if (
                (nx - stop) * sign > 0 ||
                this.enemies.some(
                  (e) => e.kind === 'Rock' && abs(nx - e.x) < e.w + 15 && abs(p.y - e.y) < e.h + 7
                ) ||
                this.beams.some((b) => abs(nx - beamX(b, p.y)) < (b.radius ?? 4) + 15)
              )
                break
              p.x = nx
            }
            this.blink = 0.1
            this.cooldown = 3
            this.fx('blink')
            x = 0
          }
          this.glide = 0
          this.direction = sign
        }
        this.glide += dt
      } else this.glide = 0
    }
    p.x = clamp(p.x + x * ratio + force(this) * dt, this.width / 2 - edge, this.width / 2 + edge)
    p.y = clamp(p.y + y * ratio, min(this.top, p.y + speed), this.bottom)
    p.tilt += (((x * ratio) / speed) * 0.21 - p.tilt) * dt * 13
    p.immune = max(0, p.immune - dt)
    if (abs(p.x - this.lane) > 26) {
      this.hold = 0
      this.lane = p.x
    } else this.hold += dt
    p.reload -= dt
    if (
      p.reload <= 0 &&
      this.canFire &&
      !this.victoryTime &&
      (this.lesson === 7 || this.enemies.some(this.hasTarget))
    )
      fire(this)
  }
  private pickups(dt: number) {
    const a = this.pilot
    let routeReward = false
    compact(this.drops, (d) => {
      const from = (d.prev = { x: d.x, y: d.y })
      d.age = (d.age ?? 0) + dt
      const pull =
        this.victoryTime ||
        (this.magnet && !weapons.some((w) => w === d.type) && d.route === undefined && d.type !== 'Star')
      const dx = this.p.x - d.x,
        dy = this.p.y - d.y
      const factor = max(420, this.height) / max(1, hypot(dx, dy))
      const vx = pull ? dx * factor : d.recovery && d.age < 0.32 ? clamp(dx / dt, -110, 110) : 0
      const vy = pull ? dy * factor : d.vy
      d.driftX = (d.driftX ?? 0) + (vx - (d.driftX ?? 0)) * min(1, dt * 16)
      d.driftY = (d.driftY ?? d.vy) + (vy - (d.driftY ?? d.vy)) * min(1, dt * 16)
      d.x += d.driftX * dt
      d.y += d.driftY * dt
      if (sweep(from, d, this.p, a.ship === 2 ? 28 : 20, undefined, this.lastPilot) !== Infinity) {
        this.collect(d.type)
        if (
          d.wave === a.wave &&
          d.route !== undefined &&
          this.level.stage === 'Treasure' &&
          ++this.routes[d.route] === 4
        ) {
          this.award(750)
          this.popup(this.p, 'Path clear', '#ffdf46')
          routeReward = this.routes.every((n) => n === 4)
        }
        this.end(d, 'collected')
        return false
      }
      if (d.y < this.height + 20 || this.victoryTime) return true
      this.end(d, 'escaped')
      return false
    })
    if (routeReward) this.drop(this.width / 2, -20, this.reward())
    while (this.pending.length && this.drops.length < 24) {
      const d = this.pending.shift()!
      d.y = -20
      d.source = 'delayed delivery'
      this.trace?.('born', d)
      this.drops.push(d)
    }
  }
  startLesson() {
    this.lesson = 1
    this.p.immune = 0
    this.pilot.shield = false
    this.bannerTime = 0
    const target = spawn(this, 'Duck', 0)
    Object.assign(target, {
      marked: true,
      x: this.width / 2 + this.span * 0.22,
      y: this.height * 0.36,
      hp: 1,
      age: 2
    })
  }
  private train(input: Input, dt: number) {
    this.lessonTime += dt
    if (this.lesson === 7) {
      this.ring = max(0, this.ring - dt)
      this.blitz = max(0, this.blitz - dt)
      this.shake = max(0, this.shake - dt)
      if (!this.ring) this.copies.length = 0
    }
    this.pilot.time += dt
    this.fly(input, dt)
    compact(this.shots, (shot) => moveShot(this, shot, dt))
    this.moveParticles(dt)
    const next = () => {
      this.lesson++
      this.lessonTime = 0
      this.drops.length = this.points.length = this.enemies.length = 0
    }
    if (this.lesson === 1 && this.enemies[0]?.hp <= 0) {
      next()
      this.shots.length = 0
    } else if (this.lesson === 2 || this.lesson === 3) {
      const star = this.lesson === 2
      if (!this.drops.length)
        this.drop(
          this.width / 2 + (star ? -1 : 1) * this.span * 0.15,
          this.height * 0.3,
          star ? 'Star' : 'Power Up'
        )
      const d = this.drops[0]
      d.y = min(this.p.y, d.y + dt * this.height * 0.2)
      if (distance(this.p, d) < 20 ** 2) {
        this.collect(d.type)
        next()
        if (!star) {
          const duck = spawn(this, 'Duck', 0)
          Object.assign(duck, { x: this.p.x, y: this.height * 0.31, age: 2, hp: 100, max: 100 })
        }
      }
    } else if (this.lesson === 4 && this.lessonTime >= 1.5) {
      next()
      this.shots.length = 0
      this.pilot.charge = 92
    } else if (this.lesson === 5) {
      if (!this.eggs.length)
        this.eggs.push({
          x: this.p.x,
          y: this.height * 0.27,
          vx: 0,
          vy: this.height * 0.19,
          angle: 0,
          odd: false,
          near: false
        })
      const egg = this.eggs[0]
      const from = (egg.prev = { x: egg.x, y: egg.y })
      egg.x += dt * egg.vx
      egg.y += dt * egg.vy
      const pass = eggPass(hull(this), from, egg, this.pilot.ship ? 3.6 : this.eggWing)
      if (pass.close) egg.pass = 'candidate'
      if (pass.time !== Infinity) this.eggs.length = 0
      else if (pass.clear) {
        this.eggs.length = 0
        const clean = egg.pass === 'candidate'
        next()
        if (clean) this.skim(egg)
        else {
          this.charge(100)
          this.popup(this.p, 'Training boost', '#70ffff')
        }
        for (let i = -2; i <= 2; i++)
          this.eggs.push({
            x: this.width / 2 + i * 32,
            y: this.height * 0.42 + Math.abs(i) * 10,
            vx: 0,
            vy: 0,
            angle: 0,
            near: false,
            odd: false
          })
      }
    }
  }

  tick(input: Input, dt = STEP) {
    if (this.choosing || this.state !== 'flying') return
    this.tickId++
    if (this.finale) {
      if (this.victoryTime > 2 && this.victoryTime - dt <= 2) this.fx('victory')
      this.victoryTime -= dt
      if (this.victoryTime <= 0) this.state = 'won'
      return
    }
    compact(this.koPoses, (e) => {
      e.snap = (e.snap ?? 0) - dt
      return e.snap > 0
    })
    compact(this.impacts, (i) => (i.life -= dt) > 0)
    if (this.lesson) {
      this.upgradeTime = max(0, this.upgradeTime - dt)
      this.muzzle = max(0, this.muzzle - dt)
      for (const e of this.enemies) {
        e.hit = max(0, (e.hit ?? 0) - dt)
        e.snap = max(0, (e.snap ?? 0) - dt)
      }
      compact(this.points, (p) => (p.life -= dt) > 0)
      return this.train(input, dt)
    }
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
      'upgradeTime',
      'wingFlash',
      'shake',
      'hurt',
      'ring',
      'blitz',
      'chain',
      'wing',
      'freeze',
      'magnet',
      'bubble',
      'boost',
      'flare',
      'muzzle',
      'blink',
      'cooldown',
      'halo',
      'restored'
    ] as const)
      this[key] = this[key] <= dt + 1e-8 ? 0 : this[key] - dt
    if (!this.chain) this.combo = 0
    this.fly(input, dt)
    const world = dt * (this.freeze ? 0.28 : 1)
    if (!this.victoryTime) direct(this, world, elapsed)
    const chief = this.boss ? this.enemies[0] : undefined
    const count = this.enemies.length
    for (let i = 0; i < count; i++) {
      const e = this.enemies[i]
      e.prev = { x: e.x, y: e.y }
      if (e.hp <= 0) continue
      if (e.snap) e.snap = max(0, e.snap - dt)
      moveEnemy(this, e, e.kind === 'Boss' || e.kind === 'Part' ? dt : world)
      if (e.hp <= 0 && e.level === this.level && (e.marked || e.kind === 'Gold')) this.missedMark = true
    }
    if (this.ring || this.copies.length || this.echoes.length) {
      const radius = this.radius
      compact(this.copies, (b) => {
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.angle += dt * 3
        if (this.ring && distance(b, this.origin) > radius ** 2) return true
        this.burst(b, '#ffe97c', 3)
        return false
      })
      if (!this.ring) this.echoes = []
      if (!this.lit && chief && distance(this.origin, chief) <= radius ** 2) {
        chief.hit = 0.08
        this.lit = true
      }
    }
    compact(this.shots, (b) => {
      if (moveShot(this, b, dt)) return true
      this.end(b, b.end ?? 'expired')
      return false
    })
    incoming(this, world)
    compact(this.enemies, (e) => {
      if (e.hp > 0) return true
      this.end(e, e.end ?? 'escaped')
      return false
    })
    if (a.lives <= 0) return
    this.pickups(dt)
    if (this.level.stage === 'Golden rush' && this.squads) {
      // Only count empty time after the last active formation has gone.
      if (this.enemies.some((e) => e.level === this.level && e.kind === 'Gold')) this.goldClearTime = 0
      else this.goldClearTime += dt
      if (this.squads < 3 && this.goldClearTime >= 0.6 - 1e-8) this.nextSpawn = 0
    }
    const complete = this.boss
      ? chief?.kind === 'Boss' && chief.hp <= 0
      : this.age >= this.level.duration || (this.squads === 3 && this.goldClearTime >= 1.5 - 1e-8)
    if (!this.victoryTime && complete) {
      if (!this.beforeBoss) this.finish()
      else if (!this.enemies.length && !this.eggs.length && !this.beams.length) {
        this.bossDelay += dt
        if (this.bossDelay >= 0.35 - 1e-8) this.finish()
      }
    }
    compact(this.points, (b) => {
      b.y -= dt * 21
      return (b.life -= dt) > 0
    })
    this.moveParticles(dt)
    compact(this.arcs, (b) => (b.life -= dt) > 0)
    if (!this.finale && this.victoryTime && (this.victoryTime -= dt) <= 0) this.state = 'won'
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
