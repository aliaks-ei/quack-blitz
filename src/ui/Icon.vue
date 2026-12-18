<script setup lang="ts">
const paths = {
  settings:
    'M9 2h6l.6 3.1 2.4 1.4 3-.8 2 4.7-2.6 2v2.2l2 2.1-3 4-2.8-1-2.2 1.1-.6 2.2H9l-.7-2.6-2-1.1-3 .8L1 16l2.4-2V11L1 9l2.4-4 3 .9 2-1L9 2Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  pause: 'M7 5v14M17 5v14',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6M3 15v6h6',
  exit: 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
  play: 'M6 4v16l13-8z',
  pad: 'M7 6h10q4 0 5 10 0 5-6-1H8q-6 6-6 1Q3 6 7 6ZM6 10h4M8 8v4m7-1h.1m2.8-2h.1',
  ship: 'M12 2l4 9 6 6v4l-10-4-10 4v-4l6-6zM12 7v4',
  check: 'M4 13l5 5 11-12',
  close: 'M5 5l14 14M5 19 19 5',
  bolt: 'M12 2h7l-6 8h7L6 22l4-9H4z',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4M16 3v4',
  retry: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5',
  share: 'M12 15V3M7 8l5-5 5 5M5 13v6q0 2 2 2h10q2 0 2-2v-6',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3m10-4h3v1a3 3 0 0 1-3 3m-5 4v4m-4 2h8'
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    :fill="name === 'play' || name === 'bolt' ? 'currentColor' : 'none'"
    stroke="currentColor"
    :stroke-width="name === 'pause' ? 5 : 2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
