<script setup lang="ts">
import { ref } from 'vue'
import { colors, magnetDuration, weaponGuide, weapons, weaponSymbols, type Drop } from '../engine/content'
const tabs = ['Flying', 'Loot', 'Guns', 'Foes']
const tab = ref(0)
const loot: [Drop, string, string][] = [
  ['Triple', '3×', 'Add three shots, up to 15×'],
  ['Shield', 'S', 'Absorb a hit and keep your gun'],
  ['Drumstick', '+', 'Five drumsticks earn a heart'],
  ['Magnet', 'M', `Pull in loot for ${magnetDuration}s. Extras give 500 points.`],
  ['Freeze', 'F', 'Slow enemies for 5 seconds'],
  ['Wingmen', 'W', 'Two helpers for 18 seconds'],
  ['Vortex', 'V', 'Pull in nearby enemies and clear eggs'],
  ['Lucky', '?', 'A surprise power-up']
]
const threats = [
  ['Armor', 'Extra hits break the plating'],
  ['Diver', 'Move when you see !'],
  ['Ninja', 'Teleports across the flock'],
  ['Medic', 'Heals injured ducks'],
  ['Mother', 'Splits into two chicks'],
  ['Gold', 'Drops a surprise'],
  ['Beams', 'Faint red lines warn you first'],
  ['Boss', 'Break a phase for a shield']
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
      <p><b>Fly and dodge</b>Move with your mouse, arrows, WASD or drag. Your ship fires automatically. Eggs and loot keep falling between waves.</p>
      <p><b>Build your spread</b>Catch green 3× tokens. A hit without a shield resets your gun to 1×.</p>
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
      <p>Hexagons switch guns and keep your shot count.</p>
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
