<template>
  <section class="round">
    <div class="stage arcade-art" :data-scene="id" :class="{ padOpen:id==='boat' && phase==='input', long:id==='boat' && cards.length>24 }">
      <div v-if="phase==='idle' && best!=null" class="best" :title="'个人最佳 · '+game.metric">
        <img src="/star.svg" alt="">最佳{{ id==='tea'?'误差':'' }} {{ formatScore(id,best) }}
      </div>
      <template v-if="id==='boat'">
        <img src="/boat.svg" alt="" class="boat" :class="{sail:phase==='show',gone:phase==='input'}">
        <div v-if="phase==='show'" class="cargo">{{ cards.join('') }}</div>
        <div v-else-if="phase==='input'" class="cargo answer">{{ digits }}<span>{{ '·'.repeat(cards.length-digits.length) }}</span></div>
      </template>
      <div v-else-if="id==='tea'" class="cup" :class="{brewing:phase==='input'}">
        <img src="/tea.svg" alt="茶盏">
      </div>
      <div v-else-if="id==='windows'" class="windows" :style="{'--cols':Math.sqrt(panes.length)}">
        <button v-for="(v,i) in panes" :key="i" :disabled="phase!=='input'" @click="pick(i)"
          :class="{blackout:phase==='dark',target:phase==='done' && i===changed,wrong:wrong===i}"
          :aria-label="'第'+(i+1)+'扇窗，'+(phase==='dark'?'熄灯':patterns[v])">
          <span :class="'lamp l'+v"><i></i></span>
        </button>
      </div>
      <div v-else-if="id==='bells'" class="bells">
        <button v-for="(note,i) in notes" :key="note" :style="{'--color':colors[i]}" :class="{lit:lit===i}"
          :disabled="phase!=='input'" @click="pick(i)"><span>{{ note }}</span></button>
      </div>
      <button v-else-if="id==='fire'" class="fire" :class="{ready:phase==='input',waiting:phase==='show'}"
        :disabled="!['show','input'].includes(phase)" :aria-label="phase==='input'?'萤火虫亮了，快点':'等待萤火虫发光'" @click="react">
        <img src="/fire.svg" alt="">
      </button>
      <div v-else class="garden">
        <button v-for="(_,i) in 16" :key="i" :disabled="phase!=='input'||picked.includes(i)" :aria-label="'第'+(i+1)+'格'"
          :class="{picked:picked.includes(i),bloom:bloom(i),wrong:wrong===i}" @click="pick(i)">
          <img v-if="bloom(i)||picked.includes(i)" src="/flowers.svg" alt="">
          <span v-else></span>
        </button>
      </div>
    </div>

    <div v-if="timed" class="samples" :aria-label="'已完成 '+samples.length+' 次，共 3 次'">
      <span v-for="(_,i) in 3" :key="i" :class="{filled:samples[i]!=null,active:!idle && samples.length===i}">
        <template v-if="samples[i]!=null">{{ id==='tea'?seconds(samples[i])+' 秒':samples[i]+' 毫秒' }}</template>
      </span>
    </div>
    <p class="notice" role="status">
      <b v-if="progress">{{ progress }}</b>
      <span>{{ help ? game.tip : status }}</span>
    </p>
    <div v-if="id==='boat' && phase==='input'" class="pad">
      <button v-for="n in 9" :key="n" @click="type(n)">{{ n }}</button>
      <button @click="erase" aria-label="退一位">退格</button>
      <button @click="type(0)">0</button>
      <button class="ok" :disabled="digits.length!==cards.length" @click="submitDigits">确定</button>
    </div>
    <div v-else-if="idle || id==='tea'" class="actions">
      <button v-if="idle" class="tool help" aria-label="玩法" title="玩法" :aria-pressed="help" @click="help=!help">?</button>
      <button class="arcade-primary" :disabled="!idle && !['wait','input'].includes(phase)" @click="idle?begin():tea()">{{ actionText }}</button>
      <button v-if="idle" class="tool" aria-label="小镇榜" title="小镇榜" @click="emit('rank')"><img src="/laurel.svg" alt=""></button>
    </div>
    <small v-if="offline" class="offline">本局仅记个人最佳</small>
  </section>
</template>

<script setup>
import { ref, computed, inject, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api'
import { formatScore, practice } from './arcade'

const props = defineProps({ game:Object, resident:Boolean, best:Number })
const emit = defineEmits(['result','rank'])
const { id, timed } = props.game
const listeningForBells = inject('listeningForBells')
const notes = ['宫','商','角','徵','羽']
const colors = ['#ff9481','#ffc852','#86cfad','#85bff2','#cca2ea']
const patterns = ['橙色菱花','蓝色圆月','粉色花瓣','绿色十字']
const phase = ref('idle'), message = ref(''), round = ref(0)
const cards = ref([]), picked = ref([]), samples = ref([]), digits = ref('')
const changed = ref(-1), wrong = ref(-1), lit = ref(-1), offline = ref(false)
const idle = computed(() => ['idle','done'].includes(phase.value))
const help = ref(false)
const actionText = computed(() => {
  if (phase.value==='loading') return '准备中…'
  if (phase.value==='saving') return '记分中…'
  if (phase.value==='done') return '再来一次'
  if (id!=='tea') return '开始挑战'
  if (phase.value==='input') return '出汤'
  return phase.value==='wait'?'下一盏':'开始泡茶'
})
const status = computed(() => {
  if (phase.value==='idle') return props.game.prompt
  if (['loading','saving'].includes(phase.value)) return id==='tea'?'':actionText.value
  if (id==='fire' && phase.value==='input') return '亮了，快点！'
  return message.value
})
const progress = computed(() => {
  if (timed || idle.value || ['loading','saving','success'].includes(phase.value)) return ''
  const label = '第 '+(round.value+1)+' 轮'
  if (phase.value!=='input' || ['windows','boat'].includes(id)) return label
  return label+' · '+picked.value.length+'/'+cards.value.length
})
const panes = computed(() => {
  if (!cards.value.length) return [0,2,1,3,1,0,2,3,0]
  return cards.value.map((v,i) => i===changed.value && ['input','done','saving','success'].includes(phase.value) ? (v+1)%4 : v)
})
const bloom = i => phase.value==='idle' ? [1,7,12].includes(i) : ['show','done'].includes(phase.value) && cards.value.includes(i)
let timer,dim,audio,start,session,serial=0
function clear() {
  clearTimeout(timer)
  clearTimeout(dim)
  lit.value=-1
}
function stop(text) {
  serial++
  clear()
  phase.value='done'
  message.value=text
}
function visibility() {
  if (document.hidden && !idle.value) stop('挑战已中断')
}
onMounted(() => {
  if (id === 'bells') listeningForBells.value = true
  window.addEventListener('keydown',keyboard)
  document.addEventListener('visibilitychange',visibility)
})
onBeforeUnmount(() => {
  if (id === 'bells') listeningForBells.value = false
  serial++
  clear()
  audio?.close()
  window.removeEventListener('keydown',keyboard)
  document.removeEventListener('visibilitychange',visibility)
})

async function send(action,body) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(),5000)
  try {
    return await api('/api/town/games/'+id+'/'+action,{method:'POST',body,signal:controller.signal})
  } finally {
    clearTimeout(timeout)
  }
}

async function begin() {
  const token = ++serial
  clear()
  help.value=false
  phase.value='loading'
  picked.value=[]
  samples.value=[]
  round.value=0
  wrong.value=-1
  changed.value=-1
  digits.value=''
  cards.value=[]
  offline.value=false
  session=null
  if (id==='bells' && window.AudioContext && localStorage.getItem('town-muted')!=='1') {
    audio ??= new AudioContext()
    audio.resume().catch(()=>{})
  }
  let data
  if (props.resident) {
    try { data = await send('start',{}) }
    catch { offline.value=true }
  }
  if (token!==serial) return
  session=data?.session
  if (id==='fire') waitForLight()
  else if (id==='tea') {
    phase.value='wait'
    tea()
  } else show(data || practice(id,0))
}

async function won(answer) {
  const token = serial
  phase.value='saving'
  let next
  let score = round.value+(id==='boat'?4:1)
  if (timed) score = Math.round(answer.reduce((sum,n) => sum+(id==='tea'?Math.abs(n-3000):n),0)/3)
  if (session) {
    try {
      const data = await send('turn',{session,round:round.value,answer})
      next=data.next
      score=data.score
    } catch {
      offline.value=true
      session=null
    }
  }
  if (token!==serial) return
  emit('result',id,score)
  if (timed) {
    stop(props.game.metric+' '+formatScore(id,score))
    return
  }
  round.value++
  if (round.value===100) return stop('百轮全通！本次纪录 '+formatScore(id,score))
  phase.value='success'
  message.value='答对了 · '+formatScore(id,score)
  timer=setTimeout(()=>show(next || practice(id,round.value,cards.value)),850)
}

function show(data) {
  cards.value=data.cards
  changed.value=data.changed ?? -1
  picked.value=[]
  digits.value=''
  phase.value='show'
  if (id==='boat') {
    message.value='记住这串数字'
    timer=setTimeout(()=>{
      phase.value='input'
      message.value='从最后一位开始输入'
    },1800+cards.value.length*220)
  } else if (id==='windows') {
    message.value='记住窗灯'
    timer=setTimeout(()=>{
      phase.value='dark'
      message.value='灯灭了…'
      timer=setTimeout(()=>{
        phase.value='input'
        message.value='哪扇窗换了灯？'
      },560)
    },Math.max(950,2550-round.value*95))
  } else if (id==='flowers') {
    message.value='记住花的位置'
    timer=setTimeout(()=>{
      phase.value='input'
      message.value='点出刚才的花'
    },Math.max(700,2000-70*round.value))
  } else {
    message.value='记住铃声顺序'
    let i=0
    function next() {
      if (i===cards.value.length) {
        phase.value='input'
        message.value='按顺序敲铃'
      } else {
        ring(cards.value[i++])
        timer=setTimeout(next,595)
      }
    }
    timer=setTimeout(next,470)
  }
}

function type(n) {
  if (digits.value.length<cards.value.length) digits.value+=String(n)
}
function erase() { digits.value=digits.value.slice(0,-1) }
function keyboard(e) {
  if (id!=='boat' || phase.value!=='input' || e.altKey || e.metaKey || e.ctrlKey) return
  if (/^\d$/.test(e.key)) type(e.key)
  else if (e.key==='Backspace') erase()
  else if (e.key==='Enter') submitDigits()
  else return
  e.preventDefault()
}
function submitDigits() {
  if (phase.value!=='input'||digits.value.length!==cards.value.length) return
  const answer=[...cards.value].reverse().join('')
  if (digits.value!==answer) return stop('正确倒序 · '+answer)
  won([...digits.value].map(Number))
}
function pick(i) {
  if (phase.value!=='input') return
  if (id==='bells') ring(i)
  const expected=cards.value[picked.value.length]
  const correct=id==='windows'?i===changed.value:id==='bells'?expected===i:cards.value.includes(i)
  if (!correct) {
    wrong.value=i
    const hint=id==='bells'?'下一声是「'+notes[expected]+'」。':id==='windows'?'标绿的窗才换了灯。':'这格没有开花。'
    return stop('通过 '+round.value+' 轮。'+hint)
  }
  picked.value.push(i)
  if (id==='windows'||picked.value.length===cards.value.length) {
    won(id==='flowers'?[...picked.value].sort((a,b)=>a-b):[...picked.value])
  }
}
function ring(i) {
  clearTimeout(dim)
  lit.value=i
  dim=setTimeout(()=>lit.value=-1,345)
  if (!audio) return
  const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  tone.frequency.value=[523,587,659,784,880][i]
  gain.gain.setValueAtTime(.11,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+1.3)
  tone.connect(gain).connect(audio.destination)
  tone.start(t)
  tone.stop(t+1.4)
}

function waitForLight() {
  phase.value='show'
  message.value='等它发光…'
  timer=setTimeout(()=>{
    phase.value='input'
    start=performance.now()
  },1300+Math.random()*2600)
}
function react() {
  if (phase.value==='show') return stop('抢早了！等亮起后再点。')
  if (phase.value!=='input') return
  samples.value.push(Math.round(performance.now()-start))
  if (samples.value.length<3) waitForLight()
  else won(samples.value)
}
const seconds = ms => (ms/1000).toFixed(3)
const deviation = ms => ms===3000?'分毫不差':(ms>3000?'晚了 ':'早了 ')+seconds(Math.abs(ms-3000))+' 秒'
function tea() {
  if (phase.value==='wait') {
    message.value='默数 3 秒…'
    phase.value='input'
    start=performance.now()
  } else if (phase.value==='input') {
    const ms=Math.round(performance.now()-start)
    if (ms>120000) return stop('茶凉了，再泡一盏吧。')
    samples.value.push(ms)
    if (samples.value.length===3) return won(samples.value)
    message.value=deviation(ms)
    phase.value='wait'
  }
}
</script>

<style scoped>
.round { color:#462e39 }
button { font:inherit; cursor:pointer; font-weight:800; color:inherit; padding:0; border:2px solid #462e39; border-radius:6px; box-shadow:0 3px #573742; background:#fff8e2; touch-action:manipulation }
button:disabled { cursor:default; opacity:1 }
button:active:not(:disabled) { translate:0 2px; box-shadow:none }
button:hover:not(:disabled) { filter:brightness(1.05) }
.stage { position:relative; display:grid; place-items:center; width:100%; min-height:145px; aspect-ratio:2/1; isolation:isolate; border:2px solid #502d3d; border-radius:8px; box-shadow:0 3px #ca9153; overflow:hidden; container-type:inline-size }
.stage[data-scene=windows],.stage[data-scene=flowers] { min-height:209px; aspect-ratio:1.68/1 }
.stage.padOpen { min-height:94px; aspect-ratio:3.55/1 }
.stage.long:has(.cargo) { aspect-ratio:auto; padding-block:5px }
.stage.long .cargo { margin-block:0; font-size:clamp(15px,4cqw,19px) }
.best { position:absolute; left:8px; top:8px; z-index:2; display:flex; align-items:center; gap:5px; background:#352439da; color:#fff6ce; border:1px solid #ffefa657; border-radius:5px; padding:4px 8px; font-size:12px; font-variant-numeric:tabular-nums }
.best img { width:16px; height:16px; image-rendering:pixelated }
.stage:is([data-scene=windows],[data-scene=flowers],[data-scene=bells]) .best { top:auto; left:auto; bottom:7px }
.notice { min-height:24px; line-height:1.6; margin:16px 0 0; color:#61402f; font-size:15px; font-weight:600; overflow-wrap:anywhere; text-wrap:balance }
.notice b { color:#1a7165; white-space:nowrap; margin-right:.7em; font-size:14px }
.actions { display:flex; justify-content:center; gap:10px; margin-top:14px }
.actions .arcade-primary { flex:1; max-width:calc(100% - 112px) }
.tool { flex:0 0 46px; display:grid; place-items:center; height:46px; box-shadow:inset 0 -3px #ecd09e,0 3px #593441 }
.tool img { width:25px; height:25px; image-rendering:pixelated }
.help { font:bold 23px/1 Consolas,monospace }
.help[aria-pressed=true] { background:#bfe6d7 }
.offline { display:block; margin-top:12px; color:#90412b }
.cargo,.samples { font-variant-numeric:tabular-nums }
.samples { display:grid; grid-template-columns:repeat(3,1fr); align-items:center; gap:8px; height:24px; margin:13px auto 0; max-width:330px }
.samples span { display:flex; flex-direction:column; align-items:center; gap:4px; color:#206456; font-size:13px; font-weight:800; line-height:1 }
.samples span::after { content:""; width:67%; height:5px; border-radius:2px; background:#e2c99d }
.samples .active::after { background:#e99d38 }
.samples .filled::after { background:#42a08a }
.samples+.notice { margin-top:7px }
.boat { position:absolute; width:20%; left:40%; bottom:12%; image-rendering:pixelated; filter:drop-shadow(0 4px #23304354) }
.boat.sail { animation:sail 2.5s ease-in-out infinite alternate }
.boat.gone { transform:translateX(360%); transition:transform .52s }
@keyframes sail { from{ transform:translate(-72%,0) } to{ transform:translate(72%,-3px) } }
.cargo { z-index:1; align-self:start; margin-top:4%; max-width:95%; overflow-wrap:anywhere; padding:6px 13px 6px 17px; color:#392437; border:2px solid; border-radius:5px; background:#fff9df; box-shadow:0 3px #704735; font:bold clamp(20px,7cqw,30px)/1.25 Consolas,monospace; letter-spacing:.14em }
.cargo.answer { align-self:center; margin:4px 0 }
.cargo span { color:#b68457 }
.pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-top:12px }
.pad button { min-height:clamp(35px,6svh,46px); font-size:17px; background:#fffbed }
.pad .ok { background:#a8e5bf }
.pad .ok:disabled { background:#e7dabf; color:#785b4f }
.cup { position:absolute; width:24%; bottom:4%; transform:translateX(3%); filter:drop-shadow(0 5px 2px #421d2990) }
.cup img { display:block; width:100%; image-rendering:pixelated }
.cup::after { content:""; position:absolute; inset:0; background:#fff6dc; mask:url(/tea.svg) center / contain no-repeat; clip-path:inset(0 0 68% 0); opacity:.85 }
.brewing { filter:drop-shadow(0 0 9px #fff5a2) }
.brewing::after { animation:steam 1.33s ease-in-out infinite alternate }
@keyframes steam { to { transform:translateY(-8%); opacity:.35 } }
.fire { position:absolute; inset:0; width:100%; height:100%; background:transparent; border:none; border-radius:0; box-shadow:none; display:grid; place-items:center }
.fire img { width:17%; height:auto; image-rendering:pixelated; filter:drop-shadow(0 0 9px #fff78c) }
.fire.waiting img { filter:brightness(.55) saturate(.25) }
.fire.ready { background:#fff7871c }
.fire.ready img { filter:brightness(1.5) drop-shadow(0 0 15px #fff554) drop-shadow(0 0 22px #deff19) }
.fire:active:not(:disabled) { translate:none }
.fire:focus-visible { outline-offset:-4px }
.best ~ :is(.windows,.garden) { height:calc(100% - 46px); translate:0 -16px }
.windows,.garden { display:grid; position:absolute; padding:6px; aspect-ratio:1; height:95%; grid-template-columns:repeat(var(--cols,4),minmax(0,1fr)); grid-template-rows:repeat(var(--cols,4),minmax(0,1fr)); gap:6px; border-radius:6px; background:#24243ca8; box-shadow:0 2px 0 #31172e32 }
.windows button { min-height:0; background:#8e493b; border:2px solid #321936; box-shadow:0 2px #b06346; display:grid; place-items:center; border-radius:3px }
.lamp { width:89%; height:89%; background:#ffc557; border:2px solid #552b33; display:grid; place-items:center; box-shadow:inset 0 0 0 2px #fff29b99,0 0 10px #fad89b44; position:relative }
.lamp::before,.lamp::after { content:""; position:absolute; inset:0; margin:auto; width:100%; height:2px; background:#683445 }
.lamp::after { height:100%; width:2px }
.lamp i { position:relative; width:32%; aspect-ratio:1; background:#fff3a2; z-index:1; border:1px solid #753941; transform:rotate(45deg) }
.lamp.l1 { background:#6fc3ed }
.lamp.l1 i { background:#e3f8ff; border-radius:50% }
.lamp.l2 { background:#f483a5 }
.lamp.l2 i { border-radius:50% 0; background:#ffc5df }
.lamp.l3 { background:#65d2ac }
.lamp.l3 i { transform:none; background:#e3fcbb; clip-path:polygon(30% 0,70% 0,70% 30%,100% 30%,100% 70%,70% 70%,70% 100%,30% 100%,30% 70%,0 70%,0 30%,30% 30%) }
.blackout .lamp { background:#211e3c; box-shadow:none }
.blackout i { visibility:hidden }
.windows button.target { outline:3px solid #a1ff7a }
.windows button.wrong,.garden button.wrong { outline:3px solid #ff5446 }
.garden { background:#3d562ba6 }
.garden button { display:grid; grid-template: minmax(0,1fr) / minmax(0,1fr); place-items:center; min-height:0; min-width:0; background:#bdda76; border:2px solid #43572b; border-radius:5px; box-shadow:inset 0 3px #e4f699,0 2px #5d6428 }
.garden button.bloom { background:#fff5b0; box-shadow:inset 0 3px #fffde0 }
.garden button.picked { background:#7ed8ad; box-shadow:inset 0 3px #b3f3d3 }
.garden img { width:79%; height:79%; object-fit:contain; image-rendering:pixelated }
.garden span { width:20%; aspect-ratio:1; background:#92ba5e; clip-path:polygon(0 0,38% 15%,48% 50%,60% 32%,100% 25%,89% 76%,51% 90%,12% 65%) }
.bells { position:absolute; inset:10% 5% 18%; display:flex; justify-content:center; gap:3%; align-items:center }
.bells button { width:17%; height:55%; background:transparent; position:relative; padding:0; border:0; border-radius:0; box-shadow:none; display:grid; place-items:center; transform-origin:top }
.bells button::before { content:""; position:absolute; width:3px; bottom:60%; height:90%; background:#542f39 }
.bells button::after { content:""; position:absolute; width:17%; top:92%; height:33%; border:2px solid #57333a; background:#fff5b3; box-shadow:inset 0 -5px var(--color) }
.bells span { display:grid; place-items:center; position:relative; width:100%; height:88%; border:2px solid #553340; border-radius:52% 52% 20% 20%; background:var(--color); box-shadow:inset 0 -6px #48233124,inset 0 4px #fff8c377,0 3px #53293b; font-weight:900; font-size:clamp(15px,5cqw,22px); text-shadow:0 1px #fff8d3 }
.bells .lit { transform:rotate(-12deg) scale(1.06) }
.bells .lit span { background:#fff8ad; box-shadow:0 0 16px 6px #ffd043; outline:3px solid #fff }
@media(max-width:390px) { .notice { font-size:14px } .actions { gap:8px } .tool { flex-basis:42px } .actions .arcade-primary { max-width:calc(100% - 100px) } }
</style>
