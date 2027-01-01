<template>
  <div class="town" :data-area="area" :data-mode="unavailable?'unavailable':'world'" :style="backdrop">
    <section v-if="unavailable" class="unavailable" aria-labelledby="unavailable-title">
      <article class="parchment">
        <h2 id="unavailable-title">{{ townName }}</h2>
        <p role="status">{{ unavailable }}</p>
        <div class="tools">
          <RouterLink class="row" v-for="tool in tools" :key="tool.id" :to="tool.path">
            <img :src="tool.iconPath" alt=""/><span>{{ tool.name }}</span>
          </RouterLink>
          <button class="row" @click="open('play')"><img src="/arcade.svg" alt="">游艺阁</button>
          <RouterLink class="row" :to="{path:'/street',query:directoryVisit(route.query)?.street}"><img src="/bells.svg" alt="">风铃街</RouterLink>
          <button class="control enter" @click="retry">重新进镇</button>
        </div>
        <button v-if="admin" class="row" @click="$emit('journey')">我的冒险手记</button>
      </article>
    </section>
    <canvas v-else ref="canvas" :aria-label="areas[area]+'地图，点击地面或用方向键行走，拖动看风景'"/>
    <span ref="locator" class="locator" aria-hidden="true" hidden>
      <img src="/star.svg" alt="">
    </span>
    <div v-if="!ready" class="loading" role="status"><img src="/bells.svg" alt="">沿溪进镇…</div>
    <button class="population" @click="open('residents')" aria-label="居民名册">
      <span>居民 {{ total ?? '—' }}</span><small v-if="online!==null">在线 {{ online }}</small>
    </button>
    <div v-for="(user,i) in neighbors" :key="user.id" :ref="el=>people[i]=el"
      class="neighbor" :class="user.avatar">
      <span>{{ user.name }}</span>
      <canvas v-if="user.avatar==='host'" width="256" height="512" aria-hidden="true"></canvas>
      <i v-else :style="{backgroundImage:'url(/resident-'+user.avatar+'.svg)'}"></i>
    </div>
    <header v-if="!unavailable&&area==='town'" class="sky">
      <h1>{{ townName }}</h1>
      <RouterLink v-if="officialCount" class="official-link" to="/street?tour=off&page=official">
        <img src="/bells.svg" alt="">风铃街 · 官方自营 <span>›</span>
      </RouterLink>
    </header>
    <Transition name="show-note">
      <div v-if="notice" class="notice" role="status" :key="notice">{{notice}}</div>
    </Transition>
    <button v-for="(place,i) in spots" :key="place.id" :ref="el=>pins[i]=el"
      class="pin" :class="{activity:place.game,shop:place.street,vacancy:place.street?.open,official:place.shop?.official}" hidden
      :aria-label="place.name" @click="activate(place)">
      <span v-if="place.game" class="stop"><img :src="place.iconPath" alt=""/><span>{{ place.name }}</span></span>
      <span v-else class="sign"><img :src="place.iconPath" alt=""/>{{ place.name }}</span>
    </button>
    <div v-if="area==='street'&&!unavailable" class="street-banner">
      <img src="/bells.svg" alt="">{{ tour==='off'?'风铃街':'风铃街 · 示范街' }}
    </div>
    <aside v-if="preview&&!page" class="threshold" aria-live="polite">
      <div class="shop-blurb">
        <strong>{{ preview.name }}</strong>
        <span>{{ preview.shop.design.title }}</span>
        <small>{{ preview.shop.official?'官方自营 · 免费':preview.shop.design.url?preview.shop.design.category+' · '+preview.shop.design.pricing:'作品展示' }}</small>
      </div>
      <button class="step-in" @click="openDoor(preview)">进店看看</button>
      <button class="dismiss" @click="near(null)" aria-label="收起店铺介绍">×</button>
    </aside>
    <i v-for="n in 17" :key="n" class="petal" :style="{left:(n*37%99)+'%',top:34+(n*23%59)+'%',animationDelay:-n*.93+'s'}"></i>
    <nav v-if="ready&&!unavailable" class="dock" aria-label="小镇操作">
      <button class="control" @click="open('guide')"><img src="/town-map.svg" alt=""/>小镇指南</button>
      <button v-if="area==='town'" class="control" @click="open('play')"><img src="/arcade.svg" alt=""/>游艺阁</button>
      <button v-if="area==='street'" class="control" @click="world.go('market')"><img src="/boat.svg" alt="">回溪畔</button>
      <button v-else-if="area==='market'" class="control" @click="world.go('town')"><img src="/cottage.svg" alt="">回主镇</button>
      <button v-else class="control" @click="world.go('market')"><img src="/lanes/stall.svg" alt="">逛集市</button>
      <button v-if="area!=='street'" class="control" title="前往风铃街逛店" @click="world.go('street')"><img src="/bells.svg" alt="">风铃街</button>
      <RouterLink v-else class="control directory" :to="directory"><img src="/bells.svg" alt="">店铺名录</RouterLink>
      <button class="control" @click="world.home()" aria-label="视角复位" title="视角复位">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg>
      </button>
    </nav>
    <dialog class="parchment" :class="{arcade:page==='play',guide:page==='guide'}" ref="card" aria-labelledby="cardTitle" @click.self="card.close()" @close="page=''">
      <article>
        <button class="close" aria-label="关闭" @click="card.close()">×</button>
        <template v-if="selected">
          <div class="view" :style="{backgroundPosition: selected.coverX+'% 50%'}"></div>
          <img :src="selected.iconPath" class="badge" alt=""/>
          <h2 id="cardTitle">{{ selected.name }}</h2>
          <p>{{ selected.desc }}</p>
          <RouterLink class="control enter" :to="selected.path">进入{{ selected.name }}</RouterLink>
        </template>
        <template v-else-if="page==='guide'">
          <h2 id="cardTitle">小镇指南</h2>
          <div class="map-tabs">
            <button :aria-pressed="!focusGuide" @click="focusGuide=false">全镇</button>
            <button :aria-pressed="focusGuide" @click="focusGuide=true">风铃街门牌</button>
          </div>
          <div :class="{'plot-guide':focusGuide}">
          <div :class="{zoomed:focusGuide}" class="atlas">
            <div class="projection">
            <canvas ref="atlas" :width="world.guide.width" :height="world.guide.height" role="img"
              aria-label="楠栖镇俯瞰图，从木桥右岸向南到溪畔集市，向东到风铃街"/>
            <span v-if="guideStatus" class="guide-status" role="status">{{ guideStatus }}</span>
            <template v-if="focusGuide">
              <button v-for="place in mapShops" :key="place.id" class="plot" :class="{official:place.shop.official}" :style="world.guide.plots[place.id]"
                :aria-label="'定位'+place.name" @click="locate(place)">{{ place.street.door }}</button>
            </template>
            <button v-for="(label,id) in areas" v-show="!focusGuide" :key="id" :class="'to-'+id" :style="world.guide.pins[id]"
              :aria-label="'前往'+label" :aria-current="area===id?'location':null" @click="jump(id)">
              <span><img v-if="area===id" src="/star.svg" alt="">{{ label }}</span>
            </button>
            </div>
          </div>
          <section v-if="focusGuide" class="plot-list">
            <strong>{{ tour==='off'?'风铃街 · 点击店名定位':'本机示范街 · 点击店名定位' }}</strong>
            <button v-for="p in mapShops" :key="p.id" @click="locate(p)"><b v-if="p.shop.official">自营</b>{{p.name}}</button>
            <button v-if="!mapShops.length" @click="jump('street')">还没有营业店铺，去风铃街看看</button>
          </section>
          </div>
          <button v-if="admin" class="row" @click="card.close(); $emit('journey')">我的冒险手记</button>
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
import { ref,shallowRef,inject,onActivated,onDeactivated,onMounted,onUnmounted,computed,watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {useResidents} from './residents'
import TownGames from './TownGames.vue'
import { games } from './arcade'
import { townName } from '../tools'
import { landscape } from './landscape'
import { areas } from './world/layout'
import { directoryVisit, matchesPlot, streetFor } from './world/street'
import { tourState } from './shops/tour'
const props=defineProps({tools:Array,admin:Boolean})
defineEmits(['journey'])
const router=useRouter(),route=useRoute()
const night=inject('night'), session=inject('townSession')
const canvas=ref(null),card=ref(null),unavailable=ref(''),pins=[]
const page=ref(''),selected=ref(null)
const selectedGame=ref('')
const area=ref('town'),notice=ref('')
const ready=ref(false)
const locator=ref(null)
const atlas=ref(null),guideStatus=ref('')
const backdrop=computed(()=>({backgroundImage:'url("'+landscape(night.value).preview+'")'}))
const activities=games.map(({id,title})=>({id,name:title,game:true,iconPath:'/'+id+'.svg'}))
const shops=shallowRef([]),tour=ref('off'),nearby=ref(null)
const doors=computed(()=>streetFor(shops.value,tour.value))
const spots=computed(()=>unavailable.value?[]:[...props.tools,...activities,...doors.value])
const preview=computed(()=>doors.value.find(p=>p.id===nearby.value&&p.shop))
const directory=computed(()=>({path:'/street',query:{tour:tour.value}}))
const mapShops=computed(()=>doors.value.filter(p=>p.shop))
const officialCount=computed(()=>shops.value.filter(s=>s.official).length)
const focusGuide=ref(false)
const near=id=>{nearby.value=id}
let hidden=false,loadId=0,mode
async function refreshShops(){
  const n=++loadId
  const q=route.query
  if(['owner','visit','off'].includes(q.tour))mode=q.tour
  let result=[]
  if(!mode||mode==='off'){
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),5000)
    try{
      // Use the public directory only. No studio drafts or credentials on the map.
      const response=await fetch('/api/shops',{credentials:'omit',signal:controller.signal})
      if(!response.ok)throw Error()
      result=(await response.json()).shops
      if(!Array.isArray(result))throw Error()
    }catch{
      if(n===loadId&&!hidden&&!disposed)note('暂时读不到店铺，稍后可从名录重试')
      return
    }finally{clearTimeout(timeout)}
  }
  if(n!==loadId||disposed)return
  const demo=mode==='visit'||mode==='owner'||(!mode&&!result.length&&!q.shop)
  tour.value=demo?(mode==='owner'?'owner':'visit'):'off'
  shops.value=demo?tourState(mode==='owner').shops:result
  world?.setShops(shops.value)
}
function openDoor(place){
  router.push({path:'/street',query:place.street})
}
function locate(place){
  if(card.value?.open)card.value.close()
  world.focus(place)
  near(place.id)
}
function consumeVisit(){
  if(!world||hidden||route.name!=='home')return
  const {door,shop,tour:kind,locate:pin,...query}=route.query
  if(door===undefined&&pin===undefined)return
  const target=directoryVisit({door,shop,tour:kind})
  router.replace({path:'/',query,hash:route.hash})
  if(pin==='street'){world.focusStreet();return}
  const occupant=target&&matchesPlot(shops.value,target)
  if(!occupant){
    world.focusStreet()
    note('店铺已搬迁或歇业，可到名录查看')
    return
  }
  const place=doors.value.find(p=>p.id===target.id)
  if(pin)locate(place)
  else world.visit(place,()=>openDoor(place))
}
let world,noteTimer,disposed=false
const {total,online,neighbors,away,me,visibility,pause}=useResidents(()=>world)
function note(text){
  notice.value=text
  clearTimeout(noteTimer)
  noteTimer=setTimeout(()=>notice.value='',1700)
}
function retry(){location.reload()}
watch([atlas,night,shops],async ([el],_,onCleanup)=>{
  if(!el)return
  let active=true
  onCleanup(()=>{active=false})
  guideStatus.value='正在绘制小镇…'
  try{
    const pixels=await world.guide.picture()
    if(!active)return
    el.getContext('2d').putImageData(new ImageData(pixels,el.width,el.height),0,0)
    guideStatus.value=''
  }catch(error){
    if(!active)return
    console.warn('指南俯瞰图不可用',error)
    el.getContext('2d')?.clearRect(0,0,el.width,el.height)
    guideStatus.value='暂时无法显示地图，仍可点击地名前往。'
  }
})
function jump(id){
  card.value.close()
  world.go(id)
}
const people=[]
const peers=()=>neighbors.value.map((user,i)=>({user,el:people[i]}))
function activate(place){
  world.visit(place,()=>{
    if(card.value.open)return
    if(place.shop)near(place.id)
    else if(place.street)openDoor(place)
    else if(place.game)open('play',null,place.id)
    else open('place',place)
  })
}
function open(id,place=null,game=''){
  focusGuide.value=false
  selectedGame.value=game
  page.value=id
  selected.value=place
  if(!card.value.open)card.value.showModal()
}
onMounted(async()=>{
  session.cached=true
  try{
    // Walking around the main town doesn't depend on the directory API.
    // A direct visit does need the occupant before choosing a destination.
    const directoryReady=refreshShops()
    const {start}=await import('./world/start')
    if(route.query.door!==undefined)await directoryReady
    if(disposed||!canvas.value)return
    const avatar=me.value?.is_admin?'host':me.value?.avatar==='boy'?'boy':'girl'
    world=start(canvas.value,()=>spots.value,()=>spots.value.map((p,i)=>[pins[i],p]),activate,night,peers,avatar,
      {area,note,locator:locator.value,near,shops:shops.value})
    if(hidden)world.pause(true)
    else{
      visibility()
      consumeVisit()
    }
  }catch(error){
    console.warn('3D 地图不可用',error)
    unavailable.value=error?.message==='WebGL2 unavailable'
      ? '3D 地图需要 WebGL 2。请开启浏览器的硬件加速，或换个浏览器再试。'
      : '3D 地图加载失败，请检查网络后重试。'
  }finally{ready.value=true}
})
onDeactivated(()=>{
  hidden=true
  world?.pause(true)
  pause(true)
  clearTimeout(noteTimer)
  notice.value=''
})
onActivated(async()=>{
  if(!hidden)return
  hidden=false
  world?.pause(false)
  pause(false)
  await refreshShops()
  consumeVisit()
})
onUnmounted(()=>{session.cached=false;disposed=true;clearTimeout(noteTimer);world?.dispose()})
</script>
<style scoped>
.sky { position:absolute; top:3%; width:100%; text-align:center; pointer-events:none; transition:opacity .24s }
h1 { margin:0; font:1000 clamp(42px,min(5vw,8svh),85px)/1.25 "Microsoft YaHei",sans-serif; letter-spacing:.08em; color:#fff4c5;
  -webkit-text-stroke:.085em #402a3c; paint-order:stroke fill; text-shadow:0 .07em #efab40,0 .11em #402a3c,0 .14em #402a3c }
h1::before,h1::after { content:"✦"; display:inline-block; color:#ffd246; font-size:.52em; vertical-align:middle; margin:0 .5em; transform:rotate(10deg) }
h1::before { transform:rotate(-10deg) }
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
.row { display:flex; gap:15px; width:100%; box-sizing:border-box; align-items:center; padding:13px 0; text-decoration:none; color:inherit; font-weight:bold; border-top:1px dashed #cdb99e }
.row:hover { color:#ad4c19 }
.row img { width:38px }
.row span { flex:1 }
small { display:block; margin-top:4px; font-weight:400 }
.town { position:relative; height:100svh; color:#36283d; overflow:hidden; background-color:#a0dcf5; background-position:center; background-size:cover }
.dark .town { background-color:#253254 }
.unavailable { position:absolute; inset:0; display:flex; padding:85px 4% 35px; overflow:auto; background:#26183c52; backdrop-filter:blur(6px) }
.unavailable article { width:min(100%,440px); margin:auto; box-sizing:border-box }
.unavailable .enter { padding-inline:8px }
.tools .enter { grid-column:1/-1 }
.town > canvas { display:block; width:100%; height:100%; touch-action:none; cursor:grab }
.town > canvas:active { cursor:grabbing }
.locator { position:absolute; transform:translate(-50%,calc(-100% - 6px)); padding:4px; border:2px solid #ffefc4; border-radius:50%; background:#402e40; pointer-events:none; filter:drop-shadow(0 2px 1px #28182c88) }
.locator img { display:block; width:22px; image-rendering:pixelated }
.locator::after { content:''; position:absolute; top:100%; left:50%; transform:translateX(-50%); width:12px; height:8px; background:#ffefc4; clip-path:polygon(0 0,100% 0,50% 100%) }
button { cursor:pointer; background:none; border:0; padding:0; color:inherit; font:inherit }
.exploring ~ .sky { opacity:0;visibility:hidden }
.official-link{display:inline-flex;align-items:center;justify-content:center;gap:7px;pointer-events:auto;text-decoration:none;color:#fff6cf;letter-spacing:.04em;font-size:14px;font-weight:bold;line-height:1.2;padding:5px 11px 7px;background:#27604f;border:2px solid #37263b;border-radius:8px;box-shadow:inset 0 2px #81ae85,inset 0 -3px #1e493f,0 3px #362439;margin-top:6px}
.official-link img{width:20px}
.official-link span{color:#ffdc70;font:bold 20px/1 sans-serif}
.official-link:hover{background:#376d57}
@media(max-height:540px){.official-link{display:none}}
.loading { position:absolute; inset:0; display:flex; gap:10px; align-items:center; justify-content:center; background:#26183c52; backdrop-filter:blur(6px); color:#fff6cc; font-weight:900; letter-spacing:2px; text-shadow:0 2px #442635; pointer-events:none }
.loading img { width:34px; animation:twinkle 1.4s ease infinite }
@media(max-width:540px){
 .town[data-area="town"] .dock button img { display:none }
}
.pin { position:absolute; transform:translate(-50%,-100%) }
.sign { position:relative; font-size:clamp(13px,1.13vw,20px); padding:8px 12px 11px; transition:translate .18s }
.sign:hover,.control:hover { background:#ffe385; translate:0 -3px }
.shop .sign { font-size:13px; padding:6px 8px 9px; gap:4px }
.shop .sign img { width:17px }
.official .sign,.official .sign::after{background:#e3f7d4;color:#214e3f}
.plot-list b{float:right;padding:1px 4px;border-radius:4px;background:#27604f;color:#fff1be;font-size:11px}
.vacancy .sign,.dock .directory { background:#ffd45c }
.dock .directory { text-decoration:none; color:inherit }
.dock .control { font-size:15px; font-weight:bold }
.dock img { width:23px }
.view { margin:-26px -20px 0; height:145px; background-image:var(--town-art); background-repeat:no-repeat; background-size:417% auto; border-bottom:3px solid #764638 }
.badge { width:58px; display:block; margin:0 auto 12px }
.badge { position:relative; margin-top:-32px; padding:8px; background:#fff5d5; border:3px solid #512e36; box-shadow:0 4px #af7352 }
article p { margin:18px 4px 22px; line-height:1.9 }
.row { padding:11px 16px; margin:12px 0; background:#fffaf0; border:2px solid #bb895e; box-shadow:0 3px #d3a66e; text-align:left }
.row:hover { background:#ffe7aa }
.enter.control { border-radius:4px; border:3px solid #542d39; box-shadow:inset 0 3px #ffefaa,inset 0 -4px #f1a741,0 4px #623d39 }
.close { z-index:2; border-radius:4px; font-weight:bold; box-shadow:0 2px #472b3a; color:#492735 }

@media(max-width:850px){
 .sky { top:9% }
 .dock { gap:6px }
 .dock .control { font-size:13px; padding:0 9px 3px; gap:5px }
 .sign { padding:7px 8px 10px; font-size:13px; gap:4px }
}
@media(max-height:560px){ .sky { top:0 } h1 { font-size:32px } }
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
.neighbor i,.neighbor canvas { height:var(--size); filter:drop-shadow(0 3px 2px #3a253861) }
.neighbor i { aspect-ratio:2/3; background-size:400% 100%; image-rendering:pixelated }
.neighbor canvas { width:calc(var(--size) * .5) }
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

.notice { pointer-events:none; color:#fff5d5; background:#352237eb; font-weight:800; border:2px solid #ffdf95; border-radius:9px; box-shadow:0 3px #39293990; white-space:nowrap }
.notice { position:absolute; z-index:3; padding:8px 18px; top:5%; left:50%; transform:translateX(-50%); letter-spacing:1px }
.show-note-enter-active,.show-note-leave-active {transition:opacity .23s, translate .23s}
.show-note-enter-from,.show-note-leave-to {opacity:0;translate:0 -8px}
@keyframes twinkle { 50% { transform:scale(.65) rotate(12deg); opacity:.7 } }
dialog.guide { width:min(790px,max(330px,132dvh - 87px)); max-width:calc(100vw - 24px); max-height:90dvh; overscroll-behavior:contain }
.guide article { padding:20px 22px 24px }
.atlas { position:relative; container-type:inline-size; border:2px solid #582f38; border-radius:6px; overflow:hidden; background:#e7d6a4 }
/* WebGL reads rows starting at the bottom. Only the bitmap needs flipping. */
.atlas canvas { width:100%; height:auto; transform:scaleY(-1); cursor:default; touch-action:auto }
.guide-status { position:absolute; top:12%; left:0; width:100%; text-align:center; font-size:14px }
.atlas button {
  --tag:#fff5d9; --line:7.4cqw; --shift:0px;
  position:absolute; translate:calc(-50% + var(--shift)) 0; padding:var(--line) 0 0;
  font-size:clamp(12px,2.65cqw,19px); line-height:1.3; font-weight:900; color:#462633; white-space:nowrap;
}
/* Keep the pin on its waypoint and angle the sign away from the stalls. */
.atlas .to-town { --line:10cqw; --shift:-10cqw }
.atlas .to-market { --line:8.5cqw; --shift:-4cqw }
@container (max-width:330px) {
  .atlas .to-market { --line:5.5cqw; --shift:-6cqw }
}
.atlas button::before,.atlas button::after { content:''; position:absolute; left:calc(50% - var(--shift)); top:0; background:var(--tag); border:2px solid #462633 }
.atlas button::before {
  width:3px; height:var(--line); translate:-50% 0; transform-origin:top;
  transform:skewX(atan2(var(--shift),var(--line)));
}
.atlas button::after { width:.62em; height:.62em; translate:-50% -50%; border-radius:50%; box-shadow:0 0 0 2px #fff9dcaa }
.atlas button span {
  position:relative; display:flex; align-items:center; gap:.25em; border:2px solid #462633; border-radius:7px;
  padding:.26em .58em .38em; background:var(--tag); box-shadow:inset 0 -3px #b876343b,0 2px #462633,0 4px 6px #381c3455;
}
.atlas button span::after { content:''; position:absolute; inset:-5px -2px; min-height:42px }
.atlas button img { width:1.08em }
.atlas button[aria-current] { --tag:#ffd45c }
.atlas button:is(:hover,:focus-visible,:active) span { box-shadow:0 0 0 3px #fff9d1,0 0 0 5px #562c35 }
.guide .row { justify-content:center; margin:14px 0 0 }
.tools { display:grid; gap:8px; grid-template-columns:repeat(2,1fr) }
.tools .row { margin:0; padding:8px 12px; gap:8px }
.tools img { width:26px }
@media(max-width:620px){
 .notice {top:14%}
 .guide article {padding:23px 14px 20px}
 .tools .row {padding:8px 6px; font-size:13px;gap:4px}
 .dock {bottom:max(3%,env(safe-area-inset-bottom));gap:5px}
 .dock .control {font-size:12px;gap:4px;padding:0 7px 3px;min-height:40px}
 .dock .control img {width:18px}
 .dock .control:last-child {padding:0 9px 3px}
}
@media(max-width:357px){ .dock .control img {display:none} }
@media(max-width:420px){ .shop .sign { font-size:12px } }
@media(prefers-reduced-motion:reduce){ .show-note-enter-active,.show-note-leave-active {transition:none} }
.street-banner,.threshold {position:absolute;z-index:3;display:flex;align-items:center;color:#442c36;background:#fff6d9;border:2px solid #462637;box-shadow:inset 0 -3px #dbac6f,0 3px #432634,0 6px 10px #32253038;border-radius:9px}
.street-banner {top:clamp(14px,2vw,32px);left:50%;transform:translateX(-50%);padding:7px 14px 10px;gap:8px;font-size:15px;font-weight:bold;white-space:nowrap;pointer-events:none}
.street-banner img {width:21px}
.threshold {bottom:calc(4% + 62px);left:3%;padding:12px 10px 15px 16px;gap:10px;width:min(390px,94%)}
.shop-blurb {display:grid;gap:4px;flex:1;min-width:0}
.shop-blurb :is(strong,span) {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.shop-blurb span {font-size:14px}
.shop-blurb small {font-size:12px;font-weight:bold;color:#27604d;margin:0}
.step-in {color:#fff9d8;padding:10px 13px 11px;background:#26624c;border:2px solid #3b3030;box-shadow:0 3px #422938;font-weight:800;border-radius:6px}
.dismiss {width:29px;height:36px;font-size:23px;align-self:flex-start}
.map-tabs {display:flex;justify-content:center;gap:8px;margin-bottom:12px}
.map-tabs button,.plot-list button {font-size:14px;font-weight:bold;border:2px solid #804a33;border-radius:6px;padding:7px 13px;box-shadow:0 2px #ae7646;background:#fff8df}
.map-tabs button[aria-pressed=true],.plot-list button:hover {background:#ffda72}
.plot-guide {display:grid;grid-template-columns:minmax(0,1.65fr) minmax(180px,1fr);gap:18px;align-items:center}
.plot-list {display:grid;gap:8px;font-size:14px}
.plot-list button {text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.projection {position:relative}
.atlas.zoomed {aspect-ratio:1;width:100%}
.zoomed .projection {position:absolute;width:215%;left:-115%;top:-21%}
.atlas .plot {color:#fff6cb;display:grid;place-items:center;translate:-50% -50%;width:clamp(32px,10cqw,43px);aspect-ratio:1;border:2px solid #3f2937;border-radius:50%;background:#225d4c;box-shadow:inset 0 0 0 2px #ffe097,0 3px #432635;padding:0;font-size:17px}
.atlas .plot:is(:hover,:focus-visible) {background:#ffd66b;color:#422638}
.atlas .plot::before,.atlas .plot::after{display:none}
.shop .sign{max-width:190px;overflow-wrap:anywhere}
@media(max-width:890px){.street-banner{top:72px;font-size:12px;padding:4px 10px 7px;gap:4px}.street-banner img {width:17px}}
@media(max-width:620px){.plot-guide{display:flex;flex-direction:column;gap:12px}.plot-list{width:100%;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.plot-list strong{grid-column:1/-1;text-align:center}.plot-list button{font-size:13px;padding:7px}.threshold{padding:9px 6px 12px 11px;gap:6px}.step-in{font-size:14px}.shop-blurb strong{font-size:14px}}
@media(max-height:535px){.threshold{width:min(300px,60%);padding:5px 6px 10px 10px}.shop-blurb small,.street-banner{display:none}}
</style>
