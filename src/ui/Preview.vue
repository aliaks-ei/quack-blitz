<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, onBeforeUnmount } from 'vue'
import { asset, libraries, type Library } from './library'
import { hearts } from '../graphics/masters'
const props = defineProps<{ library: Library; reduced: boolean; initial?: number }>()
const index = ref(props.initial ?? 0)
const list = computed(() => libraries[props.library])
const selected = computed(() => list.value[index.value])
const player = ref<HTMLVideoElement>()
const needsPlay = ref(props.reduced)
const failed = ref(false)
let visible = false,
  requested = !props.reduced
let observer: IntersectionObserver
function sync() {
  const el = player.value
  if (!el) return
  if (visible && requested && !document.hidden)
    el.play().catch((error) => {
      if (error.name === 'NotAllowedError' && el === player.value) {
        requested = false
        needsPlay.value = true
      }
    })
  else el.pause()
}
function play() {
  requested = true
  sync()
}
function step(n: number) {
  index.value = (index.value + n + list.value.length) % list.value.length
}
onMounted(() => {
  observer = new IntersectionObserver((events) => {
    const event = events.find((value) => value.target === player.value)
    if (!event) return
    visible = event.isIntersecting
    sync()
  })
  if (player.value) observer.observe(player.value)
  document.addEventListener('visibilitychange', sync)
})
watch(
  player,
  (el, old) => {
    if (old) {
      observer?.unobserve(old)
      old.pause()
      old.removeAttribute('src')
      old.load()
    }
    if (!el) return
    visible = failed.value = false
    needsPlay.value = props.reduced
    requested = !props.reduced
    observer?.observe(el)
  },
  { flush: 'post' }
)
onBeforeUnmount(() => {
  const el = player.value
  if (el) {
    el.pause()
    el.removeAttribute('src')
    el.load()
  }
})
onUnmounted(() => {
  observer.disconnect()
  document.removeEventListener('visibilitychange', sync)
})
</script>
<template>
  <div class="preview" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <div class="clip">
      <video
        :key="selected.id"
        ref="player"
        muted
        playsinline
        loop
        preload="none"
        :aria-label="selected.name + ' demonstration'"
        :src="asset(selected.id, 'webm')"
        :poster="asset(selected.id, 'jpg')"
        @playing="needsPlay = false"
        @error="failed = true"
      />
      <small v-if="failed" class="clip-failed">Preview unavailable</small>
      <button v-else-if="needsPlay" class="start-clip" aria-label="Play video" @click="play">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4L20 12 7 20Z" fill="currentColor" /></svg>
      </button>
    </div>
    <div class="clip-info">
      <div class="chooser">
        <button aria-label="Previous item" @click="step(-1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12 15 19" /></svg>
        </button>
        <strong aria-live="polite">{{ selected.name }}</strong>
        <button aria-label="Next item" @click="step(1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L16 12 9 19" /></svg>
        </button>
      </div>
      <!-- Let the longest description reserve the space, including after reflow. -->
      <div class="descriptions" aria-live="polite">
        <p v-for="(item, i) in list" :key="item.id" :aria-hidden="i !== index">
          <img v-if="item.name === 'Heart'" class="heart" :src="hearts[1]" alt="" />{{ item.text }}
        </p>
      </div>
      <small v-if="library === 'Guns'">Clear a courier’s escorts, then catch the gun or let it pass.</small>
    </div>
  </div>
</template>
