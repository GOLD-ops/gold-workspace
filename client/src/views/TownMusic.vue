<template>
  <button class="mode music" :title="(playing?'关闭':'播放')+'《风铃过桥》'" :aria-label="playing?'关闭音乐':'开启音乐'" :aria-pressed="playing" @click="toggle">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9v6h4l5 4V5L7 9Z"/>
      <path v-if="playing" d="M16 8q4 4 0 8m3-11q6 7 0 14"/>
      <path v-else d="m16 10 5 5m0-5-5 5"/>
    </svg>
  </button>
  <audio ref="track" preload="none" loop @error="stop"></audio>
</template>
<script setup>
import { ref, inject, onMounted, onBeforeUnmount, watch } from 'vue'
import theme from '../assets/wind-chimes.mp3'

const night = inject('night')
const bells = inject('listeningForBells')
const playing = ref(false)
const track = ref(null)
const gestures = new AbortController()
let context, output, tone, pauseTimer, revision = 0

// Stream the MP3. Avoid holding the whole decoded stereo track in mobile memory.
function connect(player) {
  if (context || !window.AudioContext) return
  let graph
  try {
    graph = new AudioContext()
    const filter = graph.createBiquadFilter()
    filter.type = 'highshelf'
    filter.frequency.value = 2000
    const gain = graph.createGain()
    gain.gain.value = 0
    graph.createMediaElementSource(player).connect(filter).connect(gain).connect(graph.destination)
    context = graph
    tone = filter
    output = gain
  } catch {
    // The native player still works on devices with no available audio context.
    graph?.close()
  }
}

// Keep the same phrase going at dusk. Make space for the bell game's notes.
function mix() {
  const volume = !playing.value ? 0 : bells.value ? .024 : night.value ? .26 : .37
  if (!context) {
    if (track.value) track.value.volume = volume
    return
  }
  const now = context.currentTime
  tone.gain.setTargetAtTime(night.value ? -4 : 0, now, .4)
  output.gain.setTargetAtTime(volume, now, !playing.value ? .022 : bells.value ? .07 : .24)
}
watch([night, bells], mix)

async function start() {
  const player = track.value
  if (playing.value || !player || document.hidden) return
  const attempt = ++revision
  clearTimeout(pauseTimer)
  playing.value = true
  if (!player.src) player.src = theme
  else if (player.error) player.load()
  try {
    // Call both inside the user gesture, including on touch devices.
    connect(player)
    mix()
    await Promise.all([context?.resume(), player.play()])
    if (revision === attempt) gestures.abort()
  } catch {
    if (revision === attempt) stop()
  }
}
function stop() {
  revision++
  playing.value = false
  mix()
  clearTimeout(pauseTimer)
  pauseTimer = setTimeout(() => {
    track.value?.pause()
    context?.suspend().catch(() => {})
  }, 150)
}
function toggle() {
  gestures.abort()
  try { localStorage.setItem('town-muted', playing.value ? '1' : '0') } catch { /* private browsing */ }
  if (playing.value) stop()
  else start()
}
function firstGesture(e) {
  if (e.repeat || e.target.closest?.('.music, input, textarea, [contenteditable]')) return
  start()
}

onMounted(() => {
  try { if (localStorage.getItem('town-muted') === '1') return } catch { return }
  for (const type of ['pointerup', 'keydown']) {
    window.addEventListener(type, firstGesture, { signal: gestures.signal })
  }
})
onBeforeUnmount(() => {
  revision++
  gestures.abort()
  clearTimeout(pauseTimer)
  track.value.pause()
  track.value.removeAttribute('src')
  track.value.load()
  context?.close()
})
</script>
