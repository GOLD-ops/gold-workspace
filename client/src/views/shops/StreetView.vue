<template>
  <div class="wind-street">
    <button type="button" class="exit-street" aria-label="关闭店铺，返回地图" title="返回地图（Esc）" @click="h.close">×</button>
    <div class="street-shell">

      <div v-if="h.error" class="folio empty" role="alert">
        <h2>暂时没能打开风铃街</h2><p>{{ h.error }}</p>
        <div class="actions"><button class="btn" @click="h.load">再试一次</button><button class="btn primary" @click="h.switchMode('visit')">逛本机示范街</button></div>
      </div>
      <div v-else-if="!h.state||h.loading" class="folio empty" role="status">风铃响了，正在进街…</div>
      <template v-else>
        <nav v-if="h.page!=='shop'" class="street-nav" aria-label="风铃街">
          <button v-for="[name,icon,label] in nav" :key="name" class="btn" :aria-current="active(name)?'page':null" @click="navigate(name)">
            <img :src="'/'+icon+'.svg'" alt="">{{ label }}
          </button>
          <details v-if="h.state.me" ref="extras" class="extras">
            <summary class="btn">更多 ▾</summary>
            <div>
              <button class="link" @click="secondary('mail')">来往信件</button>
              <button class="link" @click="secondary('album')">纪念册 · {{h.state.cards.length}}</button>
              <button v-if="!h.demo" class="link" @click="secondary('join')">使用副钥匙</button>
            </div>
          </details>
          <button v-if="h.state.me?.admin" class="btn" :aria-current="h.page==='admin'?'page':null" @click="h.go('admin')">审核 {{ h.state.reviews.length }}</button>
        </nav>
        <aside v-if="h.demo" class="tour-strip">
          <b>{{h.state.temporary?'示范街 · 刷新后不保留':'示范街 · 仅保存在本机'}}</b>
          <span v-if="h.current?.design.url&&h.current?.id!==101">公开工具示例 · 未入驻</span>
          <button v-else class="link" @click="changeRole">{{ h.owner?'切换为阿梨':'切换为小禾' }}</button>
          <button class="link" @click="h.switchMode('off')">居民街区</button>
        </aside>
        <div v-else-if="h.page!=='shop'" class="tour-strip">
          <b>{{ h.state.me ? h.state.me.name+' · 居民街区' : '居民街区' }}</b>
          <button class="link" @click="h.switchMode('visit')">逛示范街</button>
          <button v-if="h.page!=='edit'" class="link" @click="h.load">刷新</button>
        </div>
        <div :key="$route.fullPath" class="street-content">
          <div v-if="needsLogin" class="folio empty">
            <img src="/cottage.svg" alt=""><h2>用居民身份打开这里</h2><p>登录后可以免费开店、接入自己的产品，或从朋友那里接过副钥匙。</p>
            <div class="actions"><RouterLink class="btn primary" :to="h.login">登录或登记</RouterLink><button class="btn" @click="h.switchMode('owner','start',null,{open:1})">先试试装修</button></div>
          </div>
          <OfficialVisit v-else-if="h.page==='shop'&&h.current?.official" :shop="h.current"/>
          <ShopVisit v-else-if="h.page==='shop'&&h.current" :shop="h.current" />
          <section v-else-if="h.page==='shop'" class="folio empty">
            <img src="/cottage.svg" alt=""><h2>这里暂时没有开门的小店</h2>
            <p>店铺可能搬了家，或正在打烊。</p><button class="btn primary" @click="h.go()">去名录逛逛</button>
          </section>
          <ShopEditor v-else-if="h.page==='edit'&&h.studio&&!h.studio.official"/>
          <ShopLedger v-else-if="h.page==='ledger'&&h.studio?.role==='owner'"/>
          <ShopStart v-else-if="h.page==='start'"/>
          <ResidentBook v-else-if="['album','mail','join'].includes(h.page)||h.page==='admin'&&h.state.me?.admin"/>
          <ShopDirectory v-else/>
        </div>
      </template>
    </div>
    <div v-if="h.notice" class="street-toast" role="status">{{ h.notice }}</div>
  </div>
</template>
<script setup>
import { computed, defineAsyncComponent, ref, onMounted, onUnmounted } from 'vue'
import { provideStreet } from './street'
import ShopStart from './ShopStart.vue'
import ShopVisit from './ShopVisit.vue'
import ShopDirectory from './ShopDirectory.vue'
import ShopEditor from './ShopEditor.vue'
import ShopLedger from './ShopLedger.vue'
import ResidentBook from './ResidentBook.vue'
import './street.css'

const OfficialVisit=defineAsyncComponent(()=>import('./official/OfficialVisit.vue'))
const h=provideStreet()
const nav=[['directory','town-map','店铺名录'],['start','cottage','我的小店']]
const extras=ref(null)
function secondary(name){
  extras.value.open=false
  h.go(name)
}
function outside(e){
  if(extras.value?.open&&!extras.value.contains(e.target))extras.value.open=false
}
function escape(e){
  if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||document.querySelector('dialog[open]'))return
  if(extras.value?.open)extras.value.open=false
  else h.close()
}
onMounted(()=>{document.addEventListener('click',outside);window.addEventListener('keydown',escape)})
onUnmounted(()=>{document.removeEventListener('click',outside);window.removeEventListener('keydown',escape)})
const needsLogin=computed(()=>!h.state?.me&&!['directory','market','shop','official'].includes(h.page))
function active(name){
  if(name==='directory')return ['directory','shop','market','official'].includes(h.page)
  if(name==='start')return ['start','ledger','edit','join'].includes(h.page)
  return h.page===name
}
function navigate(name){
  if(name==='start'&&h.demo&&!h.owner)return h.switchMode('off','start')
  return h.go(name)
}
function changeRole(){
  if(h.owner){
    if(h.state.inbox.some(m=>m.accepted))return h.switchMode('visit','album')
    return h.mine?.open?h.switchMode('visit','shop',101):h.switchMode('visit')
  }
  return h.switchMode('owner',h.state.inbox.some(m=>m.shopId===101)?'ledger':'start',101)
}
</script>

<style scoped>
.wind-street .street-shell {padding-top:76px}
.exit-street {position:fixed;top:12px;right:3%;width:42px;height:42px;z-index:20;display:grid;place-items:center;padding:0 0 3px;background:#fff5d8;border:2px solid #49283b;border-radius:11px;box-shadow:inset 0 -4px #ebb979,0 3px #442435;cursor:pointer;font:800 28px/1 Arial;color:#472937}
.exit-street:hover{background:#ffd473}
.extras {position:relative}
.extras summary {list-style:none}
.extras summary::-webkit-details-marker {display:none}
.extras>div {position:absolute;right:0;top:calc(100% + 8px);z-index:9;display:grid;width:152px;background:#fff7de;padding:7px 12px;border:2px solid var(--edge);border-radius:7px;box-shadow:0 4px var(--edge)}
.wind-street .tour-strip{display:flex;gap:0 14px}
.street-content:first-of-type {margin-top:8px}
@media(max-width:650px){
 .exit-street{width:35px;height:35px;font-size:24px}
 .wind-street .street-shell{padding-top:64px}
 .wind-street .tour-strip{margin:7px auto 11px;line-height:1.4;gap:0 12px}
}
</style>
