<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGame } from './ui/useGame'
import { hearts, badges, shipImage } from './graphics/masters'
import { dailyRule, ships, galaxies, colors, clockText, milestone, weapons, perGalaxy } from './engine/content'
import Guide from './ui/Guide.vue'
import Hangar from './ui/Hangar.vue'
import SavePanel from './ui/SavePanel.vue'
import Icon from './ui/Icon.vue'
import Segmented from './ui/Segmented.vue'

const effects = [
  ['Shield', '◆'],
  ['Wingmen', '✦'],
  ['Freeze', '❄'],
  ['Bubble', '◉'],
  ['Afterburner', '»'],
  ['Magnet', '∩']
] as const
const canvas = ref<HTMLCanvasElement | null>(null)
const {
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
  toggleGhost,
  weekly,
  openWeekly,
  clearGhost,
  updateReady,
  choose,
  shareText,
  share,
  today,
  count,
  resume,
  pause,
  show,
  launch,
  retry,
  tutorial,
  finishLesson,
  steer,
  steering,
  skipVictory,
  home,
  customize,
  restore,
  graphics,
  toggleAudio,
  setVolume,
  musicVolume,
  effectsVolume,
  speed,
  toggleMotion,
  toggleFull
} = useGame(canvas)
const speeds = [100, 85, 70].map((n) => [n, n + '%'] as const)
const controls = [
  ['auto', 'Auto'],
  ['keyboard', 'Keyboard'],
  ['mouse', 'Mouse']
] as const
const waveName = (wave: number) => galaxies[Math.floor((wave - 1) / perGalaxy)][0] + ' · Wave ' + wave
// How far into the current galaxy the run got, counting the wave it ended on.
const reached = computed(() => ((game.value?.pilot.wave ?? 1) - 1) % perGalaxy + 1)
const retryLabel = computed(() => {
  const m = game.value
  if (!m) return ''
  if (m.mode === 'weekly') return 'Weekly results'
  if (m.mode === 'campaign')
    return profile.legacyAnchor ? 'Retry wave ' + profile.anchor?.wave : 'Retry galaxy ' + (m.level.galaxy + 1)
  return m.practice ? 'Practice again' : 'Retry ' + m.mode
})
const retryHint = computed(() =>
  game.value?.mode === 'campaign' && profile.checkpoint ? 'Starts again at wave ' + profile.checkpoint.wave : ''
)
// Campaign and Arcade end on the last boss; every other win is a shorter clear.
const finished = computed(() => ['campaign', 'arcade'].includes(game.value?.mode ?? ''))
const victory = computed(() => {
  const m = game.value!
  const done = (n: number, color?: string) =>
    Array.from({ length: n }, (_, i) => color ?? galaxies[i % galaxies.length][1])
  if (finished.value)
    return {
      kicker: m.mode === 'arcade' ? 'Arcade complete' : 'Campaign complete',
      title: 'Victory!',
      detail: m.level.foe + ' defeated · ' + galaxies.length + ' galaxies freed',
      dots: done(galaxies.length),
      dotsLabel: 'All ' + galaxies.length + ' galaxies cleared',
      action: 'Boss Rush',
      hint: 'Every boss you met, back to back'
    }
  if (m.pilot.day)
    return {
      kicker: 'Daily challenge',
      title: 'Daily clear!',
      detail: m.rule,
      dots: done(6, m.level.color),
      dotsLabel: 'All 6 daily waves cleared',
      action: 'Share',
      hint: ''
    }
  if (m.mode === 'rush')
    return {
      kicker: 'Boss Rush',
      title: 'Rush clear!',
      detail: m.rush.length + ' bosses beaten',
      dots: m.rush.map((wave) => galaxies[wave / perGalaxy - 1][1]),
      dotsLabel: m.rush.length + ' bosses beaten',
      action: 'Retry rush',
      hint: ''
    }
  return {
    kicker: m.practice ? 'Practice' : 'Weekly challenge',
    title: m.practice ? 'Practice clear!' : 'Weekly clear!',
    detail: m.level.foe + ' defeated',
    dots: [],
    dotsLabel: '',
    action: m.practice ? 'Practice again' : 'Weekly results',
    hint: ''
  }
})
function victoryAction() {
  const m = game.value!
  if (finished.value) launch(undefined, 'rush')
  else if (m.pilot.day) share()
  else retry()
}
const activeEffects = computed(() => effects.filter(([name]) => game.value?.timers[name]))
const status = computed(() => {
  const m = game.value
  if (!m) return ''
  return [
    ...activeEffects.value.map(([name]) => name),
    m.blitz ? 'Blitz active' : m.pilot.charge === 100 ? 'Blitz ready' : ''
  ]
    .filter(Boolean)
    .join(', ')
})
const goal = computed(() => {
  const m = game.value
  if (!m || m.mode !== 'campaign') return ''
  const ship = ships.find((s) => s.unlock > profile.unlocked)
  return (
    'Beat ' +
    m.level.foe +
    ' on wave ' +
    (m.level.galaxy + 1) * 12 +
    (ship?.unlock === m.level.galaxy + 1 ? ' to unlock ' + ship.name : '')
  )
})
const comparison = computed(() => {
  const m = game.value
  if (!m || !['campaign', 'daily', 'arcade'].includes(m.mode)) return ''
  const diff = m.pilot.score - m.priorBest
  return !m.priorBest
    ? 'First score'
    : diff > 0
      ? 'New best +' + diff
      : diff === 0
        ? 'Best matched'
        : 1 - diff + ' to beat your best'
})
const lessons = [
  '',
  'Fly under the green ring. Clear rings for power-ups.',
  'Catch the star for points.',
  'Catch the arrow to power up.',
  'Your shots spread wider!',
  'Dodge sideways. Close dodges charge Blitz.',
  'Clear the eggs with Blitz!',
  'Ready for takeoff!'
]
const touch = matchMedia('(pointer:coarse)').matches

function cycleFocus(event: KeyboardEvent) {
  const panel = event.currentTarget as HTMLElement
  const stops = panel.querySelectorAll<HTMLElement>(
    'button:enabled, input:enabled,select:enabled, [tabindex="0"]'
  )
  const first = stops[0],
    last = stops[stops.length - 1]
  if (!first) return
  const edge = event.shiftKey ? first : last
  if (event.target === edge || (event.shiftKey && event.target === panel)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }
}
</script>
<template>
  <main
    :class="{ competition: game?.mode === 'weekly', pixel: !modern, quiet: reduced }"
    aria-label="Quackvasion"
  >
    <canvas ref="canvas" aria-label="Quackvasion flight arena"></canvas>
    <template v-if="screen === 'home'">
      <div class="best">
        Best <b>{{ String(profile.best).padStart(6, '0') }}</b>
      </div>
      <small v-if="updateReady" role="status">Update ready. Close all game tabs to update.</small>
      <h1 class="sr">Quackvasion</h1>
      <nav class="menu" aria-label="Main menu">
        <button
          class="primary"
          :aria-label="profile.checkpoint ? 'Continue' : 'Play'"
          :aria-describedby="profile.checkpoint ? 'checkpoint' : undefined"
          @click="launch(profile.checkpoint ?? undefined)"
        >
          <Icon name="play" />
          <span class="stack">
            {{ profile.checkpoint ? 'Continue' : 'Play' }}
            <small v-if="profile.checkpoint" id="checkpoint">{{ waveName(profile.checkpoint.wave) }}</small>
          </span>
        </button>
        <div class="tiles">
          <button
            class="tile daily-link"
            aria-label="Daily · 6 waves"
            aria-describedby="daily-detail"
            @click="launch(undefined, 'daily')"
          >
            <Icon name="calendar" />
            <span class="stack">
              Daily
              <small id="daily-detail"
                >{{ dailyRule(today)
                }}<template v-if="profile.dailyDate === today">
                  · Best {{ profile.dailyScore.toLocaleString() }}</template
                ><span v-else class="sr"> · not played today</span></small
              >
            </span>
            <i v-if="profile.dailyDate !== today" class="new" aria-hidden="true">New</i>
          </button>
          <button class="tile" aria-label="Hangar" @click="open('hangar')"><Icon name="ship" />Hangar</button>
          <button class="tile" aria-label="How to play" @click="open('help')"><Icon name="pad" />How to play</button>
        </div>
      </nav>
      <div class="home-graphics" role="group" aria-label="Graphics">
        <button
          v-for="(name, i) in ['Modern', 'Retro']"
          :key="name"
          :aria-pressed="modern === (i === 0)"
          @click="graphics(i === 0)"
        >
          <Icon name="check" />{{ name }}
        </button>
        <button
          class="change-style"
          :aria-label="modern ? 'Switch to Retro' : 'Switch to Modern'"
          @click="graphics(!modern)"
        >
          <img :src="previews[modern ? 1 : 0]" :class="{ crisp: modern }" alt="" />
          {{ modern ? 'Retro' : 'Modern' }}
        </button>
      </div>
    </template>
    <nav
      v-if="screen === 'home' || (screen === 'play' && !game?.lesson && !game?.finale)"
      class="quick"
      :class="{ small: game }"
      aria-label="Quick controls"
    >
      <button v-if="!game" class="icon" aria-label="Settings" title="Settings" @click="open('settings')">
        <Icon name="settings" />
      </button>
      <button
        class="icon"
        :aria-label="audio ? 'Mute' : 'Unmute'"
        :title="audio ? 'Mute (M)' : 'Unmute (M)'"
        @click="toggleAudio"
      >
        <Icon :name="audio ? 'sound' : 'mute'" />
      </button>
      <button
        v-if="!game && fullscreen"
        class="icon"
        :aria-label="full ? 'Exit fullscreen' : 'Fullscreen'"
        @click="toggleFull"
      >
        <Icon :name="full ? 'exit' : 'full'" />
      </button>
      <button
        v-if="game && !game.finale && !game.lesson"
        class="icon"
        aria-label="Pause"
        title="Pause (P)"
        @click="pause"
      >
        <Icon name="pause" />
      </button>
    </nav>
    <div v-if="game?.lesson && screen === 'play'" class="coach">
      <b>{{
        game.lesson === 1
          ? touch
            ? 'Drag to fly'
            : 'Mouse · Arrows · WASD'
          : game.lesson < 4
            ? 'Collect'
            : game.lesson === 5
              ? 'Dodge'
              : 'Flight school'
      }}</b>
      <span>{{ lessons[game.lesson] }}</span>
      <meter
        v-if="game.lesson === 5 || game.lesson === 6"
        min="0"
        max="100"
        :value="game.pilot.charge"
        aria-label="Training Blitz charge"
      ></meter>
      <button v-if="game.lesson === 6" class="training-blitz" @click="game.activate()">
        ⚡ {{ game.pilot.charge }}% ·
        {{
          game.device === 'touch' || touch ? 'Tap' : game.device === 'keyboard' ? 'Space' : 'Space / Click'
        }}
      </button>
      <button @click="finishLesson">Skip</button>
    </div>
    <button v-else-if="game?.finale && screen === 'play'" class="skip-ending" @click="skipVictory">
      Skip
    </button>
    <template v-else-if="game && screen === 'play'">
      <div class="hud">
        <div class="score">
          {{ String(game.pilot.score).padStart(6, '0') }}
          <div class="hearts" :aria-label="game.pilot.lives + ' lives'">
            <template v-for="n in 5" :key="n">
              <img
                v-if="modern"
                class="heart"
                :class="{
                  gain: game.restored && game.pilot.lives === n,
                  lost: game.hurt && game.pilot.lives + 1 === n
                }"
                :src="hearts[Number(n <= game.pilot.lives)]"
                alt=""
              />
              <span v-else :style="{ opacity: n <= game.pilot.lives ? 1 : 0.32 }">♥</span>
            </template>
            <small>+1 at {{ (Math.floor(game.pilot.score / milestone) + 1) * 50 }}k</small>
          </div>
        </div>
        <div class="wave">
          <strong
            ><span v-if="game.practice" class="practice-prefix">Practice </span
            >{{ game.pilot.day ? 'Daily ' : '' }}Wave {{ game.pilot.wave
            }}<span v-if="game.pilot.day"> / 6</span></strong
          >
          <small :style="{ color: game.level.color }">{{
            game.boss
              ? game.level.foe + ' · ' + game.phase + (game.level.galaxy === 9 ? '/4' : '/2')
              : game.clearing
                ? game.bossDelay
                  ? 'Incoming!'
                  : 'Clear the field'
                : game.level.name
          }}</small>
        </div>
        <div
          v-if="game.boss && game.enemies[0]?.kind === 'Boss'"
          class="hp"
          :style="{ opacity: Math.min(1, game.age) }"
        >
          <i
            v-for="tick in game.level.galaxy === 9 ? [70, 40, 15] : [50]"
            :key="tick"
            :style="{ left: tick + '%' }"
          ></i>
          <div :style="{ width: (100 * game.enemies[0].hp) / game.enemies[0].max + '%' }"></div>
        </div>
        <div v-else-if="!game.boss" class="timer">
          <div ref="waveFill" :style="{ background: game.level.color }"></div>
        </div>
      </div>
      <div
        v-if="game.bannerTime > 0 && game.banner !== game.level.name"
        class="announcement"
        :class="{ compact: game.compactBanner, entrance: game.boss && game.banner === game.level.foe }"
        role="status"
        :style="{ opacity: Math.min(1, game.bannerTime * 4) }"
      >
        <strong>{{ game.banner }}</strong
        ><span>{{ game.sub }}</span>
      </div>
      <div v-if="!game.defeatTime" class="effects" :class="{ crowded: activeEffects.length > 2 }">
        <template v-for="([name, icon], i) in effects" :key="name">
          <Transition name="fade">
            <span
              v-if="game.timers[name]"
              :style="{ color: colors[name] }"
              :class="{ ending: i > 0 && game.timers[name] <= 1 }"
              :aria-label="name + ' ' + (i ? Math.ceil(game.timers[name]) + ' seconds' : 'active')"
            >
              {{ icon }}<b>{{ name }}</b
              >{{ i ? Math.ceil(game.timers[name]) + 's' : '' }}
            </span>
          </Transition>
        </template>
        <div class="sr" role="status">{{ status }}</div>
      </div>
      <footer v-if="!game.defeatTime">
        <button
          v-if="game.canBlitz"
          aria-label="Activate Blitz"
          class="blitz"
          :class="{
            skim: game.streak && game.tickId - game.streak.tick < 18,
            ready: game.pilot.charge === 100,
            active: game.blitz
          }"
          @click="
            game.activate()
            ;($event.currentTarget as HTMLButtonElement).blur()
          "
        >
          <span
            ><Icon name="bolt" />
            {{
              game.blitz
                ? 'Blitz ' + game.blitz.toFixed(1) + 's'
                : (touch ? 'Tap' : 'Space') +
                  ' · ' +
                  (game.pilot.charge === 100 ? 'Ready' : Math.floor(game.pilot.charge) + '%')
            }}</span
          >
        </button>
        <span v-else>{{ game.level.stage === 'Treasure' ? 'Catch stars' : 'Dodge rocks' }}</span>
        <strong class="combo" :class="{ idle: game.combo < 2 }" :aria-hidden="game.combo < 2"
          ><b>{{ Math.max(2, game.combo) }}×</b> <span>combo</span></strong
        >
        <button
          v-if="game.canFire && game.alternate"
          class="swap weapon-level"
          :class="{ upgraded: game.upgradeTime > 0.22 }"
          :aria-label="
            'Switch to ' + game.alternate + ', currently ' + game.pilot.weapon + ' level ' + game.tier
          "
          aria-keyshortcuts="Q"
          @click="
            game.swapWeapon()
            ;($event.currentTarget as HTMLButtonElement).blur()
          "
        >
          <img :src="badges[weapons.indexOf(game.pilot.weapon)]" class="badge" alt="" />
          <span :style="{ color: colors[game.pilot.weapon] }"
            ><span class="weapon-name">{{ game.pilot.weapon }} · </span>Lv {{ game.tier }}
            <small
              >{{ touch ? 'Tap' : 'Q' }} ⇄<span class="weapon-name"> {{ game.alternate }}</span></small
            >
          </span>
        </button>
        <span
          v-else-if="game.canFire"
          class="weapon-level"
          :class="{ upgraded: game.upgradeTime > 0.22 }"
          :style="{ color: colors[game.pilot.weapon] }"
          ><img :src="badges[weapons.indexOf(game.pilot.weapon)]" class="badge" alt="" />
          <span><span class="weapon-name">{{ game.pilot.weapon }} · </span>Lv {{ game.tier }}</span></span
        >
      </footer>
      <div
        v-if="game.boss && game.level.galaxy === 9 && game.phase === 1 && !game.bannerTime"
        class="seal-count"
      >
        {{
          game.enemies.some((e) => e.role === 'seal')
            ? 'Break both seals · ' + (2 - game.enemies.filter((e) => e.role === 'seal').length) + '/2'
            : 'Strike the hull'
        }}
      </div>
    </template>
    <div v-if="screen === 'countdown'" class="countdown" role="status" aria-live="assertive">
      Resume in {{ count }}
    </div>
    <div v-else-if="screen !== 'home' && screen !== 'play'" class="shade">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabindex="-1"
        class="panel"
        :class="screen"
        @keydown.tab="cycleFocus"
      >
        <template v-if="screen === 'weekly'">
          <h2 id="dialog-title">Weekly challenge</h2>
          <div class="panel-body">
            <p role="status">{{ weekly.status }}</p>
            <template v-if="weekly.week">
              <h3>
                {{ weekly.week.id }} · Waves {{ weekly.week.start.start.wave }}–{{ weekly.week.endWave }}
              </h3>
              <p>Comet · Pulse Lv 1 · 480 × 300 · 100% · Normal</p>
              <p>
                Three attempts per guest until Monday 00:00 UTC. Starting uses one, even if you disconnect.
              </p>
              <button v-if="weekly.pending()" class="back" :disabled="weekly.busy" @click="weekly.submit()">
                Retry submission
              </button>
              <button
                v-else
                class="primary compact"
                :disabled="weekly.busy || !weekly.week.remaining"
                @click="weekly.start"
              >
                Start · {{ weekly.week.remaining }} left
              </button>
              <p v-if="weekly.board?.own">
                Your best · {{ weekly.board.own.score }} points · Rank {{ weekly.board.own.rank }}
              </p>
              <small v-for="row in weekly.board?.rows" :key="row.alias"
                >{{ row.rank }}. {{ row.alias }} · {{ row.completed }} {{ row.completed === 1 ? 'wave' : 'waves' }} ·
                {{ row.score }} points ·
                {{ (row.ticks / 60).toFixed(1) }}s</small
              >
            </template>
            <button class="back" :disabled="weekly.busy" @click="weekly.load">Refresh</button>
          </div>
          <button class="back" @click="home">Main menu</button>
        </template>
        <template v-else-if="screen === 'upgrade' && game">
          <h2 id="dialog-title">Choose one for this run</h2>
          <div class="panel-body">
            <template
              v-for="(label, i) in [
                'Scrambled Eggs · 15% chance of a star per cleared egg, up to 3',
                'Overclock · 4.2s Blitz, 20% less charge',
                'Last Stand · Double fire rate at one heart'
              ]"
              :key="i"
            >
              <button v-if="!game.traits.has(i)" class="back" @click="choose(i)">{{ label }}</button>
            </template>
            <button class="back" @click="choose(-1)">Skip</button>
          </div>
        </template>
        <template v-else-if="screen === 'settings'">
          <h2 id="dialog-title">Settings</h2>
          <div class="panel-body">
            <button class="row guide-link" aria-label="How to play" @click="open('help')">
              How to play ›
            </button>
            <h3 class="section">Graphics</h3>
            <div class="options">
              <button
                v-for="(name, i) in ['Modern', 'Retro']"
                :key="name"
                :aria-pressed="modern === (i === 0)"
                @click="graphics(i === 0)"
              >
                <Icon v-if="modern === (i === 0)" name="check" />
                <img :src="previews[i]" :class="{ crisp: i === 1 }" alt="" />{{ name }}
              </button>
            </div>
            <Segmented
              label="Game speed"
              hint="Campaign and Practice only"
              :options="speeds"
              :value="settings.speed"
              @pick="speed"
            />
            <button class="row switch" role="switch" :aria-checked="audio" @click="toggleAudio">
              Sound<i />
            </button>
            <label class="row volume">
              Music
              <input
                type="range"
                min="0"
                max="100"
                :disabled="!audio"
                :value="soundtrack ? musicVolume : 0"
                @input="setVolume('music', $event)"
              />
            </label>
            <label class="row volume">
              Effects
              <input
                type="range"
                min="0"
                max="100"
                :disabled="!audio"
                :value="effectsVolume"
                @input="setVolume('effects', $event)"
              />
            </label>
            <button class="row switch" role="switch" :aria-checked="reduced" @click="toggleMotion">
              Reduce motion<i />
            </button>
          </div>
          <div class="panel-actions">
            <button id="save-data" class="back" @click="show('saves')">Save data</button>
            <button class="primary compact" @click="back">Done</button>
          </div>
        </template>
        <SavePanel
          v-else-if="screen === 'saves'"
          :profile="profile"
          :settings="settings"
          :paused="!!game"
          :storage-ok="storageOk"
          :restore="restore"
          @clear="clearGhost"
          @back="back"
        />
        <Guide :reduced="reduced" v-else-if="screen === 'help'" @replay="tutorial()" @close="back" />
        <Hangar
          :reduced="reduced"
          :today="today"
          @restart="show('replace')"
          v-else-if="screen === 'hangar'"
          :profile="profile"
          @customize="customize"
          @launch="(galaxy, daily) => launch(undefined, daily ? 'daily' : 'practice', galaxy)"
          @weekly="openWeekly"
          @mode="(mode, galaxy) => launch(undefined, mode, galaxy)"
          @close="back"
        />
        <template v-else-if="screen === 'replace'">
          <h2 id="dialog-title">Replace campaign?</h2>
          <p>
            Start at wave 1 and lose your wave {{ profile.checkpoint?.wave }} save and retry point. Keep your
            records and unlocks.
          </p>
          <div class="panel-actions">
            <button id="cancel-exit" class="back" @click="show('hangar')">Cancel</button>
            <button class="primary compact" @click="launch()">Start over</button>
          </div>
        </template>
        <template v-else-if="screen === 'leave' && game">
          <h2 id="dialog-title">{{ game.pilot.day ? 'End daily run?' : 'Return to menu?' }}</h2>
          <p>
            {{
              game.mode !== 'campaign' && !game.pilot.day
                ? 'Your campaign stays saved.'
                : game.pilot.day
                  ? 'This attempt will end.'
                  : 'Continue will restart wave ' + game.pilot.wave + ' from the beginning.'
            }}
          </p>
          <div class="panel-actions">
            <button id="cancel-exit" class="back" @click="show('pause')">Back to pause</button>
            <button class="primary compact" @click="home">
              {{ game.mode === 'campaign' ? 'Save & exit' : game.practice ? 'Exit' : 'End run' }}
            </button>
          </div>
        </template>
        <template v-else-if="game && screen === 'pause'">
          <h2 id="dialog-title">Paused</h2>
          <div class="panel-body">
            <small v-if="game.mode === 'weekly'">{{ weekly.status }}</small>
            <small v-if="game.mode === 'rush'">Boss Rush · {{ game.beaten }}/{{ game.rush.length }} beaten</small>
            <small v-if="game.assisted">Assisted Campaign</small>
            <small v-if="game.pilot.day">{{ game.rule }}</small>
            <div class="pause-run">
              <h3>{{ game.level.name }} · Wave {{ game.pilot.wave }}</h3>
              <dl class="stats four">
                <div>
                  <dt>Score</dt>
                  <dd>{{ game.pilot.score.toLocaleString() }}</dd>
                </div>
                <div>
                  <dt>Kills</dt>
                  <dd>{{ game.pilot.kills.toLocaleString() }}</dd>
                </div>
                <div>
                  <dt>Perfect</dt>
                  <dd>{{ game.pilot.perfect }}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>{{ clockText(game.pilot.time) }}</dd>
                </div>
              </dl>
              <button class="primary compact" @click="resume">Resume</button>
            </div>
            <div class="pause-options">
              <button v-if="game.trackGhost" class="back" @click="toggleGhost">
                {{ game.hideGhost ? 'Show' : 'Hide' }} ghost
              </button>
              <Segmented
                v-if="game.variableSpeed"
                label="Game speed"
                :options="speeds"
                :value="settings.speed"
                @pick="speed"
              />
              <Segmented label="Controls" :options="controls" :value="steering" @pick="steer" />
              <div class="links">
                <button aria-label="Settings" @click="open('settings')">
                  <Icon name="settings" />Settings</button
                ><button aria-label="How to play" @click="open('help')"><Icon name="pad" />How to play</button>
              </div>
            </div>
          </div>
          <div class="panel-actions">
            <button class="back" @click="show('leave')">Main menu</button>
          </div>
        </template>
        <template v-else-if="game && screen === 'dead'">
          <img v-if="previews.length" class="mascot" :class="{ crisp: !modern }" :src="previews[modern ? 0 : 1]" alt="" />
          <h2 id="dialog-title">Game over</h2>
          <div class="panel-body">
            <small v-if="game.mode === 'weekly'">{{ weekly.status }}</small>
            <button
              class="back"
              v-if="game.mode === 'weekly' && weekly.pending() && !weekly.busy"
              @click="weekly.submit()"
            >
              Retry submission
            </button>
            <small v-if="game.mode === 'rush'">Boss Rush · {{ game.beaten }}/{{ game.rush.length }} beaten</small>
            <small v-if="game.assisted">Assisted Campaign</small>
            <small v-if="game.pilot.day">{{ game.rule }}</small>
            <div class="result">
            <p class="cause">{{ game.cause }}</p>
            <h3>{{ game.level.name }} · Wave {{ game.pilot.wave }}</h3>
            <div class="total">{{ game.pilot.score.toLocaleString() }}</div>
            <p v-if="comparison" class="compare" :class="{ best: comparison.startsWith('New best') }">
              {{ comparison }}
            </p>
            <dl class="stats">
              <div>
                <dt>Kills</dt>
                <dd>{{ game.pilot.kills.toLocaleString() }}</dd>
              </div>
              <div>
                <dt>Perfect</dt>
                <dd>{{ game.pilot.perfect }}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{{ clockText(game.pilot.time) }}</dd>
              </div>
            </dl>
            </div>
            <div class="next">
            <div v-if="goal" class="goal">
              <p>
                <span>{{ goal }}</span
                ><span class="goal-count">{{ reached }} / {{ perGalaxy }}</span>
              </p>
              <div
                class="track"
                role="img"
                :aria-label="'Reached wave ' + reached + ' of ' + perGalaxy + ' in ' + game.level.name"
                :style="{ '--tint': game.level.color }"
              >
                <i v-for="n in perGalaxy" :key="n" :class="{ reached: n <= reached, boss: n === perGalaxy }"></i>
              </div>
            </div>
            <button
              id="retry"
              class="primary compact"
              :aria-label="retryLabel"
              :aria-describedby="retryHint ? 'retry-hint' : undefined"
              @click="retry"
            >
              <Icon name="retry" />
              <span class="stack"
                >{{ retryLabel }}<small v-if="retryHint" id="retry-hint">{{ retryHint }}</small></span
              >
            </button>
            <button
              v-if="!game.practice && !game.pilot.day && profile.encountered & (1 << game.level.galaxy)"
              class="back secondary"
              @click="launch(undefined, 'boss', game.level.galaxy)"
            >
              Practice {{ game.level.foe }} · Pulse Lv 3
            </button>
            </div>
          </div>
          <div class="panel-actions">
            <button v-if="game.pilot.day" class="back" @click="share">Share</button>
            <textarea
              v-if="shareText"
              readonly
              @focus="($event.target as HTMLTextAreaElement).select()"
              :value="shareText"
              aria-label="Copy result"
            ></textarea>
            <button class="back" @click="home">Main menu</button>
          </div>
        </template>
        <template v-else-if="game">
          <img
            v-if="finished"
            class="mascot ship"
            :src="shipImage(profile.ship, profile.skin, profile.trail)"
            alt=""
          />
          <p class="kicker" :style="{ color: finished ? 'var(--mint)' : game.level.color }">{{ victory.kicker }}</p>
          <h2 id="dialog-title">{{ victory.title }}</h2>
          <div class="panel-body">
            <small v-if="game.mode === 'weekly'">{{ weekly.status }}</small>
            <button
              class="back"
              v-if="game.mode === 'weekly' && weekly.pending() && !weekly.busy"
              @click="weekly.submit()"
            >
              Retry submission
            </button>
            <small v-if="game.assisted">Assisted Campaign</small>
            <div class="result">
            <p v-if="victory.detail" class="subtitle">{{ victory.detail }}</p>
            <div v-if="victory.dots.length" class="dots" role="img" :aria-label="victory.dotsLabel">
              <i v-for="(color, i) in victory.dots" :key="i" :style="{ background: color }"><Icon name="check" /></i>
            </div>
            <div class="total">{{ game.pilot.score.toLocaleString() }}</div>
            <p v-if="comparison" class="compare" :class="{ best: comparison.startsWith('New best') }">
              <Icon v-if="comparison.startsWith('New best')" name="trophy" />{{ comparison }}
            </p>
            <dl class="stats" :class="{ four: finished }">
              <div v-if="finished">
                <dt>Waves</dt>
                <dd>{{ game.pilot.wave }}</dd>
              </div>
              <div>
                <dt>Kills</dt>
                <dd>{{ game.pilot.kills.toLocaleString() }}</dd>
              </div>
              <div>
                <dt>Perfect</dt>
                <dd>{{ game.pilot.perfect }}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{{ clockText(game.pilot.time) }}</dd>
              </div>
            </dl>
            </div>
            <div class="next">
            <button
              class="primary compact"
              :aria-label="victory.action"
              :aria-describedby="victory.hint ? 'victory-hint' : undefined"
              @click="victoryAction"
            >
              <Icon :name="game.pilot.day ? 'share' : 'play'" />
              <span class="stack"
                >{{ victory.action }}<small v-if="victory.hint" id="victory-hint">{{ victory.hint }}</small></span
              >
            </button>
            <textarea
              v-if="shareText"
              readonly
              @focus="($event.target as HTMLTextAreaElement).select()"
              :value="shareText"
              aria-label="Copy result"
            ></textarea>
            </div>
          </div>
          <div class="panel-actions">
            <button v-if="finished" class="back secondary" @click="share">Share result</button>
            <button class="back" @click="home">Main menu</button>
          </div>
        </template>
      </section>
      <div v-if="screen === 'won' && finished" class="confetti" aria-hidden="true">
        <i v-for="n in 8" :key="n"></i>
      </div>
    </div>
    <div
      v-if="notice || (!storageOk && screen !== 'play' && screen !== 'saves')"
      role="status"
      class="warning"
    >
      {{ notice || 'Storage unavailable. Export your save before closing this tab.' }}
    </div>
  </main>
</template>
