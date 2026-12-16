<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { galaxies, ships, skins, trails, utcDay, clockText } from '../engine/content'
import { awards, type Profile } from '../engine/profile'
import Icon from './Icon.vue'
const props = defineProps<{ profile: Profile }>()
const emit = defineEmits<{
  close: []
  launch: [galaxy: number, daily: boolean]
  customize: [key: 'ship' | 'skin' | 'trail', index: number]
}>()
const tabs = ['Ships', 'Galaxy', 'Daily', 'Records']
const tab = ref(0)
const selected = ref(props.profile.unlocked)
const confirming = ref(false)
const launchButton = ref<HTMLButtonElement>()
const skinNames = ['Coral red', 'Cyan', 'Gold', 'Lavender']
const trailNames = ['Cyan', 'Pink', 'Orange', 'Lime']
function change(i: number) {
  tab.value = i
  confirming.value = false
}
function selectGalaxy(index: number) {
  selected.value = index
  confirming.value = false
}
function toggleConfirmation() {
  if (!props.profile.checkpoint) {
    emit('launch', selected.value, false)
    return
  }
  confirming.value = !confirming.value
  nextTick(() => launchButton.value?.focus({ preventScroll: true }))
}
function cancelConfirmation(event: KeyboardEvent) {
  if (!confirming.value) return
  event.stopPropagation()
  toggleConfirmation()
}
</script>
<template>
  <div class="hangar-content" @keydown.esc="cancelConfirmation">
    <h2 id="dialog-title">Hangar</h2>
    <div class="tabs">
      <button v-for="(label, i) in tabs" :key="label" :aria-pressed="tab === i" @click="change(i)">
        {{ label }}
      </button>
    </div>
    <div
      v-if="confirming && profile.checkpoint"
      class="panel-body replacement"
      role="group"
      aria-labelledby="replace-heading"
    >
      <h3 id="replace-heading">Replace your save?</h3>
      <p id="replace-details" role="alert">
        Starting {{ galaxies[selected][0] }} will erase your checkpoint at wave
        {{ profile.checkpoint.wave }}. This cannot be undone.
      </p>
      <button class="danger" @click="emit('launch', selected, false)">Replace save</button>
    </div>
    <div
      v-else
      :key="tab"
      class="panel-body"
      :class="'tab-' + tabs[tab].toLowerCase()"
      role="region"
      :aria-label="tabs[tab]"
      :tabindex="tab >= 2 ? 0 : undefined"
    >
      <template v-if="tab === 0">
        <div class="fleet">
          <div class="ships">
            <button
              v-for="(ship, i) in ships"
              :key="ship.name"
              :disabled="profile.unlocked < ship.unlock"
              :aria-pressed="profile.ship === i"
              @click="emit('customize', 'ship', i)"
            >
              <svg viewBox="-20 -18 40 40" class="ship-icon" aria-hidden="true">
                <path d="M-5 8v11 M5 8v11" :stroke="trails[profile.trail]" stroke-width="3" />
                <path
                  d="M0 -16L5 -6 15 3 17 12 5 7 0 12 -5 7 -17 12 -15 3 -5 -6Z"
                  fill="#ecfaff"
                  stroke="#7195ec"
                />
                <path d="M-14 3L-15 10 -6 6ZM14 3L15 10 6 6ZM0 -15L-3 -8H3Z" :fill="skins[profile.skin]" />
                <ellipse cy="-2" rx="3.5" ry="6" fill="#13cdec" stroke="#0c2450" />
                <g v-for="side in [-1, 1]" :key="side" :transform="'scale(' + side + ',1)'">
                  <circle v-if="i === 1" cx="12" cy="5" r="4" fill="none" stroke="cyan" stroke-width="2" />
                  <path v-if="i === 2" d="M8 9L18 -5" stroke="#acfa91" stroke-width="3" />
                  <path v-if="i === 3" d="M9 6L10 -10" stroke="#ffe047" stroke-width="3" />
                </g>
              </svg>
              {{ ship.name
              }}<small>{{
                profile.unlocked < ship.unlock
                  ? 'Beat G' + ship.unlock
                  : profile.ship === i
                    ? 'Active'
                    : 'Select'
              }}</small>
            </button>
          </div>
          <p class="ability">{{ ships[profile.ship].ability }}</p>
        </div>
        <div class="colors">
          <div class="row">
            <b>Ship color</b
            ><button
              v-for="(c, i) in skins"
              :key="c"
              class="swatch"
              :style="{ '--swatch': c }"
              :aria-label="skinNames[i] + ' ship color'"
              :aria-pressed="i === profile.skin"
              @click="emit('customize', 'skin', i)"
            >
              <Icon v-if="profile.skin === i" name="check" />
            </button>
          </div>
          <div class="row">
            <b>Engine trail</b
            ><button
              v-for="(c, i) in trails"
              :key="c"
              class="swatch"
              :style="{ '--swatch': c }"
              :aria-label="trailNames[i] + ' engine trail'"
              :aria-pressed="i === profile.trail"
              @click="emit('customize', 'trail', i)"
            >
              <Icon v-if="profile.trail === i" name="check" />
            </button>
          </div></div
      ></template>
      <template v-if="tab === 1">
        <div class="galaxies">
          <button
            v-for="([name, color], i) in galaxies"
            :key="name"
            :aria-label="name"
            :disabled="i > profile.unlocked"
            :aria-pressed="selected === i"
            @click="selectGalaxy(i)"
          >
            <span
              :style="{ background: 'radial-gradient(circle at 30% 20%,white,' + color + ' 35%,#170d45)' }"
            ></span
            >{{ i + 1 }}
          </button>
        </div>
        <div>
          <h3>{{ galaxies[selected][0] }}</h3>
          <p>Waves {{ selected * 12 + 1 }}–{{ selected * 12 + 12 }} · {{ galaxies[selected][2] }}</p>
        </div>
      </template>
      <template v-if="tab === 2">
        <h3 class="daily">{{ galaxies[utcDay() % galaxies.length][0] }}</h3>
        <p>Six waves in the Comet. Hunt couriers on waves 2 and 5. Same seed all day, refreshed at midnight UTC.</p>
        <b class="accent">Today’s best · {{ profile.dailyDate === utcDay() ? profile.dailyScore : 0 }}</b>
        <p>Your campaign stays saved.</p>
      </template>
      <template v-if="tab === 3">
        <div class="records">
          <span>{{ profile.kills }} kills</span><span>{{ profile.near }} close calls</span>
          <span>{{ profile.perfect }} perfect waves</span
          ><span>{{ clockText(profile.seconds) }} flown</span>
        </div>
        <div class="badges">
          <div v-for="[title, owned, desc] in awards(profile)" :key="title" :class="{ earned: owned }">
            <b>{{ owned ? '★' : '☆' }} {{ title }}</b
            ><span>{{ desc }}</span>
          </div>
        </div>
      </template>
    </div>
    <div class="panel-actions">
      <button class="back" @click="emit('close')">Back</button>
      <button
        v-if="tab === 1"
        ref="launchButton"
        class="primary compact"
        :aria-describedby="confirming ? 'replace-details' : undefined"
        @click="toggleConfirmation"
      >
        {{ confirming ? 'Keep save' : 'New run' }}
      </button>
      <button v-else-if="tab === 2" class="primary compact" @click="emit('launch', 0, true)">
        Play daily
      </button>
    </div>
  </div>
</template>
