<template>
  <div class="town" :class="{fallback}">
    <canvas ref="canvas" aria-label="楠栖镇地图，拖动或方向键移动视角，点击地面行走"/>
    <button class="population" @click="open('residents')" aria-label="居民名册">
      <span>居民 {{ total ?? '—' }}</span><small v-if="online!==null">在线 {{ online }}</small>
    </button>
    <svg class="trails" aria-hidden="true">
      <polyline v-for="(user,i) in neighbors" :key="user.id" :ref="el=>trails[i]=el"
        :stroke="user.avatar==='boy'?'#83edff':'#fff5a6'" />
    </svg>
    <div v-for="(user,i) in neighbors" :key="user.id" :ref="el=>people[i]=el"
      class="neighbor" :class="user.avatar">
      <span>{{ user.name }}</span>
      <i :style="{backgroundImage:'url('+(user.avatar==='host'?'/nanqi-traveler.png':'/resident-'+user.avatar+'.svg')+')'}"></i>
    </div>
    <header class="sky">
      <h1>{{ townName }}</h1>

    </header>
    <button v-for="(place,i) in spots" :key="place.id" :ref="el=>pins[i]=el"
      class="pin" :class="{activity:place.game}" :hidden="!fallback"
      :style="fallback?{left:((i%2)*44+28)+'%',top:42+Math.floor(i/2)*11+'%'}:{}"
      :aria-label="place.name" @click="activate(place)">
      <span v-if="place.game" class="stop"><img :src="place.iconPath" alt=""/><span>{{ place.name }}</span></span>
      <span v-else class="sign"><img :src="place.iconPath" alt=""/>{{ place.name }}</span>
    </button>
    <i v-for="n in 17" :key="n" class="petal" :style="{left:(n*37%99)+'%',top:34+(n*23%59)+'%',animationDelay:-n*.93+'s'}"></i>
    <nav class="dock" aria-label="小镇操作">
      <button class="control" @click="open('guide')"><img src="/town-map.svg" alt=""/>小镇指南</button>
      <button class="control" @click="open('play')"><img src="/arcade.svg" alt=""/>游艺阁</button>
      <button v-if="!fallback" class="control" @click="world?.home()" aria-label="视角复位" title="视角复位">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg>
      </button>
    </nav>
    <dialog class="parchment" ref="card" aria-labelledby="cardTitle" @click.self="card.close()" @close="page=''">
      <article>
        <button class="close" aria-label="关闭" @click="card.close()">×</button>
        <template v-if="selected">
          <div class="view" :style="{backgroundPosition: ((selected.u-12)/76*100)+'% 50%'}"></div>
          <img :src="selected.iconPath" class="badge" alt=""/>
          <h2 id="cardTitle">{{ selected.name }}</h2>
          <p>{{ selected.desc }}</p>
          <RouterLink class="control enter" :to="selected.path">进入{{ selected.name }}</RouterLink>
        </template>
        <template v-else-if="page==='guide'">
          <img class="guide-icon" src="/town-map.svg" alt=""/><h2 id="cardTitle">小镇指南</h2>
          <RouterLink class="row" v-for="tool in tools" :key="tool.id" :to="tool.path">
            <img :src="tool.iconPath" alt=""/><span>{{ tool.name }}</span>
          </RouterLink>
          <button v-if="admin" class="row" @click="card.close(); $emit('journey')">我的冒险手记</button>
        </template>
        <template v-else-if="page==='residents'">
          <h2 id="cardTitle">居民名册</h2>
          <p class="stats">全镇 {{ total ?? '—' }} 位居民　·　{{ online ?? '…' }} 人在线</p>
          <p v-if="!me">登录后就能看到其他居民的昵称、位置和最近的足迹。</p>
          <div v-if="me" class="names">
            <span>{{ me.townName }}（我）</span>
            <span v-for="user in neighbors" :key="user.id">{{ user.name }}</span>
          </div>
          <RouterLink v-else class="control enter" to="/login">登录或登记</RouterLink>
        </template>
        <TownGames v-else-if="page==='play'" :initial="selectedGame"/>
      </article>
    </dialog>
  </div>
</template>

<script setup>
import { ref,inject,onMounted,onUnmounted,computed } from 'vue'
import {useResidents} from './residents'
import TownGames from './TownGames.vue'
import { townName } from '../tools'
const props=defineProps({tools:Array,admin:Boolean})
defineEmits(['journey'])
const night=inject('night')
const canvas=ref(null),card=ref(null),fallback=ref(false),pins=[]
const page=ref(''),selected=ref(null)
const selectedGame=ref('')
const activities=[
  {id:'bells',name:'檐下听铃',u:8,v:64,door:[10,68]},
  {id:'flowers',name:'花田拾忆',u:29,v:76,door:[29,77]},
  {id:'fire',name:'流萤一瞬',u:61,v:85,door:[61,85]},
  {id:'numbers',name:'乱序书简',u:90,v:75,door:[90,76]},
].map(item=>({...item,game:true,iconPath:'/'+item.id+'.svg'}))
const spots=computed(()=>[...props.tools,...activities])
let world
const {total,online,neighbors,me,visibility}=useResidents(()=>world)
const trails=[],people=[]
const peers=()=>neighbors.value.map((user,i)=>({user,line:trails[i],el:people[i]}))
function activate(place){
  if(place==='pet')return open('play')
  const arrive=()=>{
    if(card.value.open)return
    if(place.game)open('play',null,place.id)
    else open('place',place)
  }
  if(world)world.walk(...place.door,arrive)
  else arrive()
}
function open(id,place=null,game=''){
  selectedGame.value=game
  page.value=id
  selected.value=place
  if(!card.value.open)card.value.showModal()
}
const title=document.title
onMounted(async()=>{
  document.title=townName
  try{
    const {start}=await import('./explore')
    if(canvas.value)world=start(canvas.value,props.tools,()=>spots.value.map((p,i)=>[pins[i],p]),activate,night,peers,me.value?.is_admin?'host':me.value?.avatar==='boy'?'boy':'girl')
    if(world)visibility()
  }catch(error){
    console.warn('3D 地图不可用',error)
    fallback.value=true
  }
})
onUnmounted(()=>{document.title=title;world?.dispose()})
</script>
<style scoped>
.sky { position:absolute; z-index:1; top:6%; text-align:center; width:100%; pointer-events:none }
h1 { margin:0; font:1000 clamp(48px,min(6vw,10svh),108px)/1.25 "Microsoft YaHei",sans-serif; letter-spacing:.08em; color:#fff4c5;
  -webkit-text-stroke:.085em #402a3c; paint-order:stroke fill; text-shadow:0 .07em #efab40,0 .11em #402a3c,0 .14em #402a3c }
h1::before,h1::after { content:"✦"; display:inline-block; color:#ffd246; font-size:.52em; vertical-align:middle; margin:0 .5em; transform:rotate(10deg) }
h1::before { transform:rotate(-10deg) }
.sky p { font-size:clamp(14px,1.18vw,21px); margin:1em 0; font-weight:700; letter-spacing:.12em; color:#1e445d; text-shadow:0 1px 2px #fff9 }
.dark .sky p { color:#fff3cb; text-shadow:0 2px 3px #222 }
.sign,.control { display:flex; align-items:center; justify-content:center; white-space:nowrap; gap:9px; background:#fff9e6; border:2px solid #35273b; font-weight:800; box-shadow:inset 0 -4px #edd5ad,0 3px #35273b,0 6px 12px #15203736; border-radius:15px }
.sign::after { content:''; position:absolute; top:calc(100% - 4px); width:13px; height:13px; transform:rotate(45deg); background:#edd5ad; border:solid #35273b; border-width:0 2px 2px 0; box-shadow:2px 2px #35273b }
.sign img { width:1.55em }
.dock { position:absolute; bottom:4%; width:100%; display:flex; gap:12px; justify-content:center; pointer-events:none }
.control { pointer-events:auto; min-height:46px; padding:0 17px 3px; font-size:15px; text-decoration:none; color:inherit; transition:translate .2s }
.control:last-child { padding:0 12px 3px }
.control svg { width:20px; stroke:currentColor; fill:none; stroke-width:2; stroke-linecap:round; stroke-linejoin:round }
dialog { width:min(92vw,422px); padding:0; color:inherit; border:3px solid; border-radius:22px; background:#fff9e6; box-shadow:0 6px #33263b }
dialog::backdrop { background:#15143466; backdrop-filter:blur(3px) }
article { padding:26px 20px 22px }
.close { position:absolute; top:12px; right:12px; width:34px; height:34px; background:#fff9e6; border:2px solid; border-radius:50%; font-size:23px }
h2 { margin:0 0 15px }
article p { line-height:1.7; color:#655448; font-size:15px }
.enter.control { background:#ffd45c }
.row { display:flex; gap:15px; width:100%; align-items:center; padding:13px 0; text-decoration:none; color:inherit; font-weight:bold; border-top:1px dashed #cdb99e }
.row:hover { color:#ad4c19 }
.row img { width:38px }
.row span { flex:1 }
small { display:block; margin-top:4px; font-weight:400 }
.town { position:relative; height:100svh; color:#36283d; overflow:hidden; background:url(/goldvale.png) center/cover }
.dark .town { background-image:url(/moonlight.png) }
.fallback { background-size:cover }
.fallback .pin { display:block }
canvas { display:block; width:100%; height:100%; touch-action:none; cursor:grab }
canvas:active { cursor:grabbing }
button { cursor:pointer; background:none; border:0; padding:0; color:inherit; font:inherit }
.sky { top:3%; z-index:0; transition:opacity .24s }
.exploring + .sky { opacity:0 }
h1 { font-size:clamp(42px,min(5vw,8svh),85px) }
.sky p { margin:9px auto; font-size:14px; width:fit-content; background:#fff9e6dc; padding:5px 12px; border-radius:20px; color:#432f36; text-shadow:none }
.dark .sky p { background:#22274ac9 }
.pin { position:absolute; transform:translate(-50%,-100%) }
.sign { position:relative; font-size:clamp(13px,1.13vw,20px); padding:8px 12px 11px; transition:translate .18s }
.sign:hover,.control:hover { background:#ffe385; translate:0 -3px }
.dock .control { font-size:15px; font-weight:bold }
.dock img { width:23px }
.view { margin:-26px -20px 0; height:145px; background:url(/goldvale.png) no-repeat; background-size:417% auto; border-bottom:3px solid #764638 }
.dark .view { background-image:url(/moonlight.png) }
.badge,.guide-icon { width:58px; display:block; margin:0 auto 12px }
.badge { position:relative; margin-top:-32px; padding:8px; background:#fff5d5; border:3px solid #512e36; box-shadow:0 4px #af7352 }
article p { margin:18px 4px 22px; line-height:1.9 }
.row { padding:11px 16px; margin:12px 0; background:#fffaf0; border:2px solid #bb895e; box-shadow:0 3px #d3a66e; text-align:left }
.row:hover { background:#ffe7aa }
.enter.control { border-radius:4px; border:3px solid #542d39; box-shadow:inset 0 3px #ffefaa,inset 0 -4px #f1a741,0 4px #623d39 }
.close { z-index:2; border-radius:4px; font-weight:bold; box-shadow:0 2px #472b3a; color:#492735 }

@media(max-width:850px){
 .town { background-size:cover }
 .sky { top:9% }
 .sky p { font-size:12px }
 .dock { gap:6px }
 .dock .control { font-size:13px; padding:0 9px 3px; gap:5px }
 .sign { padding:7px 8px 10px; font-size:13px; gap:4px }
}
@media(max-height:560px){ .sky { top:0 } .sky p { display:none } h1 { font-size:32px } }
@media(prefers-reduced-motion:reduce){ .town * { animation:none!important } }

.pin[hidden] { display:none }
.petal { position:absolute; width:8px; height:5px; pointer-events:none; background:#ffbdce; border-radius:100% 0; animation:float 8s infinite linear }
.dark .petal { background:#fff896; width:4px; height:4px; border-radius:50%; box-shadow:0 0 9px 3px #ffd53d }
@keyframes float { from { opacity:0; transform:translate(-5vw,-8vh) rotate(0) } 30%,65% { opacity:.9 } to { opacity:0; transform:translate(6vw,7vh) rotate(450deg) } }
.enter { width:100% }

.population { width:max-content; white-space:nowrap; position:absolute; top:clamp(14px,2vw,32px); left:calc(3% + 44px); z-index:2; display:flex; align-items:center; gap:12px; height:40px; padding:0 13px; font-weight:800; font-size:14px; border:2px solid #342943; background:#fff9e6; box-shadow:0 3px #342943; border-radius:13px }
.population span,.population small { margin:0; display:flex; align-items:center; font:700 14px/1 'Microsoft YaHei','PingFang SC',sans-serif; font-variant-numeric:tabular-nums; letter-spacing:.4px; white-space:pre }
.population small { color:#216548 }
.population small::before { content:""; width:7px; height:7px; background:#45b27a; display:inline-block; margin-right:5px; border-radius:50% }
.trails { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; fill:none; stroke-width:4; stroke-dasharray:1 9; stroke-linecap:round; filter:drop-shadow(0 1px 2px #342943) }
.neighbor { position:absolute; transform:translate(-50%,-100%); display:flex; align-items:center; flex-direction:column; pointer-events:none; transition:left .65s linear,top .65s linear; z-index:1 }
.neighbor span,.names span { background:#fff9e6; font-size:13px; padding:3px 7px; border:2px solid #452b38; border-radius:9px; font-weight:bold; white-space:nowrap }
.neighbor i { height:var(--size); aspect-ratio:2/3; background-size:400% 100%; image-rendering:pixelated; filter:drop-shadow(0 3px 2px #3a253861) }
.neighbor.host i { aspect-ratio:1/2; image-rendering:auto }
.stats { text-align:center }
.names { display:flex; flex-wrap:wrap; gap:5px; margin-top:15px }

@media(max-width:650px){
 .population { left:calc(3% + 29px); height:34px; padding:0 7px; font-size:12px; gap:7px }
 .population span,.population small { font-size:12px }
}
@media(max-width:465px){ .population { flex-direction:column; gap:3px; padding:4px 9px; height:42px; align-items:flex-start } .population small::before { width:6px; height:6px; margin-right:3px } }
.activity { width:44px; height:44px; display:grid; place-items:center }
.activity[hidden] { display:none }
.stop { width:38px; height:38px; display:grid; place-items:center; border:2px solid #513143; box-shadow:inset 0 -3px #f0c675,0 2px #513143,0 4px 8px #27122255; border-radius:50%; background:#fff6da; transition:translate .2s }
.stop img { width:23px; height:23px; image-rendering:pixelated }
.stop span { position:absolute; bottom:calc(100% + 4px); left:50%; transform:translateX(-50%); background:#402e40; color:white; white-space:nowrap; font-size:13px; padding:6px 10px; border-radius:6px; visibility:hidden }
.activity:is(:hover,:focus-visible) .stop { translate:0 -4px; background:#ffe495 }
.activity:is(:hover,:focus-visible) .stop span { visibility:visible }
@media(max-width:650px){.stop { width:33px; height:33px } .stop img { width:20px; height:20px }}

@media(prefers-reduced-motion:reduce){.neighbor {transition:none}}
</style>
