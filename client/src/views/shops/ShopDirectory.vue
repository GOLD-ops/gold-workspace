<template>
  <section class="folio catalog">
    <div class="bar">
      <h2>{{ filter==='market'?(h.market.weekend?'周末主题集市':'溪畔集市'):filter==='official'?'官方自营':'沿街小店' }}</h2>
      <div class="actions">
        <button v-for="[key,title] in filters" :key="key" class="link" :aria-pressed="filter===key" @click="filter=key">{{ title }}</button>
      </div>
      <input v-model.trim="term" type="search" aria-label="查找店铺" placeholder="搜索产品、店名或门牌" maxlength="40">
      <button class="btn primary" @click="start">{{ h.mine?'打理小店':'我也想开店' }}</button>
    </div>
    <p v-if="h.demo&&filter==='all'" class="demo-note">想试用图片压缩或手绘白板？选「产品」就能找到。点「地图定位」到门口，或选「步行」沿路逛过去。</p>
    <p v-if="filter==='market'" class="hint">{{ h.market.weekend?'本期主题 · '+h.market.theme+'。':'周末主题 · '+h.market.theme+'。' }}五个摊位按整点轮换，所有营业店铺都有机会。</p>
    <div v-if="visible.length" class="shop-grid" :class="{curated:filter==='official'}">
      <article v-for="s in visible" :key="s.id">
        <button class="front" @click="h.go('shop',s.id)">
          <OfficialScene v-if="s.official" :kind="s.official" :night="night" compact/>
          <ShopScene v-else :design="s.design" :night="night" open compact/>
          <span class="door-id">{{ filter==='market'?'摊位 '+(h.market.picks.indexOf(s)+1):'0'+s.door+' 号' }}</span>
          <span v-if="s.official" class="owned">官方自营</span>
          <span class="caption"><strong>{{s.design.name}}</strong><small>{{ s.official||s.design.url?s.design.category+' · '+s.design.pricing:s.owner+' · 作品展' }}</small>
            <span class="feature">{{ s.official||s.design.url?s.design.title:s.credit?.title||s.design.title }}</span>
          </span>
        </button>
        <div class="shop-links">
          <button class="link find" :aria-label="'地图定位 · '+s.design.name" @click="h.locate(s)">地图定位</button>
          <button class="link walk" :aria-label="'步行到店 · '+s.design.name" @click="h.locate(s,true)">步行</button>
          <button v-if="s.official&&s.role" class="link" @click="h.go('ledger',s.id)">手账</button>
          <button v-else-if="s.role" class="link" @click="h.go('edit',s.id)">装修</button>
          <button v-else-if="h.demo&&h.owner" class="link" @click="h.go('shop',s.id)">看看</button>
          <button v-else class="link" :aria-label="(s.favorite?'取消收藏':'收藏')+s.design.name" :aria-pressed="s.favorite" @click="favorite(s)">{{s.favorite?'★ 已收藏':'☆ 收藏'}}</button>
        </div>
      </article>
    </div>
    <div v-else class="empty">
      <img src="/lanes/stall.svg" alt=""><h3>{{ term?'没有匹配的小店':filter==='favorites'?'还没有收藏营业中的小店':filter==='official'?'自营店暂时歇业':filter==='products'?'还没有上架产品':'等第一位店主翻开木牌' }}</h3>
      <button v-if="term||filter!=='all'" class="link" @click="term='';filter='all'">查看全部店铺</button>
      <button v-else class="btn" @click="h.switchMode('visit','shop',105)">逛示范工具店</button>
    </div>
    <div v-if="h.demo" class="actions reset-row"><button class="link" @click="reset">重新体验示范街</button></div>
  </section>
</template>
<script setup>
import {ref,computed,inject} from 'vue'
import {useRouter} from 'vue-router'
import {useStreet} from './street'
import {resetTour} from './tour'
import ShopScene from './ShopScene.vue'
import OfficialScene from './official/OfficialScene.vue'
const h=useStreet(),night=inject('night'),router=useRouter()
const term=ref(''),filter=ref(['official','market'].includes(h.page)?h.page:'all')
const filters=[['all','全部'],...(!h.demo?[['official','自营']]:[]),['products','产品'],['favorites','收藏'],['market','溪畔集市']]
const visible=computed(()=>(filter.value==='market'?h.market.picks:[...h.directory].sort((a,b)=>a.door-b.door)).filter(s=>
 (filter.value!=='favorites'||s.favorite)&&(filter.value!=='products'||s.design.url||s.official)&&
 (filter.value!=='official'||s.official)&&
 [s.design.name,s.design.title,s.design.category,s.owner,'0'+s.door+'号'].some(t=>t?.toLowerCase().includes(term.value.toLowerCase()))))
function start(){
  if(h.demo&&!h.owner)return h.switchMode('off','start',null,{open:1})
  return h.go('start')
}
function reset(){
  if(window.confirm('清除此浏览器中的示范店铺修改、信件和纪念卡？居民街区不受影响。')){
    resetTour()
    h.load()
  }
}
function favorite(s){
 if(!h.state.me)return router.push(h.login)
 if(s.role)return h.toast('自己的店可以在「我的小店」找到')
 return h.run('favorite',{shopId:s.id,value:!s.favorite})
}
</script>
<style scoped>
.catalog .bar { padding-bottom:18px;border-bottom:2px dashed #ce955f }
.catalog input {width:200px;min-width:0}
.shop-grid {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:19px;margin-top:20px}
.shop-grid article {min-width:0;background:#fffbeb;border:2px solid var(--edge);border-radius:8px;box-shadow:0 4px #ae6f41;overflow:hidden;transition:translate .15s}
.shop-grid article:focus-within,.shop-grid article:hover{translate:0 -3px}
.front{display:block;width:100%;padding:0;position:relative;overflow:hidden;border:0;background:none;font:inherit;color:inherit;cursor:pointer}
.front :deep(canvas){display:block}
.door-id{position:absolute;top:7px;left:7px;line-height:1.5;background:#442636de;color:#fff3d5;padding:2px 7px;border-radius:5px;font-size:12px;font-weight:bold}
.owned{position:absolute;right:7px;top:7px;color:#fff6d0;background:#23604f;border:1px solid #fbe3a8;box-shadow:0 2px #402536;border-radius:5px;padding:1px 5px;font-weight:800;font-size:12px}
.caption{display:grid;text-align:left;padding:10px 13px 8px;gap:4px;border-top:2px solid var(--edge)}
.caption strong{font-size:17px;overflow-wrap:anywhere}
.caption small{font-weight:bold;color:#815237}
.feature{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:13px;color:var(--tea)}
.reset-row{justify-content:center;margin-top:14px;font-size:13px}
.shop-links{border-top:1px dashed #dcac6d;display:flex;justify-content:space-between;padding:2px 11px;align-items:center;font-size:14px}
.shop-links .link{font-size:13px;padding-inline:3px}
.shop-links .find{color:#226452;font-weight:800}
.demo-note{color:#75482d;font-size:14px;line-height:1.6}
@media(max-width:520px){.shop-links{display:grid;grid-template-columns:1fr 1fr}.shop-links .find{grid-column:span 2;border-bottom:1px dashed #d4ac7c}.shop-links .link{justify-content:center;font-size:12px}}
@media(max-width:980px){.shop-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:750px){.shop-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:15px 9px}.catalog input{flex:1 1 130px}.caption{padding:7px}.caption strong{font-size:15px}.caption small,.shop-links,.shop-links button{font-size:12px}.shop-links{padding:1px 6px}.catalog h2{font-size:18px}}
@media(max-width:355px){.shop-grid{grid-template-columns:1fr}}
@media(min-width:751px){.shop-grid.curated{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:750px){
 .shop-grid.curated{grid-template-columns:1fr;gap:12px}
 .curated .front{display:grid;grid-template-columns:minmax(0,50%) minmax(0,1fr);align-items:center;background:#fff5d9}
 .curated .caption{border-top:0;padding:6px 8px;gap:3px}
 .curated .feature{white-space:normal;line-height:1.4}
 .curated .door-id{left:3px;top:3px;font-size:11px;padding:0 3px}
 .curated .owned{position:absolute;clip-path:inset(50%)}
 .curated .shop-links{display:flex;padding:0 12px}
 .curated .shop-links .find{border:0}
}
</style>
