// A small synthesized arcade soundtrack. Audio starts on the first gesture.
const { random, floor } = Math
let muted = false,
  audio,
  master,
  noiseBuffer
function unlock() {
  if (muted) return
  try {
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      audio = new Context()
      master = audio.createGain()
      master.gain.value = 0.42
      master.connect(audio.destination)
      noiseBuffer = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  } catch {
    audio = null
  }
}
function tone(hz, end, len, vol, kind = 'square', delay = 0) {
  if (!audio || muted) return
  const t = audio.currentTime + delay,
    gain = audio.createGain(),
    osc = audio.createOscillator()
  osc.type = kind
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + len)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  osc.connect(gain).connect(master)
  osc.start(t)
  osc.stop(t + len)
}
function noise(vol, len, hz) {
  if (!audio || muted) return
  const t = audio.currentTime,
    src = audio.createBufferSource(),
    g = audio.createGain(),
    filter = audio.createBiquadFilter()
  src.buffer = noiseBuffer
  filter.type = 'lowpass'
  filter.frequency.value = hz
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(filter).connect(g).connect(master)
  src.start(t)
  src.stop(t + len)
}
const recent = new Map()
function sound(kind) {
  if (!audio || muted) return
  if (kind === 'hit' || kind === 'pop' || kind === 'fire' || kind === 'pickup') {
    if (audio.currentTime - (recent.get(kind) ?? -1) < 0.064) return
    recent.set(kind, audio.currentTime)
  }
  if (kind === 'fire') tone(975, 255, 0.105, 0.05, 'triangle')
  if (kind === 'hit') tone(315, 120, 0.09, 0.062)
  if (kind === 'pop') {
    noise(0.23, 0.18, 3100)
    tone(265, 53, 0.19, 0.15, 'triangle')
    tone(420 + random() * 70, 202, 0.13, 0.048, 'sawtooth')
  }
  if (kind === 'duck') {
    tone(306, 455, 0.12, 0.08, 'sawtooth')
    tone(434, 215, 0.18, 0.09, 'sawtooth', 0.08)
  }
  if (kind === 'hurt') {
    noise(0.5, 0.4, 1000)
    tone(175, 33, 0.52, 0.21, 'sawtooth')
  }
  if (kind === 'blitz') {
    noise(0.35, 0.47, 3500)
    tone(69, 1188, 0.58, 0.17, 'sawtooth')
  }
  const riff = {
    go: [392, 523, 659, 784, 1047],
    click: [660, 880],
    pickup: [740, 988, 1480],
    ready: [659, 0, 988, 1318],
    clear: [523, 659, 784, 1047, 0, 784, 1047],
    end: [392, 370, 330, 294, 0, 247, 196, 131]
  }[kind]
  if (riff)
    riff.forEach((v, i) => {
      if (v) tone(v, v, 0.23, 0.084, 'square', i * (kind === 'end' ? 0.148 : 0.073))
    })
}
function music(run, dt) {
  run.beatTime -= dt
  if (run.beatTime > 0) return
  run.beatTime += run.boss ? 0.124 : 0.144
  const i = run.beat++ % 64,
    root = (run.boss ? [98, 116.54, 87.31, 73.42] : [110, 87.31, 130.81, 98])[floor(i / 16)]
  if (i % 2 === 0) tone(root * (i % 8 === 6 ? 2 : 1), root, 0.23, 0.135, 'triangle')
  if (i % 4 === 0) tone(135, 41, 0.14, 0.123, 'sine')
  if (i % 8 === 4) noise(0.05, 0.13, 4200)
  if (i % 2) noise(0.026, 0.043, 9500)
  if (i % 16 === 3 || i % 16 === 6 || i % 16 === 10 || i % 16 === 13) {
    const n = root * [4, 6, 8, 6, 4, 8, 6, 12][floor(i / 8)]
    tone(n, n, 0.18, 0.019)
  }
}
function setMuted(value) {
  muted = value
  if (master) master.gain.value = muted ? 0 : 0.42
}

export { setMuted, unlock, sound, music }
