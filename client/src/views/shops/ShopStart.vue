<template>
  <section class="folio">
    <template v-if="!pick&&h.state.studios.length">
      <div class="bar"><h2>我的小店</h2><button v-if="!h.demo" class="link" @click="h.go('join')">使用副钥匙</button></div>
      <div v-for="s in h.state.studios" :key="s.id" class="studio-row">
        <div class="scene-frame"><ShopScene :design="s.draft" :night="night" :open="s.open" compact/></div>
        <div class="stack">
          <div class="kicker">{{s.role==='owner'?'店主':'合伙人'}} · {{s.hidden?'已下架':s.open?'营业中':s.published?'已打烊':'筹备中'}}</div>
          <h2>{{s.draft.name||'未命名小店'}}</h2>
          <p v-if="s.review==='pending'">店铺正在审核。可以继续装修，待审版本不会被覆盖。</p>
          <p v-else-if="s.review==='approved'">审核通过，在装修台确认并翻牌即可发布。</p>
          <p v-else-if="s.reason">{{s.reason}}</p>
          <div class="actions">
            <button class="btn primary" @click="h.go('edit',s.id)">{{s.review==='approved'?'查看待发布版':'装修小店'}}</button>
            <button v-if="s.role==='owner'" class="btn" @click="h.go('ledger',s.id)">店铺手账</button>
            <button v-if="s.open" class="link" @click="h.go('shop',s.id)">进店看看</button>
          </div>
          <button v-if="h.demo" class="link" @click="pick=true">从选择铺面开始体验</button>
        </div>
      </div>
    </template>
    <template v-if="pick||!h.mine">
      <div class="bar"><h2>选一间喜欢的小屋</h2><span class="kicker">首店免费 · 免租金 · 无需签到</span></div>
      <p class="hint">先挑一种装修风格，经营内容由你决定。{{ h.demo?(h.mine?.unopened?'这次从筹备开始，亲手为小禾翻牌开张。':'选择后会替换小禾的演示草稿，保留原来的营业状态。'):'' }}</p>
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
import {ref,inject} from 'vue'
import {useRoute} from 'vue-router'
import {templates,floorPlan} from './catalog'
import {useStreet} from './street'
import ShopScene from './ShopScene.vue'
const h=useStreet(),night=inject('night')
const pick=ref(!!useRoute().query.open&&h.demo)
async function create(key){
  const design=floorPlan(key)
  if(h.demo)Object.assign(design,{
    garden:{name:'雨停以后',title:'一束还没有名字的花',description:'雨停以后，捧一束晴天回家。',prompt:'帮这束花取个名字吧'},
    studio:{name:'落日来信',title:'桥边暮色',description:'今天的晚霞只停了三分钟。',prompt:'给这片晚霞取个名字吧'},
    library:{name:'灯下慢读',title:'一页故事',description:'每个雨夜，街角都会出现一家会走路的小店。',prompt:'故事里的小店叫什么呢？'},
  }[key])
  const result=await h.run('create',{design})
  if(result)h.go('edit',result.studios.find(s=>s.role==='owner').id)
}
</script>
<style scoped>
.templates{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin:20px 0 10px}
.template{text-align:center}
.template h3{margin:14px 0 3px}
.template p{margin-bottom:12px}
.studio-row{display:grid;grid-template-columns:minmax(200px,38%) 1fr;gap:26px;align-items:center;border-top:2px dashed #ce985c;margin-top:18px;padding:20px 0}
@media(max-width:680px){.templates,.studio-row{grid-template-columns:1fr;gap:20px}.templates{gap:32px}}
</style>
