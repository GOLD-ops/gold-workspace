<template>
  <button class="mode music" :aria-label="playing?'关闭音乐':'开启音乐'" :aria-pressed="playing" @click="toggle">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9v6h4l5 4V5L7 9Z"/>
      <path v-if="playing" d="M16 8q4 4 0 8m3-11q6 7 0 14"/>
      <path v-else d="m16 10 5 5m0-5-5 5"/>
    </svg>
  </button>
</template>
<script setup>
import {ref,onUnmounted,inject} from 'vue'
const night=inject('night')
const playing=ref(false)
let audio, timer, next, beat=0, bus, echo, harp, flute
// 6/8. Two eight-bar phrases followed by a contrasting middle and a
// quieter return. Zeroes leave space for the other voice.
const phrases=[
  [76,0,79,81,0,79],[76,0,74,72,0,0],[69,72,74,76,79,0],[74,0,0,0,67,69],
  [72,0,76,79,0,81],[83,81,79,76,0,74],[72,74,76,74,0,69],[72,0,0,0,0,0],
  [79,0,81,84,0,83],[81,79,76,74,0,0],[72,76,79,81,0,84],[83,0,79,74,0,76],
  [77,0,81,79,0,76],[74,76,79,74,0,67],[69,72,74,76,0,74],[72,0,0,0,0,0],
  [69,0,72,76,0,0],[71,0,74,79,76,74],[69,72,77,81,0,79],[76,0,0,0,72,71],
  [69,0,72,77,0,76],[74,0,69,67,0,0],[67,69,72,74,76,79],[81,0,79,0,0,0],
  [76,0,79,81,0,79],[76,0,74,72,0,0],[69,72,74,76,0,72],[71,0,0,0,0,67],
  [69,72,77,81,0,79],[76,0,72,74,0,69],[67,0,69,72,74,0],[72,0,0,0,0,0]
]
const chords={
 C:[36,55,60,64,67], G:[43,55,59,62,69], A:[45,52,57,60,64],
 F:[41,53,57,60,65], E:[40,52,55,59,64], D:[38,53,57,62,65]
}
const harmony='CEAGFCGC'+'CAFGFDGC'+'AGFCFDGC'+'CEAGFCGC'
function setup(){
  audio=new AudioContext()
  bus=audio.createGain()
  bus.gain.value=.48
  bus.connect(audio.destination)
  echo=audio.createDelay()
  echo.delayTime.value=.365
  const fade=audio.createGain()
  fade.gain.value=.18
  echo.connect(fade).connect(bus)
  fade.connect(echo)
  const wave=partials=>audio.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials))
  harp=wave([0,1,.43,.17,.09,.06,.023,.013])
  flute=wave([0,1,.09,.17,.035,.012])
}
function voice(note,t,length,volume,wave,pan=0){
  const osc=audio.createOscillator(),env=audio.createGain(),space=audio.createStereoPanner()
  space.pan.value=pan
  const freq=440*2**((note-69)/12)
  osc.frequency.value=freq
  if(wave)osc.setPeriodicWave(wave)
  const soft=wave===flute
  if(soft){
    osc.frequency.setValueAtTime(freq*.994,t)
    osc.frequency.linearRampToValueAtTime(freq,t+.07)
  }
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(volume,t+(soft ? .075:.009))
  env.gain.exponentialRampToValueAtTime(volume*(soft ? .56:.18),t+length*.66)
  env.gain.exponentialRampToValueAtTime(.00001,t+length+.23)
  osc.connect(env).connect(space)
  space.connect(bus)
  if(wave)space.connect(echo)
  osc.start(t)
  osc.stop(t+length+.25)
}
function schedule(){
  if(!playing.value)return
  const now=audio.currentTime
  const quiet=document.querySelector('.bells')
  bus.gain.setTargetAtTime(quiet ? .055:.48,now,.12)
  if(next<now)next=now+.035
  while(next<now+.25){
    const bar=Math.floor(beat/6)%32,i=beat%6,step=night.value ? .36:.287
    const chord=chords[harmony[bar]],phrase=phrases[bar],n=phrase[i]
    if(i===0||i===3)voice(chord[0]+(i?7:0),next,step*3,.098,null,-.12)
    const arpeggio=bar%2?[1,3,2,4,3,2]:[1,2,3,4,2,3]
    voice(chord[arpeggio[i]],next+.012,step*3.5,i%3 ? .047:.064,harp,-.42)
    if(n){
      const length=phrase[i+1]?1:phrase[i+2]?2:3
      voice(n,next,step*length,.101,night.value||bar>=16&&bar<24?flute:harp,.22)
      if(!i&&bar%2===0)voice(n+12,next+.02,.9,.021,null,.4)
    }else if(bar%4===3&&i>=3){
      voice(chord[7-i]+12,next,step*3,.048,harp,.55)
    }
    next+=step
    beat++
  }
  timer=setTimeout(schedule,90)
}
const gestures=new AbortController()
async function start(){
  gestures.abort()
  if(!window.AudioContext)return
  if(!audio)setup()
  await audio.resume()
  if(audio.state==='running'&&!playing.value){
    playing.value=true
    next=audio.currentTime+.04
    schedule()
  }
}
function toggle(){
  localStorage.setItem('town-muted',playing.value?'1':'0')
  if(playing.value){
    playing.value=false
    clearTimeout(timer)
    audio.suspend()
  }else start()
}
if(localStorage.getItem('town-muted')!=='1'){
  for(const type of ['pointerup','keydown']) window.addEventListener(type,e=>{
    if(!e.target.closest('.music,input')&&!e.repeat)start()
  },{signal:gestures.signal})
}
onUnmounted(()=>{gestures.abort();clearTimeout(timer);audio?.close()})
</script>
