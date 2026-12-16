export const menu = '/music/01-the-ducks-have-ufos.mp3'
const first = '/music/02-first-contact.mp3'
const fried = '/music/03-fried-eggs.mp3'
const disco = '/music/04-fowl-play.mp3'
const frontier = '/music/05-final-frontier.mp3'
const boss = '/music/06-the-big-duck.mp3'
const galaxies = [first, fried, first, disco, frontier, fried, fried, first, frontier, frontier]

export function battleTrack(galaxy: number, isBoss: boolean) {
  return isBoss ? boss : galaxies[galaxy]
}

// Keep only the current decoded track. A paused game resumes at the same sample.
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
    offset = (now - start) % source.buffer!.duration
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
    source.connect(fade).connect(volume)
    const now = context.currentTime
    fade.gain.setValueAtTime(0, now)
    fade.gain.linearRampToValueAtTime(1, now + 0.8)
    source.start(now, offset)
    playing = { source, fade, start: now - offset }
  }

  return async function update(track: string | null, level: number) {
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
    buffer = undefined
    offset = 0
    const request = new AbortController()
    loading = request
    try {
      const response = await fetch(track, { signal: request.signal })
      if (!response.ok) throw new Error('Music unavailable')
      const decoded = await context.decodeAudioData(await response.arrayBuffer())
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
}
