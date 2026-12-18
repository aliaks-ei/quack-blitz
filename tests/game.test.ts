import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, galaxies, guns, lastWave, levelInfo, specials, weapons } from '../src/engine/content'
import { idle } from '../src/engine/entities'
import { Mission } from '../src/engine/mission'
import { moveEnemy, spawn } from '../src/engine/director'
import { createProfile, readCareer, load, save } from '../src/engine/profile'

const start = { ship: 0, skin: 0, trail: 0 }
const game = (wave = 1, ship = 0) => new Mission(fresh({ ...start, ship }, wave), 480, 300)
function step(m: Mission, n: number) {
  const input = idle()
  for (let i = 0; i < n; i++) m.tick(input)
}

test('Magnet pulls loot while eggs stay on course, even when it picks up Bubble', () => {
  const m = game()
  const x = m.p.x + 80
  const y = m.p.y - 60
  m.collect('Magnet')
  m.drop(x, y, 'Bubble')
  m.eggs.push({ x, y, vx: 0, vy: 60, angle: 0, odd: false, near: false })
  step(m, 1)
  assert.ok(m.drops[0].x < x)
  assert.equal(m.eggs[0].x, x)
  assert.ok(m.eggs[0].y > y)
  step(m, 30)
  assert.ok(m.magnet && m.bubble)
  assert.equal(m.eggs.length, 1)
})

test('Magnet expires after 5 seconds without a hit or a refresh from extra pickups', () => {
  const m = game()
  m.nextSpawn = 30
  m.collect('Magnet')
  step(m, 2 * 60)
  const score = m.pilot.score
  m.collect('Magnet')
  assert.equal(m.pilot.score, score + 500)
  step(m, 3 * 60 - 1)
  assert.ok(m.magnet > 0)
  step(m, 1)
  assert.equal(m.magnet, 0)
  const x = m.p.x + 80
  m.drop(x, m.p.y, 'Shield')
  step(m, 1)
  assert.equal(m.drops[0].x, x)
})

test('persistent stacks, cap, shield and damage', () => {
  const m = game()
  for (const n of guns.slice(1)) {
    m.collect('Power Up')
    assert.equal(m.pilot.gun, n)
  }
  m.collect('Power Up')
  assert.equal(m.pilot.score, 1000)
  m.p.immune = 100
  step(m, 12 * 60)
  assert.equal(m.pilot.gun, 15)
  m.p.immune = 0
  m.damage()
  assert.equal(m.pilot.gun, 15)
  assert.equal(m.pilot.lives, 3)
  m.p.immune = 0
  m.damage()
  assert.equal(m.pilot.gun, 12)
  assert.equal(m.pilot.lives, 2)
})
test('all weapon swaps preserve stacks and emit their own volleys', () => {
  for (const weapon of weapons) {
    const m = game()
    m.collect('Power Up')
    m.collect('Power Up')
    m.collect(weapon)
    const duck = spawn(m, 'Duck', 0)
    step(m, 1)
    assert.equal(m.shots.length, 0)
    duck.y = 50
    step(m, 1)
    assert.equal(m.pilot.gun, 6)
    assert.equal(m.shots.length, weapon === 'Pulse' ? 3 : weapon === 'Homing' || weapon === 'Ricochet' ? 2 : 1)
    assert.ok(m.shots.every((a) => a.weapon === weapon))
  }
})
test('Blitz preserves gun, charges once and removes attacks', () => {
  const m = game()
  m.collect('Power Up')
  m.nextSpawn = 10 // Keep new pickups out of the Blitz expiry check.
  m.charge(100)
  m.eggs.push({ x: 1, y: 2, vx: 0, vy: 1, angle: 0, odd: false, near: false })
  m.beams.push({ x: 1, age: 1, angle: 0, spin: 0 })
  m.activate()
  assert.equal(m.eggs.length + m.beams.length, 0)
  assert.equal(m.pilot.charge, 0)
  step(m, 240)
  assert.equal(m.blitz, 0)
  assert.equal(m.pilot.gun, 3)
})
test('loot, time limited powers, and healing', () => {
  const m = game(2)
  for (const type of ['Shield', 'Magnet', 'Freeze', 'Wingmen', 'Bubble', 'Afterburner'] as const)
    m.collect(type)
  assert.ok(m.pilot.shield && m.magnet && m.freeze && m.wing && m.bubble)
  const before = m.pilot.lives
  m.award(50000)
  assert.equal(m.pilot.lives, before + 1)
  m.p.immune = 30
  step(m, 60 * 19)
  assert.equal(m.freeze + m.magnet + m.wing + m.bubble, 0)
})
test('ships modify shields, speed and Blitz', () => {
  assert.equal(game(2, 1).pilot.shield, false)
  const wisp = game(2, 2),
    comet = game(2)
  for (const m of [wisp, comet]) m.tick({ ...idle(), dx: 1 })
  assert.ok(wisp.p.x === comet.p.x)
  assert.equal(game(2, 3).pilot.ship, 3)
})
test('five bonus rounds and ten boss encounters across 120 waves', () => {
  const all = Array.from({ length: lastWave }, (_, i) => levelInfo(i + 1))
  assert.equal(all.filter((a) => a.stage === 'Boss').length, galaxies.length)
  assert.equal(new Set(all.filter((a) => a.stage === 'Boss').map((a) => a.foe)).size, 10)
  for (const name of specials) assert.equal(all.filter((a) => a.stage === name).length, 6)
  const m = game(3)
  step(m, 180)
  assert.ok(m.enemies.some((e) => e.kind === 'Rock'))
  assert.equal(m.shots.length, 0)
})
test('ship speed is independent of direction and input, and stops at the pointer', () => {
  const travel = (input: ReturnType<typeof idle>) => {
    const m = game()
    const { x, y } = m.p
    for (let i = 0; i < 10; i++) m.tick(input)
    return Math.hypot(m.p.x - x, m.p.y - y)
  }
  const speed = travel({ ...idle(), dx: 1 })
  assert.ok(Math.abs(travel({ ...idle(), dx: 1, dy: -1 }) - speed) < 1e-8)
  assert.equal(travel({ ...idle(), target: { x: 400, y: 250 } }), speed)
  assert.equal(travel({ ...idle(), target: { x: 243, y: 250 } }), 3)
})

test('egg and loot travel scale with the arena, Freeze slows only hazards', () => {
  const m = game()
  m.nextSpawn = 30
  const egg = { x: 240, y: 0, vx: 0, vy: 60, angle: 0, odd: false, near: false }
  m.eggs.push(egg)
  m.drop(240, 0, 'Star')
  step(m, 60)
  m.resize(240, 520)
  m.collect('Freeze')
  step(m, 60)
  assert.ok(Math.abs(egg.y / m.height - 0.2 * 1.28) < 1e-8)
  assert.ok(Math.abs(m.drops[0].y / m.height - 0.64) < 1e-8)
})

test('Magnet pulls near and distant loot at the same bounded speed', () => {
  const m = game()
  m.collect('Magnet')
  for (const x of [40, 160]) m.drop(x, m.p.y, 'Shield')
  step(m, 5)
  assert.ok(m.drops.every((d) => d.x > 40 && d.x < 240))
})

test('boss phase changes, hatchlings and Bubble release keep continuous paths', () => {
  const m = game(12)
  const boss = spawn(m, 'Boss', 0)
  for (let i = 0; i < 600; i++) moveEnemy(m, boss, 1 / 60)
  const x = boss.x
  m.phase = 2
  moveEnemy(m, boss, 1 / 60)
  assert.ok(Math.abs(boss.x - x) < 2)

  const flock = game()
  const mother = spawn(flock, 'Mother', 0.4)
  mother.age = 2
  mother.cool = 0.025
  moveEnemy(flock, mother, 1 / 60)
  step(flock, 1)
  flock.shots.push({ x: mother.x, y: mother.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 10, life: 1 })
  step(flock, 1)
  const chick = flock.enemies[0]
  assert.equal(chick.kind, 'Chick')
  const hatch = { ...chick }
  step(flock, 1)
  assert.ok(Math.hypot(chick.x - hatch.x, chick.y - hatch.y) <= 4.001)
  flock.collect('Bubble')
  step(flock, 1)
  assert.ok(Math.hypot(chick.x - hatch.x, chick.y - hatch.y) <= 8.01)
})

test('15× Homing clears King Quack without leaving invalid shots before wave 13', () => {
  const m = game(12)
  m.pilot.gun = 15
  m.pilot.weapon = 'Homing'
  m.p.immune = 60
  for (let i = 0; i < 60 * 60 && m.boss; i++) m.tick(idle())
  assert.equal(m.pilot.wave, 13)
  assert.ok(m.shots.length > 0)
  assert.ok(m.shots.every((shot) => shot.life > 0 && Number.isFinite(shot.y)))
  step(m, 260)
  assert.equal(m.checkpoint.wave, 13)
  assert.equal(m.state, 'flying')
})

test('each boss changes phase, has a reward and the last one ends the campaign', () => {
  for (let w = 12; w <= 120; w += 12) {
    const m = game(w)
    step(m, 100)
    const boss = m.enemies[0]
    assert.equal(boss.kind, 'Boss')
    for (const phase of w === 120 ? [2, 3, 4] : [2]) {
      if (w === 120) for (const e of m.enemies) if (e.kind === 'Part') e.hp = 0
      boss.hp = boss.max * (phase === 2 ? 0.5 : phase === 3 ? 0.3 : 0.1)
      m.nextEgg = 0
      step(m, 1)
      assert.equal(m.phase, phase)
      assert.equal(m.pilot.shield, true)
    }
    m.window = 1
    m.locked = 0
    boss.hp = 0.1
    m.shots.push({ x: boss.x, y: boss.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 1, life: 1 })
    step(m, w === 120 ? 425 : 260)
    if (w === 120) assert.equal(m.state, 'won')
    else assert.equal(m.checkpoint.wave, w + 1)
  }
})
test('daily wave seeds are reproducible and wave six is a boss', () => {
  const c = fresh(start, 1, 20261215)
  const a = new Mission(c, 480, 300),
    b = new Mission(c, 480, 300)
  step(a, 360)
  step(b, 360)
  assert.deepEqual(a.enemies, b.enemies)
  assert.deepEqual(a.eggs, b.eggs)
  assert.equal(levelInfo(6, c.day).stage, 'Boss')
})
test('round trip a checkpoint without adding profile fields or accepting corrupt saves', () => {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem: (k: string, v: string) => data.set(k, v), getItem: (k: string) => data.get(k) }
  })
  const p = createProfile()
  p.anchor=fresh(p,49)
  p.checkpoint = { ...fresh(p, 58), gun: 12, score: 5115 }
  save('career', JSON.stringify(p))
  assert.deepEqual(readCareer(load('career')).profile.checkpoint, p.checkpoint)
  assert.ok(!('checkpoint' in p.checkpoint))
  p.checkpoint.wave = 501
  save('career', JSON.stringify(p))
  assert.equal(readCareer(load('career')).profile.checkpoint, null)
})

function boundary(wave = 1) {
  const m = game(wave)
  m.age = m.level.duration - 0.01
  m.p.immune = 0
  m.pilot.shield = false
  m.eggs.push({ x: m.p.x, y: m.p.y - 30, vx: 0, vy: 60, angle: 0, odd: false, near: false })
  return m
}

test('late egg costs a life on the new wave and a resume starts clean', () => {
  const m = boundary()
  const lives = m.pilot.lives
  m.drop(40, 20, 'Power Up')
  step(m, 1)
  assert.equal(m.banner, 'Wave 2')
  assert.equal(m.pilot.perfect, 1)
  assert.equal(m.pilot.score, 1500)
  assert.equal(m.checkpoint.wave, 2)
  step(m, 46)
  assert.equal(m.pilot.lives, lives - 1)
  assert.equal(m.damageTaken, 1)
  assert.equal(m.drops[0].x, 40)
  const resume = new Mission(m.checkpoint, 480, 300)
  assert.equal(resume.pilot.lives, lives)
  assert.equal(resume.eggs.length + resume.drops.length + resume.enemies.length, 0)
  m.age = m.level.duration
  step(m, 1)
  assert.equal(m.pilot.score, 2000)
  step(m, 280)
  assert.equal(m.drops.length, 0)
  assert.equal(m.pilot.gun, 1)
})

test('weapons fall through the boundary, Freeze and Bubble still affect old eggs', () => {
  const m = boundary()
  m.collect('Freeze')
  m.drop(m.p.x, m.p.y - 40, 'Laser')
  step(m, 30)
  assert.equal(m.pilot.weapon, 'Laser')
  assert.ok(m.eggs[0].y < m.p.y - 20)
  m.collect('Bubble')
  step(m, 1)
  assert.equal(m.eggs.length, 0)
})

test('Blitz works against lingering hazards in both non-shooting rounds', () => {
  for (const w of [2, 5]) {
    const m = boundary(w)
    m.beams.push({ x: 30, angle: 0, spin: 0, age: 0.7 })
    m.pilot.charge = 100
    step(m, 2)
    assert.equal(m.canFire, false)
    assert.ok(m.beams[0].age > 0.73)
    assert.ok(m.canBlitz)
    m.activate()
    assert.equal(m.eggs.length + m.beams.length, 0)
    assert.equal(m.canBlitz, false)
    assert.ok(m.blitz > 0)
  }
})

test('incoming squads overlap surviving ducks and rocks keep their trajectory', () => {
  const m = boundary()
  const duck = spawn(m, 'Duck', 0.4, 3)
  m.p.reload = 30 // Isolate survival from player auto-fire.
  duck.age = 2
  step(m, 1)
  const age = duck.age
  step(m, 32)
  assert.ok(m.enemies.includes(duck) && duck.age > age && duck.slot === 0)
  assert.ok(m.enemies.some((e) => e.level === m.level))
  step(m, 185)
  assert.ok(m.enemies.includes(duck))
  const rocks = boundary(3)
  const rock = spawn(rocks, 'Rock', 0.3)
  rock.age = 1
  step(rocks, 1)
  const before = rock.y
  step(rocks, 60)
  assert.ok(Math.abs(rock.y - before - 300 * (0.27 + rock.level.difficulty * 0.14)) < 1e-6)
})

test('crowded arena defers attacks without cancelling hazards', () => {
  const m = game()
  const duck = spawn(m, 'Duck', 0.2)
  duck.age = 2
  duck.y = 80
  m.nextEgg = 0
  for (let i = 0; i < 6; i++) m.eggs.push({ x: 20, y: 10, vx: 0, vy: 60, angle: 0, odd: false, near: false })
  step(m, 1)
  assert.equal(m.eggs.length, 6)
  assert.equal(m.nextEgg, 0.2)
  m.eggs.pop()
  step(m, 14)
  assert.equal(m.eggs.length, 6)
})

test('boss entry waits for the last kill and a quiet beat and the last victory clears hazards before the flyout', () => {
  const m = boundary(11)
  const survivor = spawn(m, 'Armor', 0.4, 1)
  survivor.age = 2
  step(m, 25)
  assert.equal(m.boss, false)
  assert.ok(m.enemies.includes(survivor))
  m.hit(survivor, 999, survivor)
  step(m, 20)
  assert.equal(m.boss, false)
  step(m, 3)
  assert.equal(m.boss, true)
  assert.equal(m.checkpoint.wave, 12)
  assert.equal(m.enemies[0].kind, 'Boss')
  assert.ok(m.nextEgg > 1.7)
  const final = game(120)
  step(final, 75)
  const boss = final.enemies[0]
  final.phase = 4
  final.window = 1
  boss.hp = 1
  boss.age = 2
  final.shots.push({ x: boss.x, y: boss.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 999, life: 1 })
  final.eggs.push({ x: final.p.x, y: final.p.y - 20, vx: 0, vy: 60, angle: 0, odd: false, near: false })
  step(final, 1)
  assert.ok(final.victoryTime)
  const lives = final.pilot.lives
  step(final, 60)
  assert.equal(final.eggs.length, 0)
  assert.equal(final.pilot.lives, lives)
  assert.equal(final.state, 'flying')
  step(final, 365)
  assert.equal(final.state, 'won')
})

test('shield hits end perfect play without taking a life or reducing spread', () => {
  const m = game()
  m.p.immune = 0
  m.damage()
  m.age = m.level.duration
  step(m, 1)
  assert.equal(m.pilot.perfect, 0)
  assert.equal(m.pilot.lives, 3)
  assert.equal(m.pilot.score, 900)
})

test('Magnet leaves the weapon choice to the player', () => {
  const m = game()
  m.collect('Magnet')
  m.drop(44, 40, 'Tesla')
  step(m, 40)
  assert.equal(m.drops[0].x, 44)
  assert.equal(m.pilot.weapon, 'Pulse')
})

test('an interrupted hatch produces no chicks', () => {
  const m = game(25)
  m.nextSpawn = 10
  const mother = spawn(m, 'Mother', 0)
  mother.age = 1
  moveEnemy(m, mother, 1 / 60)
  m.shots.push({ x: mother.x, y: mother.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 10, life: 1 })
  step(m, 120)
  assert.equal(m.enemies.length, 0)
})

test('phase changes do not replenish shields or guns and parts can be disabled', () => {
  const m = game(48)
  step(m, 100)
  m.pilot.shield = false
  const boss = m.enemies[0]
  boss.hp = boss.max * 0.5
  const part = m.enemies.find((a) => a.kind === 'Part')!
  m.shots.push({ x: part.x, y: part.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 40, life: 1 })
  step(m, 1)
  assert.equal(m.phase, 2)
  assert.equal(m.pilot.shield, false)
  assert.equal(m.pilot.gun, 1)
  assert.ok(!m.enemies.includes(part))
  assert.equal(m.drops.length, 0)
})

test('a courier stays protected until both escorts are gone and yields one gun', () => {
  const m = game(40)
  m.age = 12
  m.nextSpawn = 10
  m.p.immune = 10
  step(m, 60)
  const courier = m.enemies.find((e) => e.cargo)!
  function shoot() {
    m.shots.push({ x: courier.x, y: courier.y, vx: 0, vy: 0, weapon: 'Pulse', hit: [], damage: 40, life: 1 })
    step(m, 1)
  }
  shoot()
  assert.equal(courier.hp, courier.max)
  for (const a of m.enemies) if (a.links?.includes(courier.id)) a.hp = 0
  shoot()
  assert.equal(m.drops.filter((d) => d.type === courier.cargo).length, 1)
  assert.equal(m.pilot.couriers, 1)
})

test('final hit freezes play through the explosion and three laughs before game over', () => {
  const m = game()
  m.pilot.lives = 1
  m.pilot.shield = false
  m.pilot.charge = 100
  m.p.immune = 0
  m.drop(m.p.x, m.p.y, 'Star')
  const sounds: string[] = []
  m.fx = (s) => sounds.push(s)
  m.damage()
  m.activate()
  step(m, 30)
  assert.ok(m.defeatTime && !m.canFire && !m.canBlitz)
  assert.deepEqual(sounds, ['body', 'hurt'])
  step(m, 50)
  assert.equal(m.state, 'flying')
  assert.deepEqual(sounds, ['body', 'hurt', 'duck', 'duck', 'duck'])
  step(m, 60)
  assert.equal(m.state, 'dead')
  assert.equal(sounds.at(-1), 'end')
  assert.equal(m.pilot.score + m.pilot.time + m.age, 0)
  assert.equal(m.pilot.charge, 100)
  assert.equal(m.checkpoint.lives, 3)
})

test('survivors stay targetable during Asteroids, Treasure and Meteors', () => {
  for (const wave of [2, 5, 14]) {
    const m = boundary(wave)
    m.p.immune = 20
    const duck = spawn(m, 'Armor', 0.38, 1)
    duck.age = 1
    step(m, 210)
    assert.ok(m.enemies.includes(duck) && duck.y > 30 && duck.age > 4)
    assert.ok(m.canFire)
    assert.ok(m.shots.length)
    assert.ok(m.drops.length || m.enemies.some((e) => e.kind === 'Rock') || m.squads > 0)
    step(m, 500)
    assert.ok(m.enemies.includes(duck) && m.hasTarget(duck))
    m.hit(duck, 999, duck)
    step(m, 1)
    assert.equal(m.canFire, wave === 14)
  }
})

test('offscreen enemies cannot trigger volleys above or below the arena', () => {
  const m = game()
  m.nextSpawn = 20
  const duck = spawn(m, 'Duck', 0)
  duck.y = m.height + 5
  step(m, 1)
  assert.equal(m.shots.length, 0)
  assert.ok(duck.y < 0)
  step(m, 1)
  assert.equal(m.shots.length, 0)
})

test('Duckmother nests hatch separately and destroying the second cancels its hatch', () => {
  const m = game(36)
  step(m, 100)
  m.nextEgg = 0
  step(m, 1)
  const nests = m.enemies.filter((e) => e.kind === 'Part')
  assert.equal(nests.length, 2)
  assert.ok(nests[0].hatch! < nests[1].hatch!)
  step(m, 46)
  assert.equal(nests[0].hatch, undefined)
  assert.ok(nests[1].hatch)
  const chicks = m.enemies.filter((e) => e.kind === 'Chick').length
  nests[1].hp = 0
  step(m, 50)
  assert.ok(m.enemies.filter((e) => e.kind === 'Chick').length <= chicks)
})

test('swapping weapons preserves power, reload and the special through a wave checkpoint', () => {
  const m = game()
  m.collect('Power Up')
  m.collect('Laser')
  m.p.reload = 0.15
  m.swapWeapon()
  assert.equal(m.pilot.weapon, 'Pulse')
  assert.equal(m.alternate, 'Laser')
  assert.equal(m.p.reload, 0.15)
  m.age = m.level.duration
  step(m, 1)
  const profile = createProfile()
  profile.anchor=fresh(profile)
  profile.checkpoint = m.checkpoint
  const saved = readCareer(JSON.stringify(profile)).profile.checkpoint
  assert.ok(saved)
  const resumed = new Mission(saved, 480, 300)
  resumed.swapWeapon()
  assert.equal(resumed.pilot.weapon, 'Laser')
  assert.equal(resumed.tier, 2)
  resumed.swapWeapon()
  resumed.collect('Tesla')
  resumed.swapWeapon()
  assert.equal(resumed.alternate, 'Tesla')
})

test('crowd limits include survivors, hatches and scheduled entries without culling ducks', () => {
  for (const width of [240, 480]) {
    const m = new Mission(fresh(start, 37), width, 300)
    m.p.immune = m.p.reload = 400
    const seen = new Set<number>()
    for (let i = 0; i < 60 * 300; i++) {
      m.tick(idle())
      const live = m.enemies.filter(e => e.kind !== 'Mine' && e.kind !== 'Rock')
      for (const e of live) seen.add(e.id)
      assert.equal(live.length, seen.size)
      assert.ok(live.length <= (width === 240 ? 12 : 24))
    }
    assert.ok(seen.size >= 8)
  }
})

test('meteors have distinct reproducible descent and lateral motion', () => {
  function paths() {
    const m = game(15)
    assert.equal(m.level.stage, 'Meteors')
    return Array.from({ length: 6 }, () => {
      const rock = spawn(m, 'Rock', 0)
      moveEnemy(m, rock, 0.6)
      return [rock.x, rock.y]
    })
  }
  const first = paths()
  assert.deepEqual(paths(), first)
  for (const axis of [0, 1]) assert.equal(new Set(first.map(p => p[axis])).size, 6)
})

test('every Golden Rush advances on clear, including during Freeze', () => {
  for (let wave = 1; wave <= lastWave; wave++) {
    if (levelInfo(wave).stage !== 'Golden rush') continue
    const m = game(wave)
    m.collect('Freeze')
    step(m, 22)
    for (const size of [4, 5, 6]) {
      assert.equal(m.enemies.length, size, 'Wave ' + wave)
      m.enemies.length = 0
      step(m, size === 6 ? 89 : 35)
      assert.equal(m.enemies.length, 0)
      assert.equal(m.pilot.wave, wave)
      step(m, 2)
    }
    assert.equal(m.pilot.wave, wave + 1)
    assert.equal(m.goldClearTime, 0)
  }
})

test('Golden Rush keeps the launch deadline with survivors and the wave cap', () => {
  const m = game(99)
  step(m, 22)
  assert.equal(m.squads, 1)
  m.collect('Freeze')
  m.nextSpawn = 0.1
  step(m, 7)
  assert.equal(m.squads, 2)
  assert.ok(m.nextSpawn > 6.9 && m.nextSpawn <= 7)
  m.age = 24.99
  step(m, 1)
  assert.equal(m.pilot.wave, 100)
})

test('portrait ship and shield stay above the controls', () => {
  const m = new Mission(fresh(start), 240, 520)
  const input = idle()
  input.target = { x: 120, y: 520 }
  for (let i = 0; i < 60; i++) {
    m.tick(input)
    assert.ok(m.p.y + 17 <= m.height - 30)
  }
})
