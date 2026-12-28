<template>
  <div class="town" :class="{fallback}" :data-area="area" :data-mode="classic?'classic':'world'" :style="backdrop">
    <canvas ref="canvas" :aria-label="districts[area]+'地图，点击地面或用方向键行走，拖动看风景'"/>
    <div v-if="!ready" class="loading" role="status"><img src="/bells.svg" alt="">沿溪进镇…</div>
    <button class="population" @click="open('residents')" aria-label="居民名册">
      <span>居民 {{ total ?? '—' }}</span><small v-if="online!==null">在线 {{ online }}</small>
    </button>
    <div v-for="(user,i) in neighbors" :key="user.id" :ref="el=>people[i]=el"
      class="neighbor" :class="user.avatar">
      <span>{{ user.name }}</span>
      <i :style="{backgroundImage:'url('+(user.avatar==='host'?'/nanqi-traveler.webp':'/resident-'+user.avatar+'.svg')+')'}"></i>
    </div>
    <header v-if="area==='town'" class="sky">
      <h1>{{ townName }}</h1>
    </header>
    <Transition name="show-note">
      <div v-if="notice" class="notice" role="status" :key="notice">{{notice}}</div>
    </Transition>
    <button v-for="(place,i) in spots" :key="place.id" :ref="el=>pins[i]=el"
      class="pin" :class="{activity:place.game,waypoint:place.to}" :hidden="!fallback"
      :style="fallback?{left:((i%2)*44+28)+'%',top:39+Math.floor(i/2)*10+'%'}:{}"
      :aria-label="place.name" @click="activate(place)">
      <span v-if="place.to" class="glint"><i></i><span>{{place.name}}</span></span>
      <span v-else-if="place.game" class="stop"><img :src="place.iconPath" alt=""/><span>{{ place.name }}</span></span>
      <span v-else class="sign"><img :src="place.iconPath" alt=""/>{{ place.name }}</span>
    </button>
    <i v-for="n in 17" :key="n" class="petal" :style="{left:(n*37%99)+'%',top:34+(n*23%59)+'%',animationDelay:-n*.93+'s'}"></i>
    <nav class="dock" aria-label="小镇操作">
      <button class="control" @click="open('guide')"><img src="/town-map.svg" alt=""/>小镇指南</button>
      <button v-if="area==='town'" class="control" @click="open('play')"><img src="/arcade.svg" alt=""/>游艺阁</button>
      <button v-if="area==='street'" class="control" @click="go('riverside')"><img src="/boat.svg" alt="">回溪畔</button>
      <button v-else-if="area==='market'&&!classic" class="control" @click="go('town')"><img src="/cottage.svg" alt="">回主镇</button>
      <button v-else-if="area==='market'" class="control" @click="go('plaza')"><img src="/flowers.svg" alt="">看广场</button>
      <button v-else class="control" @click="go('market')"><img src="/lanes/stall.svg" alt="">逛集市</button>
      <button v-if="isSquare(area)||(!classic&&area==='town')" class="control street-link" @click="go('street')"><img src="/bells.svg" alt="">风铃街</button>
      <button v-if="!fallback" class="control" @click="world?.home()" aria-label="视角复位" title="视角复位">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg>
      </button>
    </nav>
    <dialog class="parchment" :class="{arcade:page==='play',guide:page==='guide'}" ref="card" aria-labelledby="cardTitle" @click.self="card.close()" @close="page=''">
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
          <h2 id="cardTitle">小镇指南</h2>
          <div class="atlas">
            <img src="/lanes/map.webp" alt="楠栖镇木桥右岸向南通往溪畔集市，向东通往风铃街">
            <button v-for="id in ['town','street','market']" :key="id" :class="'to-'+id" :aria-label="'前往'+districts[id]" @click="jump(id)"></button>
          </div>
          <div class="destinations">
            <button v-for="(label,id) in places" :key="id" :aria-current="area===id?'location':null" @click="jump(id)">{{ label }}</button>
          </div>
          <div class="tools">
            <RouterLink class="row" v-for="tool in tools" :key="tool.id" :to="tool.path">
              <img :src="tool.iconPath" alt=""/><span>{{ tool.name }}</span>
            </RouterLink>
          </div>
          <button v-if="admin" class="row" @click="card.close(); $emit('journey')">我的冒险手记</button>
          <div class="mode-choice">
            <span>{{classic?'经典地图':'拖动旋转 · 滚轮或双指缩放'}}</span>
            <a :href="classic?'/?view=3d':'/?view=classic'">{{classic?'进入 3D 小镇':'切换经典地图'}}</a>
          </div>
        </template>
        <template v-else-if="page==='residents'">
          <h2 id="cardTitle">居民名册</h2>
          <p class="stats">全镇 {{ total ?? '—' }} 位居民　·　{{ online ?? '…' }} 人在线</p>
          <p v-if="!me">登录后，就能在镇上看到其他在线居民。</p>
          <div v-if="me" class="names">
            <span>{{ me.townName }}（我）</span>
            <span v-for="user in [...neighbors,...away]" :key="user.id">{{ user.name }}</span>
          </div>
          <RouterLink v-else class="control enter" to="/login">登录或登记</RouterLink>
        </template>
        <TownGames v-else-if="page==='play'" :initial="selectedGame"/>
      </article>
    </dialog>
  </div>
</template>

<script setup>
import { ref,inject,onMounted,onUnmounted,computed,watch } from 'vue'
import {useResidents} from './residents'
import TownGames from './TownGames.vue'
import { games } from './arcade'
import { townName } from '../tools'
import { laneArt,landscape } from './landscape'
import { districts,exits,isSquare } from './destinations'
import { areas } from './world/layout'
const props=defineProps({tools:Array,admin:Boolean})
defineEmits(['journey'])
const night=inject('night')
const canvas=ref(null),card=ref(null),fallback=ref(false),pins=[]
const page=ref(''),selected=ref(null)
const selectedGame=ref('')
const area=ref('town'),notice=ref('')
const classic=ref(new URLSearchParams(location.search).get('view')==='classic'),ready=ref(false)
const places=computed(()=>classic.value?districts:areas)
const backdrop=computed(()=>({
  '--town-art':'url("'+laneArt(classic.value?area.value:'town',night.value)+'"),var(--preview)',
  '--preview':'url("'+landscape(night.value).preview+'")'
}))
const activities=games.map(({id,title,u,v})=>({
  id,name:title,u:id==='windows'?89:u,v:id==='windows'?56:v,
  door:[Math.max(10,u),Math.max(68,v+1)],game:true,iconPath:'/'+id+'.svg'
}))
const spots=computed(()=>[
  ...(area.value==='town'||!classic.value?[...props.tools,...activities]:[]),
  ...(classic.value?exits[area.value].map(({to,label,at})=>({id:'road-'+to,to,name:label,u:at[0],v:at[1]})):[])
])
let world,noteTimer,disposed=false
const onlineRoom=computed(()=>classic.value?area.value:'world')
const {total,online,neighbors,away,me,visibility}=useResidents(()=>world,onlineRoom)
function note(text){
  notice.value=text
  clearTimeout(noteTimer)
  noteTimer=setTimeout(()=>notice.value='',1700)
}
function go(id){
  if(world)world.go(id)
  else if(fallback.value)area.value=id==='riverside'?'plaza':id
}
function jump(id){
  card.value.close()
  if(world)world.jump(id)
  else if(fallback.value)area.value=id
}
watch(area,()=>world?.refresh(),{flush:'post'})
const people=[]
const peers=()=>neighbors.value.map((user,i)=>({user,el:people[i]}))
function activate(place){
  if(place.to)return go(place.to==='plaza'?'riverside':place.to)
  if(place==='pet')return open('play')
  const arrive=()=>{
    if(card.value.open)return
    if(place.game)open('play',null,place.id)
    else open('place',place)
  }
  if(world?.visit)world.visit(place,arrive)
  else if(world)world.walk(...place.door,arrive)
  else arrive()
}
function open(id,place=null,game=''){
  selectedGame.value=game
  page.value=id
  selected.value=place
  if(!card.value.open)card.value.showModal()
}
onMounted(async()=>{
  const init=async loader=>{
    const {start}=await loader
    if(disposed||!canvas.value)return
    const avatar=me.value?.is_admin?'host':me.value?.avatar==='boy'?'boy':'girl'
    world=start(canvas.value,props.tools,()=>spots.value.map((p,i)=>[pins[i],p]),activate,night,peers,avatar,{area,note})
  }
  try{
    if(!classic.value){
      try{await init(import('./world/start'))}
      catch(error){
        console.warn('已使用经典地图',error)
        classic.value=true
        note('当前设备已使用经典地图')
      }
    }
    if(classic.value)await init(import('./explore'))
    if(world)visibility()
  }catch(error){
    console.warn('3D 地图不可用',error)
    fallback.value=true
  }finally{ready.value=true}
})
onUnmounted(()=>{disposed=true;clearTimeout(noteTimer);world?.dispose()})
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
dialog.arcade { width:min(94vw,474px); max-height:92dvh; overflow-y:auto; overscroll-behavior:contain }
dialog.arcade article { padding:18px clamp(14px,4vw,24px) 24px }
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
.town { position:relative; height:100svh; color:#36283d; overflow:hidden; background-color:#a0dcf5; background-image:var(--town-art); background-position:center; background-size:cover }
.dark .town { background-color:#253254 }
.town[data-mode="world"] { background-image:var(--preview) }
.fallback { background-size:cover }
.fallback .pin { display:block }
canvas { display:block; width:100%; height:100%; touch-action:none; cursor:grab }
canvas:active { cursor:grabbing }
button { cursor:pointer; background:none; border:0; padding:0; color:inherit; font:inherit }
.sky { top:3%; z-index:0; transition:opacity .24s }
.exploring ~ .sky { opacity:0 }
.dock { transition:opacity .18s }
.loading { position:absolute; inset:0; display:flex; gap:10px; align-items:center; justify-content:center; background:#26183c52; backdrop-filter:blur(6px); color:#fff6cc; font-weight:900; letter-spacing:2px; text-shadow:0 2px #442635; pointer-events:none }
.loading img { width:34px; animation:twinkle 1.4s ease infinite }
.mode-choice { display:flex; align-items:center; justify-content:space-between; margin:16px 0 0; gap:8px; font-size:13px; color:#845338 }
.mode-choice a { color:#176348; font-weight:800; text-underline-offset:4px }
[data-mode="world"] .destinations { grid-template-columns:repeat(3,1fr) }
[data-mode="world"] .exploring ~ .sky { visibility:hidden }
@media(max-width:540px){
 [data-mode="world"][data-area="town"] .dock button img { display:none }
 [data-mode="world"] .dock .control { padding-inline:7px }
 .mode-choice { font-size:11px }
}
.behind-dock ~ .dock:not(:hover,:focus-within) { opacity:.3 }
h1 { font-size:clamp(42px,min(5vw,8svh),85px) }
.sky p { margin:9px auto; font-size:14px; width:fit-content; background:#fff9e6dc; padding:5px 12px; border-radius:20px; color:#432f36; text-shadow:none }
.dark .sky p { background:#22274ac9 }
.pin { position:absolute; transform:translate(-50%,-100%) }
.sign { position:relative; font-size:clamp(13px,1.13vw,20px); padding:8px 12px 11px; transition:translate .18s }
.sign:hover,.control:hover { background:#ffe385; translate:0 -3px }
.dock .control { font-size:15px; font-weight:bold }
.dock img { width:23px }
.view { margin:-26px -20px 0; height:145px; background-image:var(--town-art); background-repeat:no-repeat; background-size:417% auto; border-bottom:3px solid #764638 }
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
.neighbor { position:absolute; transform:translate(-50%,-100%); display:flex; align-items:center; flex-direction:column; pointer-events:none; z-index:1 }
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

.notice,.glint span { pointer-events:none; color:#fff5d5; background:#352237eb; font-weight:800; border:2px solid #ffdf95; border-radius:9px; box-shadow:0 3px #39293990; white-space:nowrap }
.notice { position:absolute; z-index:3; padding:8px 18px; top:5%; left:50%; transform:translateX(-50%); letter-spacing:1px }
.show-note-enter-active,.show-note-leave-active {transition:opacity .23s, translate .23s}
.show-note-enter-from,.show-note-leave-to {opacity:0;translate:0 -8px}
.waypoint { width:44px; height:44px; transform:translate(-50%,-50%) }
.glint { display:grid; place-items:center; position:relative }
.glint i { width:19px; height:22px; display:block; background:#fffde1; clip-path:polygon(40% 0,60% 0,60% 22%,75% 22%,75% 39%,100% 39%,100% 58%,75% 58%,75% 76%,60% 76%,60% 100%,40% 100%,40% 76%,25% 76%,25% 58%,0 58%,0 39%,25% 39%,25% 22%,40% 22%); animation:twinkle 2s ease-in-out infinite }
.glint::before { content:""; position:absolute; width:20px; height:20px; border-radius:50%; box-shadow:0 0 18px 6px #ffb527; background:#ffbd24bd }
.glint span { position:absolute; bottom:calc(100% + 8px); left:50%; transform:translateX(-50%); visibility:hidden; padding:5px 9px; font-size:13px }
.waypoint:is(:hover,:focus-visible) .glint span,.fallback .glint span { visibility:visible }
@keyframes twinkle { 50% { transform:scale(.65) rotate(12deg); opacity:.7 } }
dialog.guide { width:min(92vw,610px); max-height:90dvh; overscroll-behavior:contain }
.guide article { padding:20px 22px 24px }
.atlas { position:relative; border:2px solid #582f38; border-radius:6px; overflow:hidden }
.atlas img { display:block; width:100%; aspect-ratio:1672/941 }
.atlas button { position:absolute; border-radius:6px; min-height:32px; width:15%; height:11% }
.atlas button:is(:hover,:focus-visible) { box-shadow:0 0 0 3px #ffec9b,inset 0 0 10px #ffd039 }
.to-town { top:1%; left:19% }
.to-street { top:4%; left:71% }
.to-market { bottom:0; left:29% }
.destinations,.tools { display:grid; gap:8px; grid-template-columns:repeat(2,1fr) }
.destinations { grid-template-columns:repeat(4,1fr); padding:14px 0 18px; border-bottom:1px dashed #b57841; margin-bottom:12px }
.destinations button { background:#fffaf0; border:2px solid #54363a; box-shadow:0 3px #654134; border-radius:6px; padding:8px 2px; font-weight:800 }
.destinations button[aria-current],.destinations button:hover {background:#ffd45c}
.tools .row { margin:0; padding:8px 12px; gap:8px }
.tools img { width:26px }
@media(max-width:620px){
 .notice {top:14%}
 .guide article {padding:23px 14px 20px}
 .tools .row {padding:8px 6px; font-size:13px;gap:4px}
 .destinations {gap:4px; font-size:12px}
 .dock {bottom:max(3%,env(safe-area-inset-bottom));gap:5px}
 .dock .control {font-size:12px;gap:4px;padding:0 7px 3px;min-height:40px}
 .dock .control img {width:18px}
 .dock .control:last-child {padding:0 9px 3px}
}
@media(max-width:357px){ .dock .control img {display:none} }
@media(prefers-reduced-motion:reduce){ .show-note-enter-active,.show-note-leave-active {transition:none} }
</style>
