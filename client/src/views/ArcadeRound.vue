<template>
  <section class="round">
    <p class="notice" aria-live="polite">{{ message }}</p>
    <template v-if="id==='boat'">
      <div class="river">
        <div v-if="phase==='show'" class="cargo" :style="{fontSize:cards.length>10?'17px':'25px'}">{{ cards.join('') }}</div>
        <div v-else class="cargo answer">{{ digits || (phase==='input'?'从最后一位开始':'逆水行舟') }}</div>
        <img src="/boat.svg" alt="" :class="{sail:phase==='show',gone:phase==='input'}">
      </div>
      <div class="pad" v-if="phase==='input'">
        <button v-for="n in 9" :key="n" @click="type(n)">{{ n }}</button>
        <button @click="erase" aria-label="退一位">退格</button>
        <button @click="type(0)">0</button>
        <button class="ok" :disabled="digits.length!==cards.length" @click="submitDigits">确定</button>
      </div>
    </template>
    <template v-else-if="id==='tea'">
      <div class="teahouse">
        <div class="lantern"></div>
        <img src="/tea.svg" alt="茶盏" :class="{brewing:phase==='input'}">
        <strong>{{ phase==='input'?'静候茶香…':'三秒一盏' }}</strong>
      </div>
      <div class="cups">
        <div v-for="n in 3" :key="n">
          第{{ ['一','二','三'][n-1] }}盏
          <b>{{ samples[n-1] == null ? '—' : seconds(samples[n-1])+' 秒' }}</b>
          <small v-if="samples[n-1] != null">{{ deviation(samples[n-1]) }}</small>
        </div>
      </div>
      <button class="primary" v-if="phase==='wait'||phase==='input'" @click="tea">{{ phase==='input'?'出汤':'开始泡茶' }}</button>
    </template>
    <div v-else-if="id==='windows'" class="windows" :style="{'--cols':Math.sqrt(panes.length)}">
      <button v-for="(v,i) in panes" :key="i" :disabled="phase!=='input'" @click="pick(i)"
        :class="{blackout:phase==='dark',target:phase==='done'&&i===changed,wrong:wrong===i}"
        :aria-label="'第'+(i+1)+'扇窗，'+(phase==='dark'?'熄灯':patterns[v])">
        <span :class="'lamp l'+v"><i></i></span>
      </button>
    </div>
    <div v-else-if="id==='bells'" class="bells">
      <button v-for="(note,i) in notes" :key="note" :style="{background:colors[i]}" :class="{lit:lit===i}" :disabled="phase!=='input'" @click="pick(i)">{{ note }}</button>
    </div>
    <button v-else-if="id==='fire'" class="fire" :class="{ready:phase==='input'}" :disabled="!['show','input'].includes(phase)" @click="react">
      <i></i>{{ phase==='input'?'亮了，快点！':phase==='show'?'等萤火虫亮起来':'萤火虫在休息' }}
    </button>
    <div v-else class="garden">
      <button v-for="(_,i) in 16" :key="i" :disabled="phase!=='input'||picked.includes(i)" :aria-label="'第'+(i+1)+'格'"
        :class="{picked:picked.includes(i),bloom:bloom(i),wrong:wrong===i}" @click="pick(i)">
        <img v-if="bloom(i)||picked.includes(i)" src="/flowers.svg" alt="">
        <span v-else>·</span>
      </button>
    </div>
    <button v-if="idle" class="primary" @click="begin">{{ phase==='done'?'再来一次':'开始挑战' }}</button>
    <div v-else class="progress">{{ progress }}</div>
    <small v-if="offline" class="offline">本局只计个人最佳，暂未同步到小镇榜。</small>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api'
import { formatScore, practice } from './arcade'

const props = defineProps({ game:Object, resident:Boolean })
const emit = defineEmits(['result'])
const { id, timed } = props.game
const notes = ['宫','商','角','徵','羽']
const colors = ['#ff9481','#ffc852','#86cfad','#85bff2','#cca2ea']
const patterns = ['橙色菱花','蓝色圆月','粉色花瓣','绿色十字']
const phase = ref('idle'), message = ref(props.game.tip), round = ref(0)
const cards = ref([]), picked = ref([]), samples = ref([]), digits = ref('')
const changed = ref(-1), wrong = ref(-1), lit = ref(-1), offline = ref(false)
const idle = computed(() => ['idle','done'].includes(phase.value))
const progress = computed(() => {
  if (phase.value==='loading') return '正在准备…'
  if (phase.value==='saving') return '正在记分…'
  if (timed) return '第 '+(samples.value.length+1)+' / 3 次'
  if (id==='boat') return '第 '+(round.value+1)+' 轮　'+digits.value.length+' / '+cards.value.length+' 位'
  if (id==='windows') return '第 '+(round.value+1)+' 轮'
  return '第 '+(round.value+1)+' 轮　'+picked.value.length+' / '+cards.value.length
})
const panes = computed(() => {
  if (!cards.value.length) return [0,2,1,3,1,0,2,3,0]
  return cards.value.map((v,i) => i===changed.value && ['input','done','saving','success'].includes(phase.value) ? (v+1)%4 : v)
})
const bloom = i => ['show','done'].includes(phase.value) && cards.value.includes(i)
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
  if (document.hidden && !idle.value) stop('已离开挑战画面，回来后可以重新开始。')
}
onMounted(() => {
  window.addEventListener('keydown',keyboard)
  document.addEventListener('visibilitychange',visibility)
})
onBeforeUnmount(() => {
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
    message.value='准备好了就开始，凭感觉泡 3 秒。'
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
    stop((id==='tea'?'三盏茶，平均误差 ':'平均反应时间 ')+(id==='tea'?seconds(score)+' 秒':formatScore(id,score)))
    return
  }
  round.value++
  if (round.value===100) return stop('百轮全通！本次纪录 '+formatScore(id,score))
  phase.value='success'
  message.value='答对了！已通过 '+formatScore(id,score)+'。'
  timer=setTimeout(()=>show(next || practice(id,round.value,cards.value)),850)
}

function show(data) {
  cards.value=data.cards
  changed.value=data.changed ?? -1
  picked.value=[]
  digits.value=''
  phase.value='show'
  if (id==='boat') {
    message.value='看清这 '+cards.value.length+' 位数字，等小舟漂走。'
    timer=setTimeout(()=>{
      phase.value='input'
      message.value='倒着写下刚才的数字。'
    },1800+cards.value.length*220)
  } else if (id==='windows') {
    message.value='留心每一盏窗灯。'
    timer=setTimeout(()=>{
      phase.value='dark'
      message.value='风吹灯灭…'
      timer=setTimeout(()=>{
        phase.value='input'
        message.value='哪扇窗换了灯？'
      },560)
    },Math.max(950,2550-round.value*95))
  } else if (id==='flowers') {
    message.value='留心花开的位置。'
    timer=setTimeout(()=>{
      phase.value='input'
      message.value='刚才哪些格子开过花？'
    },Math.max(700,2000-70*round.value))
  } else {
    message.value='听一听，记住亮铃的顺序。'
    let i=0
    function next() {
      if (i===cards.value.length) {
        phase.value='input'
        message.value='轮到你了，按顺序敲响它们。'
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
  if (digits.value!==answer) return stop('纸舟上是 '+cards.value.join('')+'，倒过来是 '+answer+'。')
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
  message.value='准备好了吗？请等它发光。'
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
    message.value='凭感觉等 3 秒，再点「出汤」。'
    phase.value='input'
    start=performance.now()
  } else if (phase.value==='input') {
    const ms=Math.round(performance.now()-start)
    if (ms>120000) return stop('茶凉了，再泡一盏吧。')
    samples.value.push(ms)
    if (samples.value.length===3) return won(samples.value)
    message.value='这一盏 '+seconds(ms)+' 秒，'+deviation(ms)+'。'
    phase.value='wait'
  }
}
</script>

<style scoped>
.round { color:#462e39; margin-top:12px }
.notice { min-height:3.3em; display:grid; place-items:center; margin:8px 0 12px; line-height:1.65; overflow-wrap:anywhere; color:#784529 }
button { font:inherit; cursor:pointer; font-weight:800; color:inherit; border:2px solid #462e39; border-radius:5px; box-shadow:0 3px #573742; background:#fff4d3; touch-action:manipulation }
button:disabled { cursor:default; opacity:1 }
button:active:not(:disabled) { translate:0 2px; box-shadow:none }
button:hover:not(:disabled) { filter:brightness(1.06) }
.primary,.progress { margin-top:16px; width:100%; min-height:44px; font-size:16px; font-weight:800 }
.primary { background:#ffd35f; box-shadow:inset 0 3px #fff19c,inset 0 -4px #eb983a,0 3px #482838 }
.progress { display:grid; place-items:center; color:#785037; min-height:24px; font-size:14px }
.offline { display:block; color:#90412b; margin-top:12px }
.river,.teahouse,.fire,.windows { width:100%; border:3px solid #502d3d; border-radius:6px; overflow:hidden; position:relative }
.river { background:linear-gradient(#a2dff6 49%,#f8e6a8 49% 54%,#6fc1bf 54% 79%,#52a5ae 79%); padding:10px; min-height:130px }
.river::before,.river::after { content:""; position:absolute; bottom:23px; left:9%; height:4px; width:31px; background:#c4fff1; box-shadow:24px 10px #82d6ce,70px -7px #fffbea,13px -13px #b8f6ec }
.river::after { left:73%; bottom:31px }
.river img { position:absolute; left:calc(50% - 37px); bottom:4px; width:74px; image-rendering:pixelated }
.river img.sail { animation:sail 2.5s ease-in-out infinite alternate }
.river .gone { transform:translateX(300px); transition:transform .52s }
@keyframes sail { from{ transform:translate(-65%,0) } to{ transform:translate(65%,-3px) } }
.cargo { position:relative; z-index:1; display:inline-block; min-width:45%; max-width:100%; overflow-wrap:anywhere; padding:7px 10px; border:2px solid; border-radius:4px; background:#fffce3; font-weight:900; font-variant-numeric:tabular-nums; letter-spacing:.22em }
.answer { font-size:18px; letter-spacing:.1em }
.pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:12px auto 2px }
.pad button { height:clamp(36px,6svh,46px); font-size:17px }
.pad .ok { background:#a8e5bf }
.pad .ok:disabled { background:#e7dabf; color:#785b4f }
.teahouse { background:linear-gradient(#29355f 0%,#5f6593 70%,#a4613e 70% 74%,#713f35 74%); min-height:146px; color:#ffedbe; box-shadow:inset 8px 0 #814132,inset -8px 0 #814132 }
.teahouse::before,.fire::before { content:""; position:absolute; top:18px; width:4px; height:4px; left:18%; background:#fcf1b9; box-shadow:42px 14px #fff6c1,-25px 43px #ffc767,75px -4px #beceff,185px 22px #fff3ab,218px 53px #ead78b,241px 3px #fffac4,128px 19px #fbf2cc }
.teahouse img { width:86px; image-rendering:pixelated; position:absolute; bottom:25px; left:calc(50% - 43px) }
.teahouse .brewing { filter:drop-shadow(0 0 12px #ffcc62) }
.teahouse strong { display:block; margin-top:12px; letter-spacing:.18em; text-shadow:0 2px #34203d }
.lantern { position:absolute; right:12%; top:11px; width:20px; height:29px; border-block:4px solid #512e3c; background:#ff8759; box-shadow:inset 5px 0 #d45647,inset -5px 0 #d45647,0 0 14px #ffaa55 }
.lantern::after { content:""; height:16px; position:absolute; width:3px; top:-17px; left:8px; background:#452e3a; box-shadow:0 39px #f4b14a }
.cups { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; margin:12px 0 0; font-size:12px; color:#77462d }
.cups div { padding:8px 0; background:#fffbec; border:1px solid #d4a263; border-radius:5px; min-height:78px }
.cups b { display:block; font-size:14px; color:#276052; margin:4px 0 }
.cups small { font-size:11px }
.windows,.garden { display:grid; grid-template-columns:repeat(var(--cols,4),minmax(0,1fr)); gap:8px }
.windows { background:#293454; padding:12px; border-top:9px double #ab5946; gap:clamp(5px,2vw,12px) }
.windows button { padding:0; height:clamp(42px,calc(38svh / var(--cols)),78px); background:#8e493b; border:2px solid #241a38; box-shadow:0 3px #b06346; display:grid; place-items:center }
.lamp { width:86%; height:86%; background:#ffc557; border:2px solid #552b33; display:grid; place-items:center; box-shadow:inset 0 0 0 2px #fff29b99,0 0 10px #fad89b44; position:relative }
.lamp::before,.lamp::after { content:""; position:absolute; inset:0; margin:auto; width:100%; height:2px; background:#683445 }
.lamp::after { height:100%; width:2px }
.lamp i { position:relative; width:14px; height:14px; background:#fff3a2; z-index:1; border:2px solid #753941; transform:rotate(45deg) }
.lamp.l1 { background:#6fc3ed }
.lamp.l1 i { background:#e3f8ff; border-radius:50% }
.lamp.l2 { background:#f483a5 }
.lamp.l2 i { border-radius:50% 0; background:#ffc5df }
.lamp.l3 { background:#65d2ac }
.lamp.l3 i { transform:none; background:#e3fcbb; clip-path:polygon(30% 0,70% 0,70% 30%,100% 30%,100% 70%,70% 70%,70% 100%,30% 100%,30% 70%,0 70%,0 30%,30% 30%) }
.blackout .lamp { background:#211e3c; box-shadow:none }
.blackout i { visibility:hidden }
.windows button.target { outline:3px solid #a1ff7a }
.windows button.wrong,.garden button.wrong { outline:3px solid #fa6150 }
.garden button { display:grid; place-items:center; height:clamp(42px,7svh,65px); background:#ffefc2; padding:0; font-size:24px }
.garden button.bloom { background:#ffc5d6 }
.garden button.picked { background:#b9e5b3 }
.garden img { height:34px; width:34px }
.fire { height:168px; background:#24304b; color:white }
.fire i { display:block; width:30px; height:30px; border-radius:50%; background:#677591; margin:0 auto 17px }
.fire.ready i { background:#fff698; box-shadow:0 0 26px 13px #ffee88 }
.bells { display:flex; gap:10px; margin:28px 0; padding-top:18px; border-top:3px solid #70492c }
.bells button { flex:1; height:58px; position:relative; border-radius:50% 50% 8px 8px; box-shadow:inset 0 -6px #45273922,0 3px #542c30 }
.bells button::before { content:''; position:absolute; width:2px; height:20px; top:-20px; left:50%; background:#70492c }
.bells .lit { transform:rotate(-10deg) scale(1.12); box-shadow:0 0 20px #ffb000; filter:brightness(1.25) }
@media(prefers-reduced-motion:reduce){ .river img.sail { animation:none } .river img.gone { transition:none } }
</style>
