import {
  ref,
  computed,
  watch,
  reactive,
  shallowRef,
  triggerRef,
  onMounted,
  onUnmounted,
  nextTick,
  toRefs,
  type Ref
} from 'vue'
import { runtime } from '../runtime'
import { type Mission } from '../engine/mission'
import { fresh, utcDay, perGalaxy, type Checkpoint } from '../engine/content'
import { load, save, readCareer, type SaveData, type Profile } from '../engine/profile'
import { sound, unlock as unlockAudio, setMuted } from '../audio'
import { menu, battleTrack, createPlayer } from '../music'

function volume(key: string, fallback: number) {
  const value = Number(load(key) ?? fallback)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback
}

export type Screen =
  | 'home'
  | 'play'
  | 'pause'
  | 'leave'
  | 'settings'
  | 'saves'
  | 'help'
  | 'hangar'
  | 'dead'
  | 'won'

function progress({ ship, skin, trail, ...career }: Profile) {
  return JSON.stringify(career)
}

export function useGame(canvas: Ref<HTMLCanvasElement | null>) {
  const latestCareer = () => load('career.v3') ?? load('career')
  let snapshot = latestCareer()
  const { profile, settings } = reactive(readCareer(snapshot))
  const { modern, audio, soundtrack, reduced } = toRefs(settings)
  const steering = ref<'auto' | 'keyboard' | 'mouse'>('auto')
  const practice = ref<number | null>(null)
  let suspended: Mission | null = null
  let replay = false
  let savedWin: Mission | null = null
  let taught = !!load('trained') || !!profile.checkpoint || !!profile.kills
  const screen = ref<Screen>('home')
  const previews = ref<string[]>([])
  const waveFill = ref<HTMLDivElement | null>(null)
  const game = shallowRef<Mission | null>(null)
  const musicVolume = ref(volume('musicVolume', 35))
  const effectsVolume = ref(volume('effectsVolume', 100))
  const visible = ref(!document.hidden)
  const player = shallowRef<ReturnType<typeof createPlayer>>()
  function unlock() {
    const context = unlockAudio()
    if (context && !player.value) player.value = createPlayer(context)
  }
  watch([audio, effectsVolume], () => setMuted(!audio.value, effectsVolume.value), {
    immediate: true,
    flush: 'sync'
  })
  const track = computed(() => {
    if (!visible.value || !audio.value || !soundtrack.value) return null
    if (!game.value) return menu
    if (game.value.bossDelay) return null
    return screen.value === 'play' ? battleTrack(game.value.level.galaxy, game.value.boss) : null
  })
  // Decode the finale music during the preceding wave, even offline.
  watch(
    () => track.value && game.value?.beforeBoss && player.value,
    (play) => {
      if (play) play.prepareBoss()
    }
  )
  // Try autoplay when music first becomes audible. A gesture can resume a blocked context.
  watch(
    track,
    (url) => {
      if (url && !player.value) unlock()
    },
    { immediate: true }
  )
  // Skip the menu download if the player launches a run immediately.
  watch(
    [player, track],
    ([update, url], _, cleanup) => {
      if (!update) return
      if (url !== menu) return update(url, musicVolume.value)
      const timer = window.setTimeout(() => update(url, musicVolume.value), 180)
      cleanup(() => clearTimeout(timer))
    },
    { immediate: true }
  )
  watch(musicVolume, (level) => player.value?.(track.value, level))
  const notice = ref('')
  const storageOk = ref(true)
  const full = ref(false)
  const fullscreen = !!document.fullscreenEnabled
  let previous: Screen = 'home'
  let host: ReturnType<typeof runtime>
  let baseline: Checkpoint | null = null
  let opener = ''
  let helpParent: Screen = 'home'
  function apply(data: SaveData) {
    const resize = modern.value !== data.settings.modern
    Object.assign(profile, data.profile)
    Object.assign(settings, data.settings)
    if (resize) host.resize()
    else host.redraw()
  }
  // Storage events may be delayed while a tab is asleep. Check again at the point
  // of use so an old run can never resume over a different checkpoint.
  function synchronize() {
    const latest = latestCareer()
    if (latest === snapshot) return false
    const incoming = readCareer(latest)
    const changed = progress(incoming.profile) !== progress(readCareer(snapshot).profile)
    snapshot = latest
    storageOk.value = true
    apply(incoming)
    if (changed && (game.value || screen.value === 'hangar' || screen.value === 'saves')) {
      home()
      notice.value = 'Progress changed in another tab. The latest save is loaded.'
    }
    return changed
  }
  function persist(data: SaveData = { profile, settings }) {
    const next = JSON.stringify({ ...data.profile, settings: data.settings })
    storageOk.value = save('career.v3', next)
    if (storageOk.value) snapshot = next
    return storageOk.value
  }
  function restore(data: SaveData) {
    if (synchronize() || !persist(data)) return false
    apply(data)
    home()
    notice.value = 'Save imported. Progress and settings restored.'
    return true
  }
  function customize(key: 'ship' | 'skin' | 'trail', index: number) {
    if (synchronize()) return
    profile[key] = index
    persist()
    host.redraw()
  }
  function remember(m: Mission, won = false) {
    if (synchronize()) return false
    if (m.lesson || m.practice || savedWin === m) return true
    if (m.finale || won) {
      savedWin = m
      won = true
    }
    const a = m.pilot
    if (baseline) {
      profile.kills += a.kills - baseline.kills
      profile.perfect += a.perfect - baseline.perfect
      profile.near += a.near - baseline.near
      profile.seconds += a.time - baseline.time
      if (won || (a.wave !== baseline.wave && baseline.wave % perGalaxy === 0)) profile.bosses++
    }
    const earned = m.medals & ~profile.medals
    if (earned) {
      profile.medals |= earned
      m.message(earned & 1 ? 'Courier ace' : earned & 2 ? 'On beat' : 'Steady hand', 2, 'Mastery medal', true)
    }
    baseline = { ...a }
    if (a.day) {
      if (profile.dailyDate !== a.day) profile.dailyScore = 0
      profile.dailyDate = a.day
      profile.dailyScore = Math.max(profile.dailyScore, a.score)
      if (won) profile.dailyWon = true
    } else {
      profile.best = Math.max(profile.best, a.score)
      profile.highest = Math.max(profile.highest, a.wave - (won ? 0 : 1))
      profile.unlocked = Math.max(profile.unlocked, m.level.galaxy)
      profile.checkpoint = won || m.defeatTime || !a.lives ? null : { ...m.checkpoint }
    }
    persist()
    return true
  }
  function show(next: Screen) {
    screen.value = next
    host.reset()
    notice.value = ''
    if (next === 'leave') nextTick(() => document.getElementById('cancel-exit')?.focus())
    else if (next === 'play') (document.activeElement as HTMLElement)?.blur()
    else if (next !== 'home')
      nextTick(() => document.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true }))
  }
  function open(which: 'settings' | 'help' | 'hangar') {
    if (screen.value === 'settings' && which === 'help') helpParent = previous
    previous = screen.value
    opener = { settings: 'Settings', help: 'How to play', hangar: 'Hangar' }[which]
    sound('click')
    show(which)
  }
  function back() {
    if (screen.value === 'saves') {
      show('settings')
      nextTick(() => document.getElementById('save-data')?.focus({ preventScroll: true }))
      return
    }
    if (screen.value === 'help' && previous === 'settings') {
      previous = helpParent
      show('settings')
      return
    }
    show(previous)
    nextTick(() =>
      document.querySelector<HTMLElement>('[aria-label="' + opener + '"]')?.focus({ preventScroll: true })
    )
  }
  function refresh(m: Mission) {
    game.value = m
    if (m.lesson === 6 && m.lessonTime > 0.75) return finishLesson()
    if (!m.practice && !m.lesson && m.pilot.gun === 15) profile.maxGun = true
    triggerRef(game)
    if (m.state !== 'flying' && remember(m, m.state === 'won')) show(m.state)
  }
  function tutorial(manual = true) {
    replay = manual
    suspended = game.value
    if (suspended) steering.value = host.steering
    host.launch(fresh(profile), false, true)
    show('play')
  }
  function finishLesson() {
    taught = true
    save('trained', '1')
    if (!replay) {
      const mode = host.steering
      launch()
      host.steer(mode)
    } else if (suspended) {
      const run = suspended
      suspended = null
      host.resume(run)
      host.steer(steering.value)
      show('pause')
    } else home()
  }
  function launch(checkpoint?: Checkpoint, galaxy = 0, daily = false, training = false) {
    if (synchronize()) return
    unlock()
    practice.value = training ? galaxy : null
    savedWin = null
    if (!checkpoint && !daily && !training && !taught) return tutorial(false)
    const { ship, skin, trail } = profile
    const start = checkpoint
      ? { ...checkpoint, ship, skin, trail }
      : fresh({ ship, skin, trail }, galaxy * perGalaxy + 1, daily ? utcDay() : 0)
    if (daily) start.ship = 0
    baseline = { ...start }
    host.launch(start, training)
    if (!remember(game.value!)) return
    show('play')
    sound('go')
  }
  function retry() {
    const c = game.value!.checkpoint
    if (c.day) launch(undefined, 0, true)
    else if (practice.value !== null) launch(undefined, practice.value, false, true)
    else launch()
  }
  function pause() {
    if (screen.value !== 'play') return
    if (game.value?.finale || game.value?.defeatTime || game.value?.lesson) return
    steering.value = host.steering
    if (remember(game.value!)) show('pause')
  }
  function home() {
    suspended = savedWin = null
    game.value = null
    baseline = null
    host.home()
    show('home')
  }
  function graphics(hd: boolean) {
    if (synchronize()) return
    modern.value = hd
    persist()
    host.resize()
    sound('click')
  }
  function toggleAudio() {
    if (synchronize()) return
    audio.value = !audio.value
    persist()
    unlock()
    sound('click')
  }
  function setVolume(kind: 'music' | 'effects', event: Event) {
    if (synchronize()) return
    const level = (event.target as HTMLInputElement).valueAsNumber
    if (kind === 'effects') {
      effectsVolume.value = level
      save('effectsVolume', String(level))
      return
    }
    if (level > 0) {
      musicVolume.value = level
      save('musicVolume', String(level))
    }
    if (soundtrack.value !== level > 0) {
      soundtrack.value = level > 0
      persist()
    }
  }
  function toggleMotion() {
    if (synchronize()) return
    reduced.value = !reduced.value
    persist()
    host.redraw()
  }
  async function toggleFull() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  const ctrl = new AbortController()
  onMounted(() => {
    host = runtime(canvas.value!, {
      active: () => screen.value === 'play',
      homeVisible: () => screen.value === 'home',
      loadout: () => profile,
      modern: () => modern.value,
      reduced: () => reduced.value,
      pause,
      refresh,
      waveProgress(fraction) {
        if (waveFill.value) waveFill.value.style.transform = `scaleX(${fraction})`
      },
      wave: remember
    })
    previews.value = host.previews
    const events = { signal: ctrl.signal }
    window.addEventListener(
      'storage',
      (event) => {
        if (event.key === null || event.key === 'quackblitz.career' || event.key === 'quackblitz.career.v3')
          synchronize()
      },
      events
    )
    const visibility = () => {
      visible.value = !document.hidden
    }
    document.addEventListener('visibilitychange', visibility, events)
    window.addEventListener('pageshow', visibility, events)
    window.addEventListener('pageshow', synchronize, events)
    window.addEventListener('focus', synchronize, events)
    document.addEventListener('fullscreenchange', () => (full.value = !!document.fullscreenElement), events)
    window.addEventListener(
      'pagehide',
      () => {
        visible.value = false
        if (screen.value === 'play') remember(game.value!)
      },
      events
    )
    window.addEventListener('pointerdown', unlock, events)
    window.addEventListener(
      'click',
      (e) => {
        if (screen.value === 'play' && e.detail > 0) (document.activeElement as HTMLElement)?.blur()
      },
      events
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
        unlock()
        if (screen.value === 'play' && game.value?.finale && ['Escape', 'Space', 'Enter'].includes(e.code)) {
          e.preventDefault()
          game.value.state = 'won'
          refresh(game.value)
          return
        }
        if (screen.value === 'play' && game.value?.lesson && e.code === 'Escape') return finishLesson()
        if (e.code === 'KeyQ' && screen.value === 'play') game.value?.swapWeapon()
        if (e.code === 'KeyM') toggleAudio()
        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (screen.value === 'play') pause()
          else if (screen.value === 'pause') show('play')
          else if (screen.value === 'leave') show('pause')
          else if (['settings', 'saves', 'help', 'hangar'].includes(screen.value)) back()
          else if (screen.value !== 'home') home()
        }
        if (
          (e.code === 'Enter' || e.code === 'Space') &&
          !(e.target instanceof HTMLButtonElement) &&
          !(e.target instanceof HTMLSelectElement)
        ) {
          e.preventDefault()
          if (screen.value === 'home') launch(profile.checkpoint ?? undefined)
          else if (screen.value === 'play' && !game.value!.lesson) game.value!.activate()
          else if (screen.value === 'pause') show('play')
          else if (screen.value === 'dead') retry()
          else if (screen.value === 'won') home()
        }
      },
      events
    )
  })
  onUnmounted(() => {
    ctrl.abort()
    player.value?.(null, 0)
    host.destroy()
  })
  return {
    tutorial,
    finishLesson,
    steering,
    steer(mode: typeof steering.value) {
      steering.value = mode
      host.steer(mode)
    },
    skipVictory() {
      if (game.value?.finale) {
        game.value.state = 'won'
        refresh(game.value)
      }
    },
    game,
    screen,
    profile,
    settings,
    notice,
    modern,
    previews,
    waveFill,
    audio,
    soundtrack,
    reduced,
    full,
    fullscreen,
    storageOk,
    open,
    back,
    pause,
    show,
    launch,
    retry,
    home,
    customize,
    restore,
    graphics,
    toggleAudio,
    setVolume,
    musicVolume,
    effectsVolume,
    toggleMotion,
    toggleFull
  }
}
