<script setup lang="ts">
import { ref } from 'vue'
import { useGame } from './ui/useGame'
import { colors, clockText } from './engine/content'
import Guide from './ui/Guide.vue'
import Hangar from './ui/Hangar.vue'
import SavePanel from './ui/SavePanel.vue'
import Icon from './ui/Icon.vue'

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
} = useGame(canvas)
const touch = matchMedia('(pointer:coarse)').matches

function cycleFocus(event: KeyboardEvent) {
  const panel = event.currentTarget as HTMLElement
  const stops = panel.querySelectorAll<HTMLElement>('button:enabled, input:enabled, [tabindex="0"]')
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
  <main :class="{ pixel: !modern, quiet: reduced }" aria-label="Quackvasion">
    <canvas ref="canvas" aria-label="Quackvasion flight arena"></canvas>
    <template v-if="screen === 'home'">
      <div class="best">
        Best <b>{{ String(profile.best).padStart(6, '0') }}</b>
      </div>
      <h1 class="sr">Quackvasion</h1>
      <nav class="menu" aria-label="Main menu">
        <button class="primary" @click="launch(profile.checkpoint ?? undefined)">
          <Icon name="play" />{{ profile.checkpoint ? 'Continue' : 'Play' }}
        </button>
        <div class="links">
          <button aria-label="How to play" @click="open('help')"><Icon name="pad" />How to play</button>
          <button aria-label="Hangar" @click="open('hangar')"><Icon name="ship" />Hangar</button>
        </div>
      </nav>
    </template>
    <nav
      v-if="screen === 'home' || screen === 'play'"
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
      <button v-if="game" class="icon" aria-label="Pause" title="Pause (P)" @click="pause">
        <Icon name="pause" />
      </button>
    </nav>
    <template v-if="game && screen === 'play'">
      <div class="hud">
        <div class="score">
          {{ String(game.pilot.score).padStart(6, '0') }}
          <div class="hearts" :aria-label="game.pilot.lives + ' lives'">
            {{ '♥'.repeat(game.pilot.lives)
            }}<small v-if="game.pilot.food"> +{{ game.pilot.food }}/5</small>
          </div>
        </div>
        <div class="wave">
          <strong
            >{{ game.pilot.day ? 'Daily ' : '' }}Wave {{ game.pilot.wave
            }}<span v-if="game.pilot.day"> / 6</span></strong
          >
          <small :style="{ color: game.level.color }">{{
            game.boss ? game.level.foe : game.level.name
          }}</small>
        </div>
        <div v-if="game.boss && game.enemies[0]?.kind === 'Boss'" class="hp" :style="{opacity: Math.min(1,game.age)}">
          <div :style="{ width: (100 * game.enemies[0].hp) / game.enemies[0].max + '%' }"></div>
        </div>
        <div v-else-if="!game.boss" class="timer">
          <div ref="waveFill" :style="{ background: game.level.color }"></div>
        </div>
      </div>
      <div
        v-if="game.bannerTime > 0"
        class="announcement"
        :class="{ compact: game.compactBanner }"
        role="status"
        :style="{ opacity: Math.min(1, game.bannerTime * 4) }"
      >
        <strong>{{ game.banner }}</strong
        ><span>{{ game.sub }}</span>
      </div>
      <footer v-if="!game.defeatTime">
        <button
          v-if="game.canBlitz"
          aria-label="Activate Blitz"
          class="blitz"
          :class="{ ready: game.pilot.charge === 100 || game.blitz }"
          @click="
            game.activate()
            ;($event.currentTarget as HTMLButtonElement).blur()
          "
        >
          <span
            ><Icon name="bolt" /> {{ game.blitz ? 'Blitz!' : touch ? 'Tap Blitz' : 'Space · Blitz' }}</span
          >
          <i
            ><i
              :style="{ width: (game.blitz ? game.blitz / 3.2 : game.pilot.charge / 100) * 100 + '%' }"
            ></i
          ></i>
        </button>
        <span v-else>{{ game.level.stage === 'Treasure' ? 'Catch stars' : 'Dodge rocks' }}</span>
        <strong v-if="game.combo >= 2">{{ game.combo }}× combo</strong>
        <span v-if="game.canFire" :style="{ color: colors[game.pilot.weapon] }"
          >{{ game.pilot.gun }}× {{ game.pilot.weapon }}</span
        >
      </footer>
    </template>
    <div v-if="screen !== 'home' && screen !== 'play'" class="shade">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabindex="-1"
        class="panel"
        :class="screen"
        @keydown.tab="cycleFocus"
      >
        <template v-if="screen === 'settings'">
          <h2 id="dialog-title">Settings</h2>
          <div class="panel-body">
            <h3>Graphics</h3>
            <div class="options">
              <button
                v-for="(name, i) in ['Modern', 'Pixel']"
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
              <input type="range" min="0" max="100" :disabled="!audio"
                :value="soundtrack ? musicVolume : 0" @input="setVolume('music', $event)" />
            </label>
            <label class="row volume">
              Effects
              <input type="range" min="0" max="100" :disabled="!audio"
                :value="effectsVolume" @input="setVolume('effects', $event)" />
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
          @back="back"
        />
        <Guide v-else-if="screen === 'help'" @close="back" />
        <Hangar
          v-else-if="screen === 'hangar'"
          :profile="profile"
          @customize="customize"
          @launch="(galaxy, daily) => launch(undefined, galaxy, daily)"
          @close="back"
        />
        <template v-else-if="game">
          <h2 id="dialog-title">
            {{
              screen === 'pause'
                ? 'Paused'
                : screen === 'dead'
                  ? 'Game over'
                  : game.pilot.day
                    ? 'Daily clear!'
                    : 'Galaxy ace!'
            }}
          </h2>
          <div class="panel-body">
            <h3>{{ game.level.name }} · Wave {{ game.pilot.wave }}</h3>
            <div class="total">{{ game.pilot.score.toLocaleString() }}</div>
            <p>
              {{ game.pilot.kills }} kills · {{ game.pilot.perfect }} perfect ·
              {{ clockText(game.pilot.time) }}
            </p>
            <template v-if="screen === 'pause'">
              <button class="primary compact" @click="show('play')">Resume</button>
              <div class="links">
                <button aria-label="Settings" @click="open('settings')">
                  <Icon name="settings" />Settings</button
                ><button aria-label="How to play" @click="open('help')">How to play</button>
              </div>
            </template>
            <template v-if="screen === 'dead'">
              <p>
                {{
                  game.pilot.day
                    ? 'Daily retries start from wave 1.'
                    : 'Retry this wave with at least 3 hearts.'
                }}
              </p>
              <button class="primary compact" @click="retry">Retry</button>
            </template>
          </div>
          <div class="panel-actions">
            <button class="back" @click="home">Main menu</button>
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
