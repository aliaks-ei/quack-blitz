<script setup lang="ts">
import { nextTick, ref, shallowRef } from 'vue'
import { decodeBackup, encodeBackup, maxBackupBytes, type SaveData } from '../engine/profile'

const props = defineProps<
  SaveData & { paused: boolean; storageOk: boolean; restore: (data: SaveData) => boolean }
>()
const emit = defineEmits<{ back: []; clear: [] }>()
const fileInput = ref<HTMLInputElement>()
const importButton = ref<HTMLButtonElement>()
const cancelButton = ref<HTMLButtonElement>()
const incoming = shallowRef<SaveData>()
const busy = ref(false)
const message = ref('')
const error = ref('')

function download() {
  error.value = message.value = ''
  try {
    const blob = new Blob([encodeBackup(props)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.href = url
    link.download = 'quackvasion-' + new Date().toISOString().slice(0, 10) + '.json'
    document.body.append(link)
    try {
      link.click()
      message.value = 'Save file ready. Keep the JSON file to restore your progress.'
    } finally {
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    }
  } catch {
    error.value = 'Could not export. Allow downloads and try again.'
  }
}

async function preview(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value) return
  error.value = message.value = ''
  if (file.size > maxBackupBytes) {
    error.value = 'File too large. Choose a Quackvasion save under 64 KB.'
    return
  }
  busy.value = true
  try {
    incoming.value = decodeBackup(await file.text())
  } catch (reason) {
    error.value =
      reason instanceof Error && !(reason instanceof DOMException)
        ? reason.message
        : 'Could not read the file. Try another copy.'
  } finally {
    busy.value = false
    await nextTick()
    ;(cancelButton.value ?? importButton.value)?.focus({ preventScroll: true })
  }
}

function cancel() {
  incoming.value = undefined
  error.value = ''
  nextTick(() => importButton.value?.focus({ preventScroll: true }))
}
function confirm() {
  if (incoming.value && !props.restore(incoming.value))
    error.value = 'Could not save in this browser. Free up storage and try again. Your save is unchanged.'
}
</script>
<template>
  <h2 id="dialog-title">{{ incoming ? 'Replace save?' : 'Save data' }}</h2>
  <template v-if="!incoming">
    <div class="panel-body save-body">
      <h3>
        {{ profile.checkpoint ? 'Wave ' + profile.checkpoint.wave : 'No checkpoint' }} · Best
        {{ profile.best.toLocaleString() }}
      </h3>
      <p>Take your campaign checkpoint, ships, records and settings to another device.</p>
      <div class="options">
        <button @click="download">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" /></svg>
          Export save
        </button>
        <button ref="importButton" :disabled="busy" @click="fileInput?.click()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4" /></svg>
          Import save
        </button>
      </div>
      <input
        ref="fileInput"
        type="file"
        hidden
        accept=".json,application/json"
        aria-label="Choose a save file"
        @change="preview"
      />
      <button class="back" @click="emit('clear')">Clear local ghosts</button>
      <p v-if="error" class="save-error" role="alert">{{ error }}</p>
      <p v-else role="status">
        {{
          busy
            ? 'Reading save…'
            : message ||
              (storageOk
                ? 'Progress saves automatically in this browser.'
                : 'Storage unavailable. Export your save before closing this tab.')
        }}
      </p>
    </div>
    <div class="panel-actions"><button class="back" @click="emit('back')">Back</button></div>
  </template>
  <template v-else>
    <div class="panel-body save-body" @keydown.esc.stop="cancel">
      <dl>
        <div v-for="(record, i) of [profile, incoming.profile]" :key="i">
          <dt>{{ i ? 'From file' : 'Current' }}</dt>
          <dd>
            {{ record.checkpoint ? 'Wave ' + record.checkpoint.wave : 'No checkpoint' }}<br />Best
            {{ record.best.toLocaleString() }}
          </dd>
        </div>
      </dl>
      <p id="restore-warning" role="alert">
        This will {{ paused ? 'end your paused run and ' : '' }}replace your progress and settings in this
        browser. You can’t undo it.
      </p>
      <p v-if="error" class="save-error" role="alert">{{ error }}</p>
    </div>
    <div class="panel-actions" @keydown.esc.stop="cancel">
      <button ref="cancelButton" class="back" aria-describedby="restore-warning" @click="cancel">
        Cancel
      </button>
      <button class="danger" @click="confirm">Replace save</button>
    </div>
  </template>
</template>
