export const menu = '/music/01-the-ducks-have-ufos.mp3'
const first = '/music/02-first-contact.mp3'
const fried = '/music/03-fried-eggs.mp3'
const disco = '/music/04-fowl-play.mp3'
const frontier = '/music/05-final-frontier.mp3'
const boss = '/music/06-the-big-duck.mp3'
const galaxies = [first, fried, first, disco, frontier, fried, fried, first, frontier, frontier]

// Matched passages in the decoded recordings, in seconds. Play the intro once.
export const loops = new Map<string, readonly number[]>([
  [menu, [15.25, 46.65175]],
  [first, [17.75, 86.75]],
  [fried, [22.75, 61.598]],
  [disco, [25.75, 55.75]],
  [frontier, [10, 71.71425]],
  [boss, [7.25, 64.85]]
] as const)

export function prepareLoop(buffer: AudioBuffer, track: string) {
  const cue = loops.get(track)
  if (!cue || cue[1] >= buffer.duration) return
  const [start, end] = cue.map((t) => Math.round(t * buffer.sampleRate))
  const length = Math.round(buffer.sampleRate * 0.18)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      const mix = (1 - Math.cos((Math.PI * i) / (length - 1))) / 2
      const at = end - length + i
      samples[at] += mix * (samples[start - length + i] - samples[at])
    }
  }
}

export function battleTrack(galaxy: number, isBoss: boolean) {
  return isBoss ? boss : galaxies[galaxy]
}

// Only the pre-boss wave preloads an additional track. Pausing resumes
// at the same sample without restarting a pending transition.
export function createPlayer(context: AudioContext) {
  const volume = context.createGain()
  volume.connect(context.destination)
  let current = ''
  let loading: AbortController | undefined
  let buffer: AudioBuffer | undefined
  let playing: { source: AudioBufferSourceNode; fade: GainNode; start: number } | undefined
  let offset = 0

  function stop(seconds: number) {
    if (!playing) return
    const { source, fade, start } = playing
    const now = context.currentTime
    const elapsed = now - start
    const end = source.loopEnd || source.buffer!.duration
    offset = elapsed < end ? elapsed : source.loopStart + ((elapsed - end) % (end - source.loopStart))
    const gain = fade.gain.value
    fade.gain.cancelScheduledValues(now)
    fade.gain.setValueAtTime(gain, now)
    fade.gain.setTargetAtTime(0, now, seconds / 5)
    source.stop(now + seconds)
    playing = undefined
  }

  function play() {
    if (!buffer || playing) return
    const source = context.createBufferSource()
    const fade = context.createGain()
    source.buffer = buffer
    source.loop = true
    const cue = loops.get(current)
    if (cue && cue[1] < buffer.duration) [source.loopStart, source.loopEnd] = cue
    source.connect(fade).connect(volume)
    const now = context.currentTime
    fade.gain.setValueAtTime(0, now)
    fade.gain.linearRampToValueAtTime(1, now + 0.8)
    source.start(now, offset)
    playing = { source, fade, start: now - offset }
  }

  async function decode(track: string, signal?: AbortSignal) {
    const response = await fetch(track, { signal })
    if (!response.ok) throw new Error('Music unavailable')
    const decoded = await context.decodeAudioData(await response.arrayBuffer())
    prepareLoop(decoded, track)
    return decoded
  }
  let pending: Promise<AudioBuffer | undefined> | undefined
  function prepareBoss() {
    pending ??= decode(boss).catch(() => undefined)
  }
  async function update(track: string | null, level: number) {
    volume.gain.setTargetAtTime(level / 100, context.currentTime, 0.015)
    if (track && track === current && (buffer || loading)) {
      play()
      return
    }
    loading?.abort()
    loading = undefined
    if (!track) {
      stop(0.04)
      return
    }
    current = track
    if (track === menu) pending = undefined
    buffer = undefined
    offset = 0
    const request = new AbortController()
    loading = request
    try {
      const prepared = track === boss ? pending : undefined
      if (prepared) pending = undefined
      const decoded = (await prepared) ?? (await decode(track, request.signal))
      if (request.signal.aborted) return
      stop(1.6)
      offset = 0
      buffer = decoded
      play()
    } catch {
      // A missed download must never interrupt the game or its synthesized effects.
    } finally {
      if (loading === request) loading = undefined
    }
  }
  return Object.assign(update, { prepareBoss })
}
