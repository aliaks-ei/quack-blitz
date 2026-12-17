<script setup lang="ts">
import { ref } from 'vue'
import Preview from './Preview.vue'
defineProps<{ reduced: boolean }>()
const tabs = ['Flying', 'Loot', 'Guns', 'Ships', 'Foes'] as const
const tab = ref(0)
const threats = [
  ['Armor', 'Extra hits break the plating'],
  ['Diver', 'Move when you see !'],
  ['Ninja', 'Dashes across the flock'],
  ['Medic', 'Heals injured ducks'],
  ['Mother', 'Stop the hatch before the pink bar empties'],
  ['Gold', 'Clear all three gold formations for a cache'],
  ['Guard', 'Flank the blue shield or wait for it to open'],
  ['Relay', 'Target the unshielded partner'],
  ['Sniper', 'Move when the line locks red'],
  ['Miner', 'Clear mines before the ring closes'],
  ['Banker', 'Watch for one bounce off the edge'],
  ['Conductor', 'Break the gold links before the volley'],
  ['Decoy', 'Look for the shadow underneath'],
  ['Courier', 'Clear both escorts, then catch the marked gun'],
  ['Beams', 'Faint red lines warn you first'],
  ['Boss', 'Destroy side modules to weaken attacks']
]
defineEmits<{ close: [] }>()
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
      <p>
        <b>Fly and dodge</b>Move with your mouse, arrows, WASD or drag. Your ship fires automatically. Ducks,
        eggs and loot stay in play as the next wave begins.
      </p>
      <p>
        <b>Power up</b>Clear the green rings and catch the upgrade. A hit without a shield costs one tier.
      </p>
      <p>
        <b>Unleash Blitz</b>Reach 100% with kills and close calls. Press Space or tap Blitz to clear eggs and
        boost your guns.
      </p>
      <p><b>Swap guns</b>Tap the weapon badge or press Q to switch between Pulse and your latest special. Both share your power level.</p>
      <p>
        <b>Take a break</b>Esc or P pauses. Retry from the start of the wave. Earn a heart every 50,000
        points.
      </p>
    </div>
    <Preview
      v-else-if="tab <= 3"
      :library="tab === 1 ? 'Loot' : tab === 2 ? 'Guns' : 'Ships'"
      :reduced="reduced"
    />
    <div v-else class="lessons">
      <div v-for="[name, text] in threats" :key="name">
        <b>{{ name }}</b>{{ text }}
      </div>
    </div>
  </div>
  <div class="panel-actions"><button class="primary compact" @click="$emit('close')">Back</button></div>
</template>
