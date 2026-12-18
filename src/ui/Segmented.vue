<script setup lang="ts" generic="T extends string | number">
// One labelled row of mutually exclusive choices, styled like the home Modern / Retro switch.
const props = defineProps<{ label: string; hint?: string; options: readonly (readonly [T, string])[]; value: T }>()
const emit = defineEmits<{ pick: [value: T] }>()
const id = 'segment-' + props.label.toLowerCase().replace(/\W+/g, '-')

function move(event: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  const index = props.options.findIndex(([value]) => value === props.value)
  const next = (index + step + props.options.length) % props.options.length
  emit('pick', props.options[next][0])
  const buttons = (event.currentTarget as HTMLElement).querySelectorAll('button')
  buttons[next]?.focus()
}
</script>
<template>
  <div class="segmented-field">
    <span :id="id" class="field-label">{{ label }}</span>
    <small v-if="hint" class="field-hint">{{ hint }}</small>
    <div class="segmented" role="group" :aria-labelledby="id" @keydown="move">
      <button
        v-for="[value, name] in options"
        :key="value"
        :aria-pressed="value === props.value"
        @click="emit('pick', value)"
      >
        {{ name }}
      </button>
    </div>
  </div>
</template>
