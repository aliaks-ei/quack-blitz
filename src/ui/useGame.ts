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
import { competition, available } from '../weekly'
import { ghosts, clearGhost } from '../ghost'
import { observe } from '../events'
import { runtime } from '../runtime'
import { type Mission } from '../engine/mission'
import { guns, fresh, utcDay, perGalaxy, type Checkpoint } from '../engine/content'
import {
  saveCampaign,
  validCareer,
  load,
  save,
  readCareer,
  type SaveData,
  type Profile
} from '../engine/profile'
import { sound, unlock as unlockAudio, setMuted } from '../audio'
import { menu, battleTrack, createPlayer } from '../music'

function volume(key: string, fallback: number) {
  const value = Number(load(key) ?? fallback)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback
}

export type Screen =
  | 'home'
  | 'play'
  | 'countdown'
  | 'weekly'
  | 'upgrade'
  | 'pause'
  | 'replace'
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
  const storageOk = ref(true)
  let readable = true
  function latestCareer() {
    // A denied read is different from a key another tab removed.
    readable = true
    for (const key of ['career.v4', 'career.v3', 'career']) {
      const raw = load(key, () => {
        readable = false
      })
      if (!readable) {
        storageOk.value = false
        return null
      }
      if (raw !== null) return raw
    }
    return null
  }
  let snapshot = latestCareer()
  const { profile, settings } = reactive(readCareer(snapshot))
  const { modern, audio, soundtrack, reduced } = toRefs(settings)
  const steering = ref<'auto' | 'keyboard' | 'mouse'>('auto')

  let attempt: ReturnType<typeof observe> | undefined
  let finishGhost: (() => void) | undefined
  let resultAt = 0
  let retrying = false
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
    if (!readable || latest === snapshot) return false
    const incoming = readCareer(latest)
    const changed = progress(incoming.profile) !== progress(readCareer(snapshot).profile)
    snapshot = latest
    storageOk.value = true
    apply(incoming)
    if (!changed && game.value?.mode === 'campaign' && settings.speed < 100) game.value.assisted = true
    if (
      changed &&
      (game.value || screen.value === 'hangar' || screen.value === 'replace' || screen.value === 'saves')
    ) {
      home()
      notice.value = 'Progress changed in another tab. The latest save is loaded.'
    }
    return changed
  }
  function persist(data: SaveData = { profile, settings }) {
    if (!readable) return false
    const next = JSON.stringify({ ...data.profile, settings: data.settings })
    if (!validCareer(next) || (data.profile === profile && snapshot !== null && !validCareer(snapshot))) {
      storageOk.value = false
      notice.value = 'Save unreadable. Export or import a backup before replacing it.'
      return false
    }
    storageOk.value = save('career.v4', next)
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
    if (m.lesson || savedWin === m) return true
    if (m.boss && (m.mode === 'campaign' || m.mode === 'arcade')) profile.encountered |= 1 << m.level.galaxy
    if (m.mode === 'arcade') {
      profile.arcadeBest = Math.max(profile.arcadeBest, m.pilot.score)
      profile.arcadeWave = Math.max(profile.arcadeWave, m.pilot.wave)
      if (m.pilot.wave > 12) profile.arcadeMedals |= 1
      if (m.pilot.wave >= 49) profile.arcadeMedals |= 2
      if (won || m.finale) profile.arcadeMedals |= 4
      persist()
      return true
    }
    if (!m.career) return true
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
      if (profile.dailyDate <= a.day) {
        if (profile.dailyDate !== a.day) profile.dailyScore = 0
        profile.dailyDate = a.day
        profile.dailyScore = Math.max(profile.dailyScore, a.score)
      }
      if (won) profile.dailyWon = true
    } else {
      saveCampaign(profile, m, won)
    }
    persist()
    return true
  }
  const count = ref(0)
  let timer = 0
  function resume() {
    if (screen.value !== 'pause' || document.hidden) return
    show('countdown')
    count.value = 3
    timer = window.setInterval(() => {
      if (document.hidden) return pause()
      if (!--count.value) show('play')
    }, 400)
  }
  function show(next: Screen) {
    clearInterval(timer)
    shareText.value = ''
    screen.value = next
    host.reset()
    notice.value = ''
    if (next === 'leave' || next === 'replace')
      nextTick(() => document.getElementById('cancel-exit')?.focus())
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
    if (m.choosing) return show('upgrade')
    if (m.lesson === 7 && m.lessonTime > 1.5) return finishLesson()
    if (m.career && !m.lesson && m.pilot.gun === 15) profile.maxGun = true
    triggerRef(game)
    if (m.state !== 'flying' && remember(m, m.state === 'won')) {
      resultAt = performance.now()
      if (m.mode === 'weekly' && m.recording) void weekly.submit(m.recording.finish())
      finishGhost?.()
      finishGhost = undefined
      attempt?.end(m.state)
      show(m.state)
      if (m.state === 'dead') nextTick(() => document.getElementById('retry')?.focus())
    }
  }
  function tutorial(manual = true) {
    replay = manual
    suspended = game.value
    if (suspended) steering.value = host.steering
    host.launch(fresh(profile), 'lesson')
    show('play')
  }
  function finishLesson() {
    const lesson = game.value!
    observe(lesson, 'lesson').emit('lesson_end', {
      step: lesson.lesson,
      replay,
      completed: lesson.lesson === 7
    })
    taught = true
    save('trained', '1')
    if (!replay) {
      host.takeoff(launch)
    } else if (suspended) {
      const run = suspended
      suspended = null
      host.resume(run)
      host.steer(steering.value)
      show('pause')
    } else home()
  }
  const weekly = reactive(
    competition((week) => {
      if (screen.value === 'weekly') launch(week.start.start, 'weekly', 0, week.start.seed)
    })
  )
  function launch(checkpoint?: Checkpoint, mode: Mission['mode'] = 'campaign', galaxy = 0, seed = 0) {
    const daily = mode === 'daily'
    if (synchronize()) return
    unlock()

    savedWin = null
    if (!checkpoint && mode === 'campaign' && !taught) return tutorial(false)
    const { ship, skin, trail } = profile
    const start = checkpoint
      ? { ...checkpoint, ship, skin, trail }
      : fresh({ ship, skin, trail }, galaxy * perGalaxy + 1, daily ? utcDay() : 0)
    if (daily) start.ship = 0
    const prior = game.value
    const list =
      retrying && prior?.mode === 'rush'
        ? prior.rush
        : Array.from({ length: 10 }, (_, i) => (i + 1) * 12).filter((_, i) => profile.encountered & (1 << i))
    if (mode === 'rush') {
      if (!list.length) return
      start.wave = list[0]
      start.gun = guns[2]
    }
    if (mode === 'boss') {
      if (!(profile.encountered & (1 << galaxy))) return
      start.wave = (galaxy + 1) * 12
      start.gun = guns[2]
    }
    baseline = { ...start }
    const first =
      !checkpoint &&
      mode === 'campaign' &&
      !load('started') &&
      !profile.kills &&
      !profile.highest &&
      !profile.checkpoint
    if (mode === 'campaign') {
      save('started', '1')
      if (!checkpoint) {
        profile.anchor = null
        profile.legacyAnchor = false
        profile.assisted = false
      }
    }
    if (mode === 'weekly' && checkpoint) Object.assign(start, checkpoint)
    host.launch(start, mode, mode === 'campaign' && !!checkpoint && profile.spent, seed)
    const m = game.value!
    if (mode === 'rush') {
      m.rush = list
      m.message(m.level.foe, 1.5, 'Boss 1 of ' + list.length)
    }
    finishGhost = ['daily', 'arcade', 'weekly'].includes(mode) ? ghosts(m) : undefined
    m.assisted = mode === 'campaign' && (profile.assisted || settings.speed < 100)
    m.priorBest =
      mode === 'campaign'
        ? m.assisted
          ? profile.assistedBest
          : profile.best
        : mode === 'daily' && start.day === profile.dailyDate
          ? profile.dailyScore
          : mode === 'arcade'
            ? profile.arcadeBest
            : 0
    attempt = observe(m, mode, first, m.assisted)
    if (retrying && prior)
      attempt.emit('retry', {
        priorMode: prior.mode,
        priorWave: prior.pilot.wave,
        type: mode,
        quick: performance.now() - resultAt <= 10000
      })
    attempt.emit('run_start', {
      entry: retrying ? (mode === 'campaign' ? 'galaxy retry' : 'retry') : checkpoint ? 'continue' : 'fresh'
    })
    m.signal?.('wave_enter')
    if (!remember(game.value!)) return
    show('play')
    sound('go')
  }
  function retry() {
    retrying = true
    const m = game.value!
    if (m.mode === 'weekly') {
      retrying = false
      home()
      show('weekly')
      void weekly.load()
      return
    }
    launch(
      m.mode === 'campaign' ? (profile.checkpoint ?? undefined) : undefined,
      m.mode,
      m.practice ? m.level.galaxy : 0
    )
    retrying = false
  }
  function pause() {
    if (screen.value === 'countdown') return show('pause')
    if (screen.value !== 'play') return
    if (game.value?.finale || game.value?.defeatTime || game.value?.lesson) return
    steering.value = host.steering
    if (remember(game.value!)) show('pause')
  }
  function home() {
    if (screen.value === 'leave') attempt?.end(game.value?.mode !== 'campaign' ? 'abandon' : 'save')
    attempt = undefined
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
  const updateReady = ref(false)
  const today = ref(utcDay())
  const dayTimer = window.setInterval(() => (today.value = utcDay()), 1000)
  const shareText = ref('')
  async function share() {
    const m = game.value!
    const date = String(m.pilot.day)
    const text = [
      'Quackvasion',
      ...(m.pilot.day
        ? ['Daily ' + date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6), m.rule, 'Wave ' + m.pilot.wave + '/6']
        : [(m.mode === 'arcade' ? 'Arcade' : 'Campaign') + ' complete', 'Wave ' + m.pilot.wave]),
      m.pilot.score.toLocaleString(),
      'https://quackvasion.win/'
    ].join(' · ')
    try {
      if (navigator.share) return await navigator.share({ text })
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
    }
    shareText.value = text
  }
  const ctrl = new AbortController()
  onMounted(() => {
    host = runtime(canvas.value!, {
      speed: () => settings.speed,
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
        if (
          event.key === null ||
          event.key === 'quackblitz.career' ||
          event.key === 'quackblitz.career.v3' ||
          event.key === 'quackblitz.career.v4'
        )
          synchronize()
      },
      events
    )
    window.addEventListener('game-update', () => (updateReady.value = true), events)
    const visibility = () => {
      today.value = utcDay()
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
          game.value.skipEnding()
          refresh(game.value)
          return
        }
        if (screen.value === 'play' && game.value?.lesson && e.code === 'Escape') return finishLesson()
        if (e.code === 'KeyQ' && screen.value === 'play') game.value?.swapWeapon()
        if (e.code === 'KeyM') toggleAudio()
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault()
          if (screen.value === 'play' || screen.value === 'countdown') pause()
          else if (screen.value === 'pause') resume()
          else if (screen.value === 'leave') show('pause')
          else if (screen.value === 'replace') show('hangar')
          else if (['settings', 'saves', 'help', 'hangar'].includes(screen.value)) back()
          else if (screen.value !== 'home') home()
        }
        if (
          (e.code === 'Enter' || e.code === 'Space') &&
          !(e.target instanceof HTMLButtonElement) &&
          !(e.target instanceof HTMLTextAreaElement) &&
          !(e.target instanceof HTMLSelectElement)
        ) {
          e.preventDefault()
          if (screen.value === 'home') launch(profile.checkpoint ?? undefined)
          else if (screen.value === 'play') game.value!.activate()
          else if (screen.value === 'pause') resume()
          else if (screen.value === 'dead') retry()
          else if (screen.value === 'won') home()
        }
      },
      events
    )
  })
  onUnmounted(() => {
    clearInterval(timer)
    clearInterval(dayTimer)
    ctrl.abort()
    player.value?.(null, 0)
    host.destroy()
  })
  return {
    choose(index: number) {
      if (screen.value !== 'upgrade') return
      game.value!.choose(index)
      if (!game.value!.choosing) show('play')
    },
    weekly,
    available,
    openWeekly() {
      show('weekly')
      void weekly.load()
    },
    toggleGhost() {
      if (game.value) {
        game.value.hideGhost = !game.value.hideGhost
        triggerRef(game)
      }
    },
    clearGhost() {
      if (clearGhost() && game.value) {
        game.value.trackGhost = undefined
        triggerRef(game)
      }
    },
    updateReady,
    share,
    shareText,
    today,
    count,
    resume,
    tutorial,
    finishLesson,
    steering,
    steer(mode: typeof steering.value) {
      steering.value = mode
      host.steer(mode)
    },
    skipVictory() {
      if (game.value?.finale) {
        game.value.skipEnding()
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
    speed(value: number) {
      if (synchronize()) return
      settings.speed = value
      const m = game.value
      if (m?.mode === 'campaign' && value < 100 && !m.assisted) {
        m.assisted = profile.assisted = true
        m.priorBest = profile.assistedBest
      }
      persist()
    },
    toggleMotion,
    toggleFull
  }
}
