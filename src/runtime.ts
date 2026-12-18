import { gameSeconds } from './engine/speed'
import { createRenderer } from './graphics/battle'
import type { Loadout } from './engine/content'
import { Mission, STEP } from './engine/mission'
import { idle } from './engine/entities'
import { sound, stopEffects, laserHum } from './audio'

interface RuntimeOptions {
  speed: () => number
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
export function runtime(canvas: HTMLCanvasElement, options: RuntimeOptions, render = createRenderer) {
  const renderer = render(canvas, redraw)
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
  let fixed = false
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
    const ratio = fixed ? 1.6 : innerWidth / Math.max(1, innerHeight)
    const displayHeight = fixed ? Math.min(innerHeight, innerWidth / ratio) : innerHeight
    height = Math.max(300, Math.round(240 / ratio))
    width = Math.max(240, Math.round(height * ratio))
    document.documentElement.style.setProperty('--game-unit', (10 * displayHeight) / height + 'px')
    renderer.resize(width, height, (displayHeight / height) * (devicePixelRatio || 1), options.modern())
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
  const pos = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * width) / rect.width,
      y: ((e.clientY - rect.top) * height) / rect.height
    }
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!game || !options.active()) return
      if (drag) {
        if (e.pointerType !== 'mouse') game.activate()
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
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(
      event,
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
  window.addEventListener(
    'blur',
    () => {
      reset()
      options.pause()
    },
    events
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        reset()
        options.pause()
      }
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
    if (game && options.active() && !document.hidden) {
      input.dx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA')
      input.dy = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW')
      carry += gameSeconds(elapsed, options.speed(), game.variableSpeed)
      // Round away timestamp noise at exact tick boundaries.
      const ticks = Math.floor(carry / STEP + 1e-8)
      const previousLevel = game.level
      const inBossDelay = game.bossDelay > 0
      for (let i = 0; i < ticks && game.state === 'flying'; i++) {
        if (i === ticks - 1) renderer.capture(game)
        const { x, y } = game.p
        game.recording?.input(input)
        game.tick(input)
        game.recording?.after()
        if (x !== game.p.x || y !== game.p.y)
          game.device = drag ? 'touch' : input.target ? 'mouse' : 'keyboard'
        // A wave checkpoint can end this session if another tab replaced the save.
        if (!game) return
        if (game.choosing) {
          options.refresh(game)
          return
        }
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
    // Snapshot only movement. Touch target minus offset is the latest logical contact.
    takeoff(launch: () => void) {
      const mode = steering,
        held = [...keys]
      const contact = drag &&
        input.target && {
          id: drag.id,
          x: input.target.x - drag.x,
          y: input.target.y - drag.y
        }
      launch()
      if (!game || game.lesson || !options.active()) return
      steering = mode
      for (const code of held) keys.add(code)
      if (contact && canvas.hasPointerCapture(contact.id)) {
        const { x, y } = game.p
        drag = { id: contact.id, x: x - contact.x, y: y - contact.y }
        input.target = { x, y }
      }
    },
    get steering() {
      return steering
    },
    steer(mode: typeof steering) {
      steering = mode
      reset()
    },
    launch(checkpoint: Mission['checkpoint'], mode: Mission['mode'], spent = false, seed = 0) {
      if (fixed !== (mode === 'weekly')) {
        fixed = mode === 'weekly'
        game = null
        resize()
      }
      const mission = new Mission(checkpoint, width, height, mode, spent, seed)
      if (mode === 'lesson') mission.startLesson()
      start(mission)
    },
    resume(mission: Mission) {
      if (mission.mode === 'weekly') {
        game = null
        fixed = true
        resize()
      }
      if (mission.width !== width || mission.height !== height) mission.resize(width, height)
      start(mission)
    },
    home() {
      start(null)
      fixed = false
      resize()
    },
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
