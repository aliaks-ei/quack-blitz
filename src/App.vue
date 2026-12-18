<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGame } from './ui/useGame'
import { hearts, badges } from './graphics/masters'
import { dailyRule, ships, galaxies, colors, clockText, milestone, weapons } from './engine/content'
import Guide from './ui/Guide.vue'
import Hangar from './ui/Hangar.vue'
import SavePanel from './ui/SavePanel.vue'
import Icon from './ui/Icon.vue'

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
const expanded = ref(false)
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
        <button class="primary" @click="launch(profile.checkpoint ?? undefined)">
          <Icon name="play" />{{ profile.checkpoint ? 'Continue' : 'Play' }}
        </button>
        <small v-if="profile.checkpoint"
          >Wave {{ profile.checkpoint.wave }} · Retry {{ profile.legacyAnchor ? 'legacy ' : '' }}wave
          {{ profile.anchor?.wave }}</small
        >
        <button class="daily-link" aria-label="Daily · 6 waves" @click="launch(undefined, 'daily')">
          Daily · 6 waves
          <small
            >{{ dailyRule(today) }} · Best {{ profile.dailyDate === today ? profile.dailyScore : 0 }}</small
          >
        </button>
        <div class="links">
          <button aria-label="How to play" @click="open('help')"><Icon name="pad" />How to play</button>
          <button aria-label="Hangar" @click="open('hangar')"><Icon name="ship" />Hangar</button>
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
        <strong v-if="game.combo >= 2">{{ game.combo }}× combo</strong>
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
            >{{ game.pilot.weapon }} · Lv {{ game.tier }}
            <small>{{ touch ? 'Tap' : 'Q' }} ⇄ {{ game.alternate }}</small>
          </span>
        </button>
        <span
          v-else-if="game.canFire"
          class="weapon-level"
          :class="{ upgraded: game.upgradeTime > 0.22 }"
          :style="{ color: colors[game.pilot.weapon] }"
          ><img :src="badges[weapons.indexOf(game.pilot.weapon)]" class="badge" alt="" />
          {{ game.pilot.weapon }} · Lv {{ game.tier }}</span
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
            <h3 class="graphics-speed">
              Graphics
              <label
                >Speed
                <select
                  aria-label="Campaign and Practice speed"
                  :value="settings.speed"
                  @change="speed(Number(($event.target as HTMLSelectElement).value))"
                >
                  <option v-for="n in [100, 85, 70]" :key="n" :value="n">{{ n }}%</option>
                </select>
              </label>
            </h3>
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
        <template v-else-if="game">
          <h2 id="dialog-title">
            {{
              screen === 'pause'
                ? 'Paused'
                : screen === 'dead'
                  ? 'Game over'
                  : game.practice
                    ? 'Practice clear!'
                    : game.mode === 'rush'
                      ? 'Rush clear!'
                      : game.pilot.day
                        ? 'Daily clear!'
                        : 'Galaxy ace!'
            }}
          </h2>
          <div class="panel-body">
            <small v-if="game.mode === 'weekly'">{{ weekly.status }}</small>
            <button
              class="back"
              v-if="game.mode === 'weekly' && weekly.pending() && !weekly.busy"
              @click="weekly.submit()"
            >
              Retry submission
            </button>
            <small v-if="game.mode === 'rush'"
              >Boss Rush · {{ game.beaten }}/{{ game.rush.length }} beaten</small
            >
            <small v-if="game.assisted">Assisted Campaign</small>
            <small v-if="game.pilot.day">{{ game.rule }}</small>
            <h3>{{ game.level.name }} · Wave {{ game.pilot.wave }}</h3>
            <button
              v-if="screen === 'pause'"
              class="run-score"
              :aria-expanded="expanded"
              @click="expanded = !expanded"
            >
              {{ expanded ? '▾' : '▸' }} {{ game.pilot.score.toLocaleString() }} points
            </button>
            <div v-else class="total">{{ game.pilot.score.toLocaleString() }}</div>
            <p v-if="screen === 'won'">{{ comparison }}</p>
            <p v-if="screen !== 'pause' || expanded">
              {{ game.pilot.kills }} kills · {{ game.pilot.perfect }} perfect ·
              {{ clockText(game.pilot.time) }}
            </p>
            <template v-if="screen === 'pause'">
              <button class="primary compact" @click="resume">Resume</button>
              <h3>Controls</h3>
              <button v-if="game.trackGhost" class="back" @click="toggleGhost">
                {{ game.hideGhost ? 'Show' : 'Hide' }} ghost
              </button>
              <label v-if="game.variableSpeed"
                >Speed
                <select
                  :value="settings.speed"
                  @change="speed(Number(($event.target as HTMLSelectElement).value))"
                >
                  <option v-for="n in [100, 85, 70]" :key="n" :value="n">{{ n }}%</option>
                </select>
              </label>
              <div class="options" aria-label="Controls">
                <button
                  v-for="mode in ['auto', 'keyboard', 'mouse'] as const"
                  :key="mode"
                  :aria-pressed="steering === mode"
                  @click="steer(mode)"
                >
                  {{ mode === 'auto' ? 'Auto' : mode === 'keyboard' ? 'Keyboard' : 'Mouse' }}
                </button>
              </div>
              <div class="links">
                <button aria-label="Settings" @click="open('settings')">
                  <Icon name="settings" />Settings</button
                ><button aria-label="How to play" @click="open('help')">How to play</button>
              </div>
            </template>
            <template v-if="screen === 'dead'">
              <b>{{ game.cause }}</b>
              <p v-if="comparison">{{ comparison }}</p>
              <button id="retry" class="primary compact" @click="retry">
                {{
                  game.mode === 'weekly'
                    ? 'Weekly results'
                    : game.mode === 'campaign'
                      ? profile.legacyAnchor
                        ? 'Retry wave ' + profile.anchor?.wave
                        : 'Retry galaxy ' + (game.level.galaxy + 1)
                      : game.practice
                        ? 'Practice again'
                        : 'Retry ' + game.mode
                }}
              </button>
              <small v-if="goal">{{ goal }}</small>
              <button
                v-if="!game.practice && !game.pilot.day && profile.encountered & (1 << game.level.galaxy)"
                class="back"
                @click="launch(undefined, 'boss', game.level.galaxy)"
              >
                Practice {{ game.level.foe }} · Pulse Lv 3
              </button>
            </template>
          </div>
          <div class="panel-actions">
            <button v-if="game.pilot.day && screen !== 'pause'" class="back" @click="share">Share</button>
            <textarea
              v-if="shareText"
              readonly
              @focus="($event.target as HTMLTextAreaElement).select()"
              :value="shareText"
              aria-label="Copy result"
            ></textarea>
            <button class="back" @click="screen === 'pause' ? show('leave') : home()">Main menu</button>
          </div>
        </template>
      </section>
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
