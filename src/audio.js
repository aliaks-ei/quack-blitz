// Synthesized arcade effects share the soundtrack's audio context.
const { random } = Math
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
      master.gain.value = effectsGain
      master.connect(audio.destination)
      noiseBuffer = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {})
    return audio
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
  if (!['ready', 'hurt', 'clear', 'phase', 'heart', 'blitz', 'end', 'duck'].includes(kind)) {
    if (audio.currentTime - (recent.get(kind) ?? -1) < 0.064) return
    recent.set(kind, audio.currentTime)
  }
  if (kind === 'fire') tone(975, 255, 0.105, 0.05, 'triangle')
  const cue = {
    Pulse: [1430, 720, 0.076, 0.085],
    Laser: [840, 490, 0.1, 0.047],
    Homing: [620, 1240, 0.14, 0.088],
    Ricochet: [345, 96, 0.115, 0.1],
    rail: [1930, 1260, 0.12, 0.08],
    armor: [1790, 340, 0.12, 0.084],
    block: [470, 1690, 0.22, 0.11],
    sight: [318, 640, 0.4, 0.055],
    release: [460, 110, 0.14, 0.09],
    blink: [450, 1710, 0.18, 0.1],
    body: [155, 58, 0.21, 0.16],
    egg: [352, 118, 0.13, 0.15],
    bolt: [1220, 200, 0.11, 0.11],
    mine: [138, 40, 0.28, 0.18],
    rock: [118, 34, 0.36, 0.19],
    Tesla: [1420, 142, 0.17, 0.075],
    beam: [781, 217, 0.23, 0.095],
    shard: [1830, 325, 0.13, 0.12]
  }[kind]
  if (cue) tone(...cue, ['beam', 'Tesla', 'armor'].includes(kind) ? 'sawtooth' : 'triangle')
  if (['egg', 'armor', 'Tesla', 'Homing', 'bolt', 'beam', 'shard'].includes(kind))
    noise(0.22, kind === 'beam' ? 0.28 : 0.12, 5200)
  if (kind === 'rock' || kind === 'mine') noise(0.47, 0.35, 860)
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
  if (kind === 'victory') {
    for (const hz of [523, 659, 784, 1047]) tone(hz, hz, 1.1, 0.075, 'triangle')
  }
  if (kind === 'blitz') {
    noise(0.35, 0.47, 3500)
    tone(69, 1188, 0.58, 0.17, 'sawtooth')
  }
  const riff = {
    phase: [262, 220, 165, 110],
    heart: [784, 988, 1175, 1568],
    go: [392, 523, 659, 784, 1047],
    click: [660, 880],
    pickup: [740, 988, 1480],
    skim: [760,1140],
    ready: [659, 0, 988, 1318],
    clear: [523, 659, 784, 1047, 0, 784, 1047],
    end: [392, 370, 330, 294, 0, 247, 196, 131]
  }[kind]
  if (riff)
    riff.forEach((v, i) => {
      if (v) tone(v, v, 0.23, 0.084, 'square', i * (kind === 'end' ? 0.148 : 0.073))
    })
}
// One oscillator follows the live beam, including pause, mute and resume.
let hum
export function laserHum(active) {
  if (!active || muted || !audio) {
    if (hum) {
      const now = audio.currentTime
      hum.gain.gain.cancelScheduledValues(now)
      hum.gain.gain.setTargetAtTime(0, now, 0.012)
      hum.osc.stop(now + 0.06)
      hum = undefined
    }
    return
  }
  if (hum) return
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = 'triangle'
  osc.frequency.value = 196
  gain.gain.value = 0
  gain.gain.setTargetAtTime(0.055, audio.currentTime, 0.012)
  osc.connect(gain).connect(master)
  osc.start()
  hum = { osc, gain }
}
let effectsGain = 0.42
function setMuted(value, volume) {
  effectsGain = (0.42 * volume) / 100
  muted = value
  if (muted) laserHum(false)
  if (master) master.gain.value = muted ? 0 : effectsGain
}

export function stopEffects() {
  laserHum(false)
  if (!master) return
  master.disconnect()
  master = audio.createGain()
  master.gain.value = muted ? 0 : effectsGain
  master.connect(audio.destination)
  recent.clear()
}
export { setMuted, unlock, sound }
