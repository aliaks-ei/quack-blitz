<script setup lang="ts">
import { ref } from 'vue'
import { colors, magnetDuration, weaponGuide, weapons, weaponSymbols, type Drop } from '../engine/content'
const tabs = ['Flying', 'Loot', 'Guns', 'Foes']
const tab = ref(0)
const loot: [Drop, string, string][] = [
  ['Triple', '3×', 'Clear the green rings for a spread upgrade'],
  ['Shield', 'S', 'Absorb a hit and keep your gun'],
  ['Drumstick', '+', 'Five drumsticks earn a heart'],
  ['Magnet', 'M', `Pull in loot for ${magnetDuration}s. Extras give 500 points.`],
  ['Freeze', 'F', 'Slow enemies for 5 seconds'],
  ['Wingmen', 'W', 'Two helpers for 10 seconds'],
  ['Vortex', 'V', 'Pull in nearby enemies and clear eggs'],
  ['Star', '$', 'Complete a star path for bonus points']
]
const threats = [
  ['Armor', 'Extra hits break the plating'],
  ['Diver', 'Move when you see !'],
  ['Ninja', 'Teleports across the flock'],
  ['Medic', 'Heals injured ducks'],
  ['Mother', 'Stop the hatch before the pink bar empties'],
  ['Gold', 'Clear all three gold formations for a cache'],
  ['Guard','Flank the blue shield or hit its guard'],
  ['Relay','Target the unshielded partner'],
  ['Sniper','Move when the line locks red'],
  ['Miner','Clear mines before the ring closes'],
  ['Banker','Watch for one bounce off the edge'],
  ['Conductor','Break the gold links before the volley'],
  ['Decoy','Look for the shadow underneath'],
  ['Courier','Clear both escorts, then catch the marked gun'],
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
      <p><b>Fly and dodge</b>Move with your mouse, arrows, WASD or drag. Your ship fires automatically. Ducks, eggs and loot stay in play as the next wave begins.</p>
      <p><b>Build your spread</b>Catch green 3× tokens. A hit without a shield costs one tier.</p>
      <p>
        <b>Unleash Blitz</b>Fill the meter with kills and close calls. Press Space or tap Blitz to clear
        eggs and boost your guns.
      </p>
      <p><b>Take a break</b>Esc or P pauses. Each campaign wave saves at its start.</p>
    </div>
    <div v-else-if="tab === 1" class="lessons">
      <div v-for="[kind, symbol, text] in loot" :key="kind">
        <strong :style="{ color: colors[kind] }">{{ symbol }}</strong
        >{{ text }}
      </div>
    </div>
    <div v-else-if="tab === 2" class="lessons">
      <p>Clear the courier’s escorts first. Catch the hexagon to switch guns or let it pass. Magnet ignores guns.</p>
      <div v-for="w in weapons" :key="w">
        <b class="gun-name" :style="{ color: colors[w] }">
          <span v-if="weaponSymbols[w]" :style="{ backgroundColor: colors[w] }">{{ weaponSymbols[w] }}</span>
          {{ w }}
        </b>
        {{ weaponGuide[w] }}
      </div>
    </div>
    <div v-else class="lessons">
      <div v-for="[name, text] in threats" :key="name">
        <b>{{ name }}</b
        >{{ text }}
      </div>
    </div>
  </div>
  <div class="panel-actions"><button class="primary compact" @click="$emit('close')">Back</button></div>
</template>
