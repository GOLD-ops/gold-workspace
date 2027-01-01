<template>
  <section class="folio">
    <template v-if="!pick&&h.state.studios.length">
      <div class="bar">
        <h2>我的小店</h2>
        <div v-if="!h.demo" class="actions">
          <button class="link" @click="h.go('join')">使用副钥匙</button>
          <button class="btn primary" @click="h.go('start',null,{new:1,open:1})">{{h.mine?'再开一家店':'创建自己的店'}}</button>
        </div>
      </div>
      <div v-for="s in h.state.studios" :key="s.id" class="studio-row">
        <div class="scene-frame"><OfficialScene v-if="s.official" :kind="s.official" :night="night" compact/><ShopScene v-else :design="s.draft" :night="night" :open="s.open" compact/></div>
        <div class="stack">
          <div class="kicker">{{s.official?'官方自营':s.role==='owner'?'店主':'合伙人'}} · {{s.hidden?'已下架':s.open?'营业中':s.published?'已打烊':'筹备中'}}</div>
          <h2>{{s.draft.name||'未命名小店'}}</h2>
          <p v-if="s.draft.title">{{s.draft.title}}</p>
          <small v-if="s.door&&!s.hidden">风铃街 0{{s.door}} 号</small>
          <p v-if="s.review==='pending'">店铺正在审核。可以继续装修，待审版本不会被覆盖。</p>
          <p v-else-if="s.review==='approved'">审核通过，在装修台确认并翻牌即可发布。</p>
          <p v-else-if="s.reason">{{s.reason}}</p>
          <div class="actions">
            <button v-if="!s.official" class="btn primary" @click="h.go('edit',s.id)">{{s.review==='approved'?'查看待发布版':'编辑小店'}}</button>
            <button v-if="s.role==='owner'" class="btn" @click="h.go('ledger',s.id)">店铺手账</button>
            <button v-if="s.open" class="link" @click="h.go('shop',s.id)">进店看看</button>
          </div>
          <button v-if="h.demo" class="link" @click="h.go('start',null,{open:1})">从选择铺面开始体验</button>
        </div>
      </div>
    </template>
    <template v-if="pick||!h.state.studios.length">
      <div class="bar">
        <h2>为你的产品选一间小屋</h2>
        <button v-if="h.state.studios.length" class="link" @click="h.go('start')">返回我的小店</button>
        <span v-else class="kicker">免费开店 · 免租金 · 无需签到</span>
      </div>
      <p class="hint">选好铺面，填入产品链接和简介就能送审。也可以只展示作品，装修随时能改。{{ h.demo?(h.mine?.unopened?'这次从筹备开始，亲手为小禾翻牌开张。':'选择后会替换小禾的演示草稿，保留原来的营业状态。'):'' }}</p>
      <div class="templates">
        <div v-for="(t,key) in templates" :key="key" class="template">
          <div class="scene-frame"><ShopScene :design="{...floorPlan(key),name:t.label}" compact :night="night"/></div>
          <h3>{{t.label}}</h3><p>{{t.mood}}</p>
          <button class="btn primary" :disabled="h.pending" @click="create(key)">选{{t.label}}</button>
        </div>
      </div>
      <div v-if="h.demo" class="actions end"><RouterLink to="/login?redirect=/street?open=1" class="link">登录后筹备自己的店</RouterLink></div>
    </template>
  </section>
</template>
<script setup>
import {inject} from 'vue'
import {useRoute} from 'vue-router'
import {templates,floorPlan} from './catalog'
import {useStreet} from './street'
import {sampleProduct} from './tour'
import ShopScene from './ShopScene.vue'
import OfficialScene from './official/OfficialScene.vue'
const h=useStreet(),night=inject('night')
const route=useRoute()
const pick=h.demo ? !!route.query.open : route.query.new==='1'
async function create(key){
  const design=h.demo?sampleProduct(key):floorPlan(key)
  const result=await h.run('create',{design})
  if(!result)return
  const id=h.demo?101:result.createdShopId
  if(id)return h.go('edit',id)
  // Older API instances might still be serving traffic during a deployment.
  h.go('start')
}
</script>
<style scoped>
.templates{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin:20px 0 10px}
.template{text-align:center}
.template h3{margin:14px 0 3px}
.template p{margin-bottom:12px}
.studio-row{display:grid;grid-template-columns:minmax(200px,32%) minmax(0,1fr);gap:26px;align-items:center;border-top:2px dashed #ce985c;margin-top:18px;padding:20px 0}
@media(max-width:680px){.templates,.studio-row{grid-template-columns:1fr;gap:20px}.templates{gap:32px}}
</style>
