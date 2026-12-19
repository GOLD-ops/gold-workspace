<template>
  <section class="games">
    <img class="crest" :src="'/'+(game?.id || 'arcade')+'.svg'" alt=""/>
    <h2 id="cardTitle">{{ game?.title || '游艺阁' }}</h2>
    <template v-if="!game">
      <p>个人最佳 · 保存在这台设备的浏览器中</p>
      <button class="game" v-for="g in games" :key="g.id" @click="select(g)">
        <img :src="'/'+g.id+'.svg'" alt=""/>
        <span>{{ g.title }}<small>{{ g.skill }}</small></span>
        <strong>{{ best(g) }}</strong>
      </button>
    </template>
    <template v-else>
      <div class="score">个人最佳　{{ best(game) }}</div>
      <p aria-live="polite">{{ message }}</p>
      <div v-if="game.id==='bells'" class="bells">
        <button v-for="(note,i) in notes" :key="note" :style="{background:colors[i]}" :class="{lit:lit===i}" :disabled="phase!=='input'" @click="play(i)">{{ note }}</button>
      </div>
      <button v-else-if="game.id==='fire'" class="fire" :class="{ready:phase==='input'}" :disabled="!active" @click="react">
        <i></i>
        {{ phase==='input'?'亮了，快点！':active?'等萤火虫亮起来':'萤火虫在休息' }}
      </button>
      <div v-else class="grid">
        <button v-for="(value,i) in board" :key="i" :disabled="phase!=='input'||picked.includes(i)" :class="{picked:picked.includes(i),lit:game.id==='flowers' && phase==='show' && sequence.includes(i)}" :aria-label="'第'+(i+1)+'格'" @click="play(i)">
          {{ game.id==='numbers'?value:picked.includes(i)||phase==='show'&&sequence.includes(i)?'✿':'·' }}
        </button>
      </div>
      <button v-if="!active" class="start" @click="begin">{{ phase==='done'?'再来一次':'开始挑战' }}</button>
      <div v-else class="progress">{{ progress }}</div>
      <button class="back" aria-label="返回游戏列表" title="返回游戏列表" @click="select(null)">
        <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor"><path d="M8 2h3v3H8v3h10v4H8v3h3v3H8v-2H6v-2H4v-2H2V8h2V6h2V4h2z"/></svg>
      </button>
    </template>
  </section>
</template>

<script setup>
import {computed,ref,onUnmounted} from 'vue'
import { getStoredUser } from '../api'

const props=defineProps({initial:String})
const games=[
  {id:'bells',title:'檐下听铃',skill:'旋律记忆',tip:'看亮起的铃，记住顺序再复奏。每轮多一声。'},
  {id:'flowers',title:'花田拾忆',skill:'空间记忆',tip:'记住短暂出现的花朵。找出全部位置，顺序不限。'},
  {id:'fire',title:'流萤一瞬',skill:'反应速度',timed:true,tip:'萤火虫亮起时点一下，抢先点击算失败。取三次平均用时。'},
  {id:'numbers',title:'乱序书简',skill:'专注力',timed:true,tip:'依次点完 1 到 16，点错一次加 1 秒。越快越好。'},
]
const user=getStoredUser()
const prefix='nanqi:best:'+(user?.id??user?.username??'guest')+':'
const records=ref(Object.fromEntries(games.map(g=>[g.id,Number(localStorage.getItem(prefix+g.id))])))
const game=ref(null),phase=ref('idle'),message=ref(''),round=ref(0)
const board=ref([]),sequence=ref([]),picked=ref([]),lit=ref(-1)
const colors=['#ff9481','#ffc852','#86cfad','#85bff2','#cca2ea']
const notes=['宫','商','角','徵','羽']
const active=computed(()=>phase.value==='show'||phase.value==='input')
const progress=computed(()=>{
  if(game.value.id==='numbers')return '下一张书简 · '+(picked.value.length+1)
  if(game.value.id==='fire')return '第 '+(round.value+1)+' / 3 次'
  return '第 '+(round.value+1)+' 轮　'+picked.value.length+' / '+sequence.value.length
})
function format(g,value){
  if(!g.timed)return value+' 轮'
  return g.id==='fire'?value+' ms':(value/1000).toFixed(2)+' 秒'
}
function best(g){return records.value[g.id]?format(g,records.value[g.id]):'未挑战'}
function save(value){
  const g=game.value,old=records.value[g.id]
  if(!value||old&&(g.timed?old<=value:old>=value))return false
  records.value[g.id]=value
  localStorage.setItem(prefix+g.id,String(value))
  return true
}
let timer,dim,audio,start,penalty,total
function clear(){
  clearTimeout(timer)
  clearTimeout(dim)
  lit.value=-1
}
onUnmounted(()=>{clear();audio?.close()})
function select(g){
  clear()
  game.value=g
  phase.value='idle'
  board.value=Array(16).fill('·')
  message.value=g?.tip||''
  picked.value=[]
}
if(props.initial)select(games.find(g=>g.id===props.initial))
function shuffle(){
  const cells=Array.from({length:16},(_,i)=>i)
  for(let i=15;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[cells[i],cells[j]]=[cells[j],cells[i]]
  }
  return cells
}
function ring(i){
  clearTimeout(dim)
  lit.value=i
  dim=setTimeout(()=>lit.value=-1,345)
  if(!audio)return
  const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  tone.frequency.value=[523,587,659,784,880][i]
  gain.gain.setValueAtTime(.11,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+1.3)
  tone.connect(gain).connect(audio.destination)
  tone.start(t)
  tone.stop(t+1.4)
}
function begin(){
  clear()
  picked.value=[]
  round.value=total=penalty=0
  if(game.value.id==='numbers'){
    phase.value='input'
    board.value=shuffle().map(i=>i+1)
    message.value='从 1 开始，按顺序点到 16。'
    start=performance.now()
  }else if(game.value.id==='fire')waitForLight()
  else{
    if(game.value.id==='bells'&&window.AudioContext&&localStorage.getItem('town-muted')!=='1') audio??=new AudioContext()
    sequence.value=[0,1].map(()=>Math.floor(Math.random()*5))
    show()
  }
}
function waitForLight(){
  phase.value='show'
  message.value='准备好了吗？请等它发光。'
  timer=setTimeout(()=>{
    phase.value='input'
    start=performance.now()
  },1300+Math.random()*2600)
}
function react(){
  if(phase.value==='show'){
    clear()
    phase.value='done'
    message.value='抢早了！等亮起后再点。'
    return
  }
  total+=performance.now()-start
  if(++round.value<3)waitForLight()
  else finishTime(Math.round(total/3))
}
function finishTime(ms){
  phase.value='done'
  message.value=(save(ms)?'刷新纪录！':'本次成绩 ')+format(game.value,ms)+(penalty?'（含罚时 '+penalty+' 秒）':'')
}
function show(){
  picked.value=[]
  phase.value='show'
  if(game.value.id==='flowers'){
    sequence.value=shuffle().slice(0,Math.min(12,3+round.value))
    message.value='留心花开的位置。'
    timer=setTimeout(()=>{
      phase.value='input'
      message.value='刚才哪些格子开过花？'
    },Math.max(700,2000-70*round.value))
  }else{
    sequence.value.push(Math.floor(Math.random()*5))
    message.value='听一听，记住亮铃的顺序。'
    let i=0
    function next(){
      if(i===sequence.value.length){
        phase.value='input'
        message.value='轮到你了，按顺序敲响它们。'
      }else{
        ring(sequence.value[i++])
        timer=setTimeout(next,595)
      }
    }
    timer=setTimeout(next,470)
  }
}
function play(i){
  const id=game.value.id
  if(id==='numbers'){
    if(board.value[i]!==picked.value.length+1){
      message.value='顺序不对，已累计罚时 '+(++penalty)+' 秒。'
      return
    }
    picked.value.push(i)
    if(picked.value.length===16)finishTime(Math.round(performance.now()-start)+1000*penalty)
    return
  }
  if(id==='bells')ring(i)
  if(id==='bells'?sequence.value[picked.value.length]!==i:!sequence.value.includes(i)){
    phase.value='done'
    message.value='本次通过 '+round.value+' 轮。'+(id==='bells'?'下一声是「'+notes[sequence.value[picked.value.length]]+'」。':'这格没有开花。')
    return
  }
  picked.value.push(i)
  if(picked.value.length===sequence.value.length){
    save(++round.value)
    message.value='答对了！下一轮难度增加。'
    phase.value='show'
    timer=setTimeout(show,950)
  }
}
</script>

<style scoped>
.games { color:#422b35 }
h2 { margin:0 0 12px; font-size:23px }
p { color:#76594c; font-size:14px; line-height:1.65; min-height:2em }
button { font:inherit; color:inherit; background:none; padding:0; border:0; cursor:pointer }
.game { width:100%; display:flex; align-items:center; gap:14px; padding:16px 0; border-top:1px dashed #cdb99e; text-align:left; font-weight:700 }
.game:hover { color:#b24a29 }
.game img { width:41px; height:41px; image-rendering:pixelated }
.crest { display:block; width:54px; height:54px; margin:0 auto 12px }
.game { background:#fffdf1; border:2px solid #ba895e; box-shadow:0 3px #d5ac76; padding:12px; margin:12px 0; gap:12px }
.game:hover { background:#fff0c4; transform:translateY(-2px) }
.games p,.score { text-align:center }
.game strong { background:#f7e6c4; padding:5px 7px; font-size:12px }
.games .start,.games .grid button { border-radius:4px }
@media(max-width:380px){ .game { font-size:14px; padding:9px; gap:7px } .game img { width:30px; height:30px } }

small { display:block; color:#806151; font-weight:400; font-size:12px; margin-top:4px }
strong,.score { margin-left:auto; font-size:13px; color:#985023 }
.grid { display:grid; grid-template-columns:repeat(4,1fr); gap:6px }
.grid button,.start,.fire { border:2px solid; border-radius:12px; box-shadow:0 3px #452b38; background:#ffeec6; font-weight:bold }
.grid button { height:clamp(40px,7svh,62px); font-size:22px }
.grid .picked { background:#b5e2b9; color:#285137 }
.grid .lit { background:#ffb8c9 }
.start,.fire,.progress { margin:20px 0 0; width:100%; min-height:44px; background:#ffd569 }
.fire { height:155px; background:#24304b; color:white }
.fire i { display:block; width:30px; height:30px; border-radius:50%; background:#677591; margin:0 auto 17px }
.fire.ready i { background:#fff698; box-shadow:0 0 26px 13px #ffee88 }
.progress { text-align:center; background:none; font-weight:bold }
.back { position:absolute; top:12px; left:12px; width:34px; height:34px; background:#fff9e6; border:2px solid; border-radius:4px; box-shadow:0 2px #472b3a; color:#492735; display:grid; place-items:center }
.back:hover { background:#ffdc83 }
.bells { display:flex; gap:10px; margin:28px 0; padding-top:18px; border-top:3px solid #70492c }
.bells button { flex:1; height:58px; position:relative; border-radius:50% 50% 8px 8px; border:2px solid; box-shadow:inset 0 -6px #45273922,0 3px #542c30; opacity:1 }
.bells button::before { content:''; position:absolute; width:2px; height:20px; top:-20px; left:50%; background:#70492c }
.bells .lit { transform:rotate(-10deg) scale(1.12); box-shadow:0 0 20px #ffb000; filter:brightness(1.25) }
button:disabled { cursor:default }
</style>
