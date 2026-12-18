<script setup lang="ts">
import { available } from '../weekly'
import { nextTick, ref } from 'vue'
import { dailyRule, galaxies, ships, skins, trails, clockText } from '../engine/content'
import { awards, type Profile } from '../engine/profile'
import Preview from './Preview.vue'
import { shipImage } from '../graphics/masters'
import Icon from './Icon.vue'
const props = defineProps<{ profile: Profile; reduced: boolean; today: number }>()
const emit = defineEmits<{
  mode: [mode: import('../engine/content').Mode, galaxy?: number]
  weekly: []
  restart: []
  close: []
  launch: [galaxy: number, daily: boolean]
  customize: [key: 'ship' | 'skin' | 'trail', index: number]
}>()
const rushCount = () => galaxies.filter((_, i) => props.profile.encountered & (1 << i)).length
const tabs = ['Ships', 'Galaxy', 'Daily', 'Records']
const tab = ref(0)
const preview = ref(false)
const experiments = ref(false)
function openPreview() {
  preview.value = true
  nextTick(() => document.querySelector<HTMLButtonElement>('.chooser button')?.focus({ preventScroll: true }))
}
const opener = ref<HTMLButtonElement>()
function close() {
  if (!preview.value) {
    emit('close')
    return
  }
  preview.value = false
  nextTick(() => opener.value?.focus())
}
const selected = ref(props.profile.unlocked)
const skinNames = ['Coral red', 'Cyan', 'Gold', 'Lavender']
const trailNames = ['Cyan', 'Pink', 'Orange', 'Lime', 'Crown']
function change(i: number) {
  preview.value = false
  tab.value = i
}
function selectGalaxy(index: number) {
  selected.value = index
}
function cancelConfirmation(event: KeyboardEvent) {
  if (!preview.value) return
  event.stopPropagation()
  close()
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
      :key="tab"
      class="panel-body"
      :class="'tab-' + tabs[tab].toLowerCase()"
      role="region"
      :aria-label="tabs[tab]"
      :tabindex="tab >= 2 || preview ? 0 : undefined"
    >
      <Preview v-if="preview" library="Ships" :initial="profile.ship" :reduced="reduced" />
      <template v-else-if="tab === 0">
        <div class="fleet">
          <div class="ships">
            <button
              v-for="(ship, i) in ships"
              :key="ship.name"
              :disabled="profile.unlocked < ship.unlock"
              :aria-pressed="profile.ship === i"
              @click="emit('customize', 'ship', i)"
            >
              <img class="ship-icon" alt="" :src="shipImage(i, profile.skin, profile.trail)" />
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
              :disabled="i === 4 && profile.highest < 12"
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
          <button
            v-if="profile.encountered & (1 << selected)"
            class="back"
            @click="emit('mode', 'boss', selected)"
          >
            Practice {{ galaxies[selected][2] }} · Pulse Lv 3
          </button>
          <p>Practice only. Your campaign and records stay saved.</p>
          <p>Waves {{ selected * 12 + 1 }}–{{ selected * 12 + 12 }} · {{ galaxies[selected][2] }}</p>
        </div>
      </template>
      <template v-if="tab === 1">
        <button class="back" @click="emit('mode', 'arcade')">Arcade · Best {{ profile.arcadeBest }}</button>
        <small>120 waves. One run. No checkpoints.</small>
        <button v-if="profile.checkpoint" class="back" @click="emit('restart')">New campaign…</button>
        <button class="back" v-if="profile.encountered" @click="emit('mode', 'rush')">
          Boss Rush · {{ rushCount() }}/10 · Pulse Lv 3
        </button>
        <button class="back" :aria-expanded="experiments" @click="experiments = !experiments">
          Unranked experiments {{ experiments ? '−' : '+' }}
        </button>
        <template v-if="experiments">
          <button class="back" @click="emit('mode', 'upgrades')">Boss upgrades · Choose traits</button>
          <button class="back" @click="emit('mode', 'feathers')">Golden feathers · Blitz fights back</button>
        </template>
      </template>
      <template v-if="tab === 2">
        <button class="back" v-if="available" @click="emit('weekly')">Weekly challenge</button>
        <h3 class="daily">{{ galaxies[today % galaxies.length][0] }}</h3>
        <p>
          {{ dailyRule(today) }} · Six waves in the Comet. Hunt couriers on waves 2 and 5. Same seed all day,
          refreshed at midnight UTC.
        </p>
        <b class="accent">Today’s best · {{ profile.dailyDate === today ? profile.dailyScore : 0 }}</b>
        <p>Your campaign stays saved.</p>
      </template>
      <template v-if="tab === 3">
        <p>Slower Campaign best · {{ profile.assistedBest }}</p>
        <p v-if="profile.legacyBest">Legacy best · {{ profile.legacyBest }}</p>
        <div class="records">
          <span>{{ profile.kills }} kills</span><span>{{ profile.near }} close calls</span>
          <span>{{ profile.perfect }} perfect waves</span><span>{{ clockText(profile.seconds) }} flown</span>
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
      <button class="back" aria-label="Back" @click="close">Back</button>
      <button
        v-if="tab === 0 && !preview"
        ref="opener"
        class="primary compact preview-action"
        aria-label="Preview ships"
        @click="openPreview"
      >
        Preview ships
      </button>
      <button v-if="tab === 1" class="primary compact" @click="emit('launch', selected, false)">
        Practice
      </button>
      <button v-else-if="tab === 2" class="primary compact" @click="emit('launch', 0, true)">
        Play daily
      </button>
    </div>
  </div>
</template>
