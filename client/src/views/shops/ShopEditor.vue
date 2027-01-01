<template>
  <ShopVisit v-if="preview" :shop="{owner:studio.owner,design:preview,votes:[0,0],remaining:studio.capacity}" preview @back="preview=null"/>
  <section v-else class="folio edit">
    <div class="bar">
      <div class="actions">
        <button class="link" @click="h.go('start')">‹ 我的小店</button>
        <b>{{studio.role==='owner'?'装修台':'合伙装修'}}</b>
        <small role="status">{{fault?'暂未保存':dirty||saving?'保存中…':'草稿已保存'}}</small>
      </div>
      <div class="actions">
        <button class="btn" :disabled="!history.length" @click="undo">撤销</button>
        <button v-if="studio.published" class="btn" @click="restore">{{studio.previous?'恢复上一版':'恢复营业版'}}</button>
        <button class="btn" @click="preview=clone(d)">访客预览</button>
        <button v-if="studio.role==='owner'" class="btn primary" @click="focus('door')">开张木牌</button>
      </div>
    </div>
    <div v-if="fault" role="alert" class="warning">{{fault}} <button class="link" @click="flush">重试保存</button>
      <button class="link" @click="reload">放弃本机修改，读取最新草稿</button></div>
    <div class="split">
      <div>
        <div class="scene-frame">
          <ShopScene :design="d" :inside="inside" :editing="true" :night="moon" :selected="selected" :open="studio.open" @part="part" @place="place"/>
        </div>
        <div class="actions scene-menu">
          <button class="btn" :aria-pressed="!inside" @click="focus('sign')">门面</button>
          <button class="btn" :aria-pressed="inside" @click="focus('display')">室内</button>
          <button class="btn" @click="moon=!moon">{{moon?'白天':'夜景'}}</button>
          <span>{{inside?'点家具，再点亮起的空位':'点招牌、雨棚、橱窗或花箱'}}</span>
        </div>
        <div v-if="inside" class="actions objects">
          <button v-for="(label,key) in furniture" :key="key" class="btn" :aria-pressed="selected===key" @click="focus(key)">{{d.furniture[key]===-1?'+ ':''}}{{label}}</button>
        </div>
      </div>
      <div class="stack details" ref="details">
        <div class="actions tabs">
          <button v-for="(label,key) in inside?interiors:exteriors" :key="key" class="link" :aria-pressed="selected===key" @click="focus(key)">{{label}}</button>
        </div>
        <div v-if="inside&&furniture[selected]" class="actions">
          <strong>{{furniture[selected]}}</strong>
          <button v-if="d.furniture[selected]!==-1" class="link" @click="d.furniture[selected]=-1">收起家具</button>
          <small v-else>点发光空位放下家具</small>
        </div>
        <template v-if="selected==='product'">
          <div class="product-fields">
            <label>店名<input v-model="d.name" maxlength="12" placeholder="风铃工具铺"></label>
            <label>产品名<input v-model="d.title" maxlength="24" placeholder="产品或作品名"></label>
          </div>
          <label>一句话介绍<textarea v-model="d.description" maxlength="300" rows="2" placeholder="这个产品能帮访客做什么？"></textarea></label>
          <div>
            <label>产品链接<input v-model="d.url" type="url" inputmode="url" maxlength="2048" placeholder="https://" :aria-invalid="!!d.url&&!destination" spellcheck="false" autocapitalize="none"></label>
            <small v-if="destination">访客会在新标签页打开 <bdi>{{destination.host}}</bdi></small>
            <small v-else-if="d.url" class="warning">请填写以 https:// 开头的公开网址</small>
            <small v-else>只想展示作品？链接留空即可。</small>
          </div>
          <div class="product-fields">
            <label>产品分类<select v-model="d.category" aria-label="产品分类">
              <option v-for="item in categories" :key="item">{{item}}</option>
            </select></label>
            <label>收费方式<select v-model="d.pricing" aria-label="收费方式">
              <option v-for="item in prices" :key="item">{{item}}</option>
            </select></label>
          </div>
          <div class="actions">
            <button class="link" @click="focus('window')">更换橱窗图</button>
            <button v-if="studio.role==='owner'" class="btn primary" @click="focus('door')">准备开张 ›</button>
          </div>
        </template>
        <template v-else-if="selected==='sign'">
          <label>店名<input v-model="d.name" maxlength="12" placeholder="雨停以后"></label>
          <strong>招牌样式</strong>
          <div class="actions"><button v-for="(label,key) in signs" :key="key" class="btn" :aria-pressed="d.sign===key" @click="d.sign=key">{{label}}</button></div>
          <strong>铺面风格</strong>
          <div class="actions"><button v-for="(t,key) in templates" :key="key" class="btn" :aria-pressed="d.template===key" @click="d.template=key">{{t.label}}</button></div>
        </template>
        <template v-else-if="['awning','curtain'].includes(selected)">
          <strong>{{selected==='awning'?'雨棚':'窗帘'}}颜色</strong>
          <div class="actions"><button v-for="(label,key) in colors" :key="key" class="btn" :aria-pressed="d[selected]===key" @click="d[selected]=key"><i :style="{background:swatches[key]}"></i>{{label}}</button></div>
          <div v-if="selected==='awning'" class="actions"><button v-for="(label,key) in {stripe:'条纹',solid:'纯色'}" :key="key" class="btn" :aria-pressed="d.pattern===key" @click="d.pattern=key">{{label}}</button></div>
        </template>
        <template v-else-if="selected==='plant'">
          <strong>植物搭配</strong>
          <div class="actions"><button v-for="(label,key) in plants" :key="key" class="btn" :aria-pressed="d.plant===key" @click="d.plant=key">{{label}}</button></div>
        </template>
        <template v-else-if="['window','display','shelf'].includes(selected)">
          <strong>橱窗主推作品</strong>
          <div class="art-options"><button v-for="(label,key) in artworks" :key="key" class="btn" :aria-pressed="d.art===key" @click="d.art=key"><ArtSprite :art="key"/>{{label}}</button></div>
          <button class="btn custom" :aria-pressed="isPixelArt(d.art)" @click="painter.showModal();painting=true">
            <ArtSprite v-if="isPixelArt(d.art)" aria-hidden="true" :art="d.art"/>{{isPixelArt(d.art)?'继续画我的作品':'自己画一幅像素画'}}
          </button>
          <dialog class="folio pixel-paper" ref="painter" aria-label="像素画板" @close="painting=false">
            <PixelPainter v-if="painting" :art="d.art" @apply="changeArt" @cancel="painter.close()"/>
          </dialog>
          <label>作品名<input v-model="d.title" maxlength="24" placeholder="写下作品名或暂定名"></label>
          <label>作品与故事<textarea v-model="d.description" maxlength="300" rows="3" placeholder="聊聊它的灵感或写一段故事"></textarea></label>
          <button class="link" @click="focus('board')">给作品发起共创 ›</button>
        </template>
        <template v-else-if="selected==='board'">
          <h3>共创活动</h3>
          <div class="actions"><button v-for="(label,key) in {name:'取名',vote:'投票',none:'只展示'}" :key="key" class="btn" :aria-pressed="d.activity===key" @click="d.activity=key">{{label}}</button></div>
          <label v-if="d.activity!=='none'">想问大家什么？<input v-model="d.prompt" maxlength="60"></label>
          <template v-if="d.activity==='vote'"><label v-for="i in [0,1]" :key="i">选项 {{i+1}}<input v-model="d.options[i]" maxlength="20"></label></template>
          <small>更换作品图、标题或活动内容会开始新一轮，旧明信片仍会保留。</small>
        </template>
        <template v-else-if="selected==='door'">
          <h3>{{studio.hidden?'已下架':studio.open?'营业中':studio.published?'打烊中':'筹备中'}}</h3>
          <p v-if="studio.reason" class="warning">{{studio.reason}}</p>
          <ProductDestination :design="studio.review==='pending'||studio.review==='approved'?studio.snapshot:d"/>
          <p v-if="studio.role!=='owner'">草稿已与店主共享。只有店主能送审和发布。</p>
          <template v-else-if="studio.review==='approved'">
            <p>{{ h.demo?'演示审核已通过':'审核已通过' }}。翻牌后将公开审核版「{{studio.snapshot.name}}」，后续修改仍保留在草稿。</p>
            <button class="btn" @click="preview=clone(studio.snapshot)">查看审核版</button>
            <button class="btn primary flip" :disabled="h.pending" @click="publish">翻牌{{studio.open?'发布新版':'开张'}}</button>
          </template>
          <template v-else-if="studio.review==='pending'">
            <p>正在等待审核，继续修改只会保存到草稿。</p>
            <button class="btn" @click="refresh">查看审核结果</button>
          </template>
          <template v-else>
            <p>确认店名、产品与链接。审核通过后，回来翻牌开张。{{studio.open?'装修期间仍展示原来的版本。':''}}</p>
            <button class="btn" @click="preview=clone(d)">以访客身份看看</button>
            <button class="btn primary" :disabled="h.pending" @click="submit">{{h.demo?'提交演示审核':'提交开张审核'}}</button>
          </template>
          <button v-if="studio.role==='owner'" class="link" @click="h.go('ledger',studio.id)">打开店铺手账 ›</button>
        </template>
        <template v-else>
          <p>{{selected==='guestbook'?'接收顾客留言，店主可以在手账中回信。':'接收私人服务咨询，店主可以设置名额或暂停接单。'}}</p>
          <button v-if="studio.role==='owner'" class="link" @click="h.go('ledger',studio.id)">查看店铺手账 ›</button>
        </template>
      </div>
    </div>
  </section>
</template>
<script setup>
import { computed, inject, ref, watch, onUnmounted, nextTick } from 'vue'
import {onBeforeRouteLeave,onBeforeRouteUpdate} from 'vue-router'
import { useStreet } from './street'
import { artworks,colors,templates,furniture,clone,validateWindow,categories,prices,productURL } from './catalog'
import ShopScene from './ShopScene.vue'
import ProductDestination from './ProductDestination.vue'
import ShopVisit from './ShopVisit.vue'
import ArtSprite from './ArtSprite.vue'
import PixelPainter from './PixelPainter.vue'
import {isPixelArt} from './shopPixels.js'
const h=useStreet(),studio=computed(()=>h.studio)
const painter=ref(null),painting=ref(false)
function changeArt(art){
  d.value.art=art
  painter.value.close()
}
// Old drafts predate product metadata. Keep them editable without writing until the first change.
function forEditor(design){return {url:'',category:'其他',pricing:'免费',...clone(design)}}
const d=ref(forEditor(studio.value.draft)),inside=ref(false),moon=ref(inject('night').value)
const preview=ref(null),selected=ref(['approved','pending'].includes(studio.value.review)?'door':'product'),history=ref([])
const destination=computed(()=>productURL(d.value.url))
const details=ref(null)
const signs={wood:'原木',cream:'奶油',dark:'深木'},plants={tulip:'郁金香',daisy:'雏菊',fern:'蕨叶'}
const swatches={rose:'#e78481',sage:'#6d9973',blue:'#668cba',honey:'#eeb44d'}
const exteriors={product:'产品',sign:'招牌',awning:'雨棚',window:'橱窗',plant:'花箱',door:'木牌'}
const interiors={display:'作品',board:'活动',curtain:'窗帘',counter:'柜台'}
function focus(key){
  if(['door','sign','awning','window','product'].includes(key))inside.value=false
  if(['display','board','curtain'].includes(key))inside.value=true
  if(key==='counter')return studio.value.role==='owner'?h.go('ledger',studio.value.id):h.toast('只有店主可以查看手账')
  selected.value=key
  if(key==='door')nextTick(()=>details.value?.scrollIntoView({block:'nearest'}))
}
function part(key){focus(key==='door'&&inside.value?'sign':key)}
function place(slot){
  if(furniture[selected.value]&&!Object.values(d.value.furniture).includes(slot))d.value.furniture[selected.value]=slot
}
let restoring=false,timer,flight
const dirty=ref(false),saving=ref(false),fault=ref('')
watch(()=>JSON.stringify(d.value),(_,before)=>{
  if(!restoring){
    history.value.push(JSON.parse(before))
    if(history.value.length>40)history.value.shift()
  }
  dirty.value=true
  clearTimeout(timer)
  if(!fault.value)timer=setTimeout(flush,550)
},{flush:'sync'})
function undo(){
  if(!history.value.length)return
  restoring=true
  d.value=history.value.pop()
  restoring=false
}
function restore(){
  d.value=forEditor(studio.value.previous||studio.value.published)
  h.toast('已恢复到草稿，营业中的版本不变')
}
async function flush(){
  clearTimeout(timer)
  if(flight)return flight
  if(!dirty.value)return true
  saving.value=true
  flight=(async()=>{
    try{
      while(dirty.value){
        dirty.value=false
        await h.act('save',{design:clone(d.value),revision:studio.value.revision})
      }
      fault.value=''
      return true
    }catch(e){
      dirty.value=true
      fault.value=e.message
      return false
    }finally{saving.value=false}
  })()
  const ok=await flight
  flight=null
  return ok
}
onBeforeRouteLeave(flush)
onBeforeRouteUpdate(flush)
function protect(e){if(dirty.value||saving.value){e.preventDefault();e.returnValue=''}}
window.addEventListener('beforeunload',protect)
onUnmounted(()=>{clearTimeout(timer);window.removeEventListener('beforeunload',protect)})
function reload(){
 if(window.confirm('丢弃未保存的本机修改，读取最新版本？'))h.load()
}
async function refresh(){if(await flush())h.load()}
async function submit(){
 const message=validateWindow(d.value)
 if(message){
   focus(!d.value.name.trim()||!d.value.title.trim()||d.value.url&&(!destination.value||!d.value.description.trim())?'product':'board')
   return h.toast(message)
 }
 if(await flush())await h.run('submit',{revision:studio.value.revision},h.demo?'演示审核已通过':'已送审')
}
async function publish(){
 if(!await flush())return
 const id=studio.value.id
 if(await h.run('publish',{},'木牌翻开了，欢迎光临！'))h.go('shop',id)
}
</script>
<style scoped>
.product-fields{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.product-fields select{height:44px}
.details{scroll-margin-top:90px}
.details input[aria-invalid=true]{border-color:#a8372a}
.scene-menu,.objects{margin-top:14px}
.scene-menu span{font-size:13px;color:#73462f}
.objects{border-top:2px dashed #dbac6f;padding-top:14px}
.art-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.art-options .btn{display:grid;min-width:0;padding:4px;font-size:12px}
.custom canvas{width:42px}
.pixel-paper{width:min(420px,96vw);max-height:94dvh;color:inherit;overflow:auto}
.pixel-paper::backdrop{background:#25162b99}
.btn i{width:13px;height:13px;display:inline-block;border:1px solid #522c32;border-radius:50%}
.flip{font-size:18px;min-height:52px}
@media(max-width:360px){.product-fields{grid-template-columns:minmax(0,1fr)}}
</style>
