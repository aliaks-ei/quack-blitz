import { createRenderer } from './graphics/battle'
import type { Loadout } from './engine/content'
import { Mission, STEP } from './engine/mission'
import { idle } from './engine/entities'
import { sound, stopEffects, laserHum } from './audio'

interface RuntimeOptions {
  active: () => boolean
  homeVisible: () => boolean
  loadout: () => Loadout
  modern: () => boolean
  reduced: () => boolean
  pause: () => void
  refresh: (m: Mission) => void
  waveProgress: (fraction: number) => void
  wave: (m: Mission) => void
}

// One canvas and one frame loop. Menus can redraw without advancing the simulation.
export function runtime(canvas: HTMLCanvasElement, options: RuntimeOptions) {
  const renderer = createRenderer(canvas, redraw)
  const ctrl = new AbortController(),
    events = { signal: ctrl.signal }
  const keys = new Set<string>(),
    input = idle()
  let steering: 'auto' | 'keyboard' | 'mouse' = 'auto'
  let mouseOrigin: { x: number; y: number } | undefined
  let drag: { id: number; x: number; y: number } | null = null
  let width = 0,
    height = 0,
    frame = 0,
    last = 0,
    carry = 0,
    clock = 0,
    uiTime = 0
  let game: Mission | null = null
  let resizePending = false
  function redraw() {
    if (!frame && !ctrl.signal.aborted) frame = requestAnimationFrame(loop)
  }
  function reset() {
    if (!options.active()) stopEffects()
    renderer.resetMotion()
    drag = null
    mouseOrigin = undefined
    input.dx = input.dy = carry = 0
    input.target = null
    keys.clear()
    last = 0
    redraw()
  }
  function resize() {
    const oldWidth = width,
      oldHeight = height
    const ratio = innerWidth / Math.max(1, innerHeight)
    height = Math.max(300, Math.round(240 / ratio))
    width = Math.max(240, Math.round(height * ratio))
    document.documentElement.style.setProperty('--game-unit', (10 * innerHeight) / height + 'px')
    renderer.resize(width, height, (innerWidth / width) * (devicePixelRatio || 1), options.modern())
    if (game && (game.width !== width || game.height !== height)) {
      if (input.target) {
        input.target.x *= width / oldWidth
        input.target.y *= height / oldHeight
      }
      if (drag) {
        drag.x *= width / oldWidth
        drag.y *= height / oldHeight
      }
      game.resize(width, height)
      renderer.resetMotion()
    }
    resizePending = false
    redraw()
  }
  function start(m: Mission | null) {
    steering = 'auto'
    game = m
    if (game) {
      game.fx = sound
      game.onWave = game.onMagnet = () => options.wave(game!)
      options.refresh(game)
    }
    reset()
  }
  const pos = (e: PointerEvent) => ({
    x: (e.clientX / innerWidth) * width,
    y: (e.clientY / innerHeight) * height
  })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!game || !options.active()) return
      if (drag) {
        game.activate()
        return
      }
      const pt = pos(e)
      canvas.setPointerCapture(e.pointerId)
      if (e.pointerType === 'mouse') {
        if (steering !== 'keyboard') {
          steering = 'mouse'
          input.target = pt
        }
        if (game.pilot.charge === 100) game.activate()
      } else {
        drag = { id: e.pointerId, x: game.p.x - pt.x, y: game.p.y - pt.y }
        input.target = { x: game.p.x, y: game.p.y }
      }
    },
    events
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!options.active()) return
      const pt = pos(e)
      if (e.pointerType === 'mouse') {
        if (drag || steering === 'keyboard') return
        if (steering === 'auto') {
          mouseOrigin ??= { x: e.clientX - e.movementX, y: e.clientY - e.movementY }
          if (Math.hypot(e.clientX - mouseOrigin.x, e.clientY - mouseOrigin.y) < 14) return
          steering = 'mouse'
        }
        input.target = pt
      } else if (drag?.id === e.pointerId) input.target = { x: pt.x + drag.x, y: pt.y + drag.y }
    },
    events
  )
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      if (drag?.id === e.pointerId) {
        drag = null
        input.target = null
      }
    },
    events
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (!options.active() || e.metaKey || e.ctrlKey || e.altKey) return
      if (
        ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyS', 'KeyD', 'KeyW'].includes(e.code)
      ) {
        e.preventDefault()
        if (drag || steering === 'mouse' || e.repeat) return
        steering = 'keyboard'
        input.target = null
        keys.add(e.code)
      }
    },
    events
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), events)
  window.addEventListener(
    'resize',
    () => {
      resizePending = true
      redraw()
    },
    events
  )
  window.addEventListener('blur', options.pause, events)
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) options.pause()
      last = 0
    },
    events
  )
  function key(a: string, b: string) {
    return Number(keys.has(a) || keys.has(b))
  }
  function loop(now: number) {
    if (resizePending) resize()
    frame = 0
    const elapsed = last ? Math.min((now - last) / 1000, 0.1) : 0
    last = now
    if (options.homeVisible() && !options.reduced()) clock += elapsed
    if (game && options.active()) {
      input.dx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA')
      input.dy = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW')
      carry += elapsed
      // Round away timestamp noise at exact tick boundaries.
      const ticks = Math.floor(carry / STEP + 1e-8)
      const previousLevel = game.level
      const inBossDelay = game.bossDelay > 0
      for (let i = 0; i < ticks && game.state === 'flying'; i++) {
        if (i === ticks - 1) renderer.capture(game)
        game.tick(input)
        // A wave checkpoint can end this session if another tab replaced the save.
        if (!game) return
        carry = Math.max(0, carry - STEP)
      }
      laserHum(game.pilot.weapon === 'Laser' && game.shots.some((s) => s.weapon === 'Laser' && !s.charging))
      // Include the time between simulation ticks, independent of the slower HUD updates.
      if (!game.boss) options.waveProgress(Math.min(1, (game.age + carry) / game.level.duration))
      // The soundtrack follows the HUD snapshot. Publish both edges of the
      // quiet beat immediately instead of waiting for the next HUD refresh.
      if (
        game.level !== previousLevel ||
        inBossDelay !== game.bossDelay > 0 ||
        now - uiTime > 75 ||
        game.state !== 'flying'
      ) {
        uiTime = now
        options.refresh(game)
      }
    }
    if (game) renderer.battle(game, options.reduced(), options.active() ? carry / STEP : 1)
    else renderer.home(options.reduced() ? 0 : clock, options.loadout())
    // An open dialog needs a single frame on entry, resize or a graphics change.
    if (options.active() || (options.homeVisible() && !options.reduced())) redraw()
  }
  resize()
  return {
    previews: renderer.previews,
    get steering() {
      return steering
    },
    steer(mode: typeof steering) {
      steering = mode
      reset()
    },
    launch(checkpoint: Mission['checkpoint'], practice = false, tutorial = false) {
      const mission = new Mission(checkpoint, width, height)
      mission.practice = practice
      if (tutorial) mission.startLesson()
      start(mission)
    },
    resume(mission: Mission) {
      if (mission.width !== width || mission.height !== height) mission.resize(width, height)
      start(mission)
    },
    home: () => start(null),
    reset,
    resize,
    redraw,
    destroy() {
      laserHum(false)
      ctrl.abort()
      cancelAnimationFrame(frame)
    }
  }
}
