<script setup lang="ts">
import { ref } from 'vue'
import { asset } from './library'
import Preview from './Preview.vue'
defineProps<{ reduced: boolean }>()
const tabs = ['Flying', 'Loot', 'Guns', 'Ships', 'Foes'] as const
const tab = ref(0)
const threats = [
  ['Armor', 'Extra hits break the plating'],
  ['Diver', 'Move when you see !'],
  ['Ninja', 'Violet arrows point to its next lane'],
  ['Medic', 'Heals injured ducks'],
  ['Mother', 'Stop the hatch before the pink bar empties'],
  ['Gold', 'Clear all three gold formations for a cache'],
  ['Guard', 'Flank the blue shield or wait for it to open'],
  ['Relay', 'Target the unshielded partner'],
  ['Sniper', 'Move when the line locks red'],
  ['Miner', 'Clear mines before the ring closes'],
  ['Banker', 'Watch for one bounce off the edge'],
  ['Conductor', 'Break the gold links before the volley'],
  ['Decoy', 'Look for the shadow and violet jump arrows'],
  ['Courier', 'Clear both escorts, then catch the marked gun'],
  ['Beams', 'Faint red lines warn you first'],
  ['Boss', 'Destroy side modules to weaken attacks']
]
defineEmits<{ close: []; replay: [] }>()
</script>
<template>
  <h2 id="dialog-title">How to play</h2>
  <div class="tabs">
    <button v-for="(name, i) in tabs" :key="name" :aria-pressed="tab === i" @click="tab = i">
      {{ name }}
    </button>
  </div>
  <div class="panel-body" :key="tab" role="region" :aria-label="tabs[tab]" tabindex="0">
    <div v-if="!tab" class="lessons">
      <p class="lesson-row">
        <img :src="asset('pulse', 'jpg')" alt="" />
        <span
          ><b>Shoot</b>Line up under ducks. Fire is automatic. Clear a green-ringed group for a Power
          Up.</span
        >
      </p>
      <p class="lesson-row">
        <img :src="asset('star', 'jpg')" alt="" />
        <span><b>Collect</b>Stars add 350 points. Catch the up arrow for a wider Pulse volley.</span>
      </p>
      <p class="lesson-row">
        <svg viewBox="0 0 96 52" aria-hidden="true">
          <ellipse cx="13" cy="27" rx="8" ry="11" fill="#ffefc2" />
          <path fill="#978ebd" d="M29 20l10-7 12 3 6 14-9 10-16-3z" />
          <path d="M68 4v44" stroke="#ff7187" stroke-width="2" stroke-dasharray="4 3" />
          <path d="M86 4v44" stroke="#ff3d61" stroke-width="11" />
          <path d="M86 4v44" stroke="white" stroke-width="3" />
        </svg>
        <span
          ><b>Avoid</b>Dodge eggs and asteroid fields. Thin red warnings become live beams. Protect your
          wings.</span
        >
      </p>
      <button class="back" @click="$emit('replay')">Replay tutorial</button>
      <p><b>Steer</b>Move with arrows, WASD, mouse or touch. Change steering in Pause.</p>
      <p>
        <b>Unleash Blitz</b>Skim an egg to charge Blitz and keep your combo alive. Press Space or tap Blitz to
        clear eggs and boost your guns.
      </p>
      <p>
        <b>Swap guns</b>Tap the weapon badge or press Q to switch between Pulse and your latest special. Both
        share your power level.
      </p>
      <p>
        <b>Take a break</b>Press Esc or P to pause. Save &amp; exit restarts the wave. Lose all hearts in
        Campaign and retry the galaxy. Arcade restarts at wave 1. Earn a heart every 50,000 points.
      </p>
    </div>
    <Preview
      v-else-if="tab <= 3"
      :library="tab === 1 ? 'Loot' : tab === 2 ? 'Guns' : 'Ships'"
      :reduced="reduced"
    />
    <div v-else class="lessons">
      <div v-for="[name, text] in threats" :key="name">
        <b>{{ name }}</b
        >{{ text }}
      </div>
    </div>
  </div>
  <div class="panel-actions"><button class="primary compact" @click="$emit('close')">Back</button></div>
</template>
