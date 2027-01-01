<template>
  <section class="folio visit official-visit" :class="shop.official">
    <div class="bar">
      <div class="actions">
        <button class="link" @click="h.go()">‹ 名录</button>
        <button class="link locate" @click="h.locate(shop)">
          <img src="/town-map.svg" alt="">风铃街 0{{shop.door}} 号 · 定位
        </button>
      </div>
      <div class="actions">
        <button v-if="shop.role==='owner'" class="btn" @click="h.go('ledger',shop.id)">店铺手账</button>
        <button v-else class="btn" :aria-pressed="shop.favorite" :disabled="h.pending" @click="favorite">
          {{shop.favorite?'★ 已收藏':'☆ 收藏小店'}}
        </button>
        <button class="btn" @click="h.share(shop)">分享</button>
      </div>
    </div>
    <div class="split">
      <div class="stage">
        <template v-if="!using">
          <div class="scene-frame">
            <OfficialScene :kind="shop.official" :night="night" @use="open"/>
          </div>
          <small class="tip">点地板走动，点发光的工作台开始</small>
        </template>
        <section v-if="started" v-show="using" class="workbench">
          <div class="bar" ref="work">
            <h3 tabindex="-1" ref="title">{{shop.design.title}}</h3>
            <button class="link" @click="back">‹ 回店内</button>
          </div>
          <component :is="product.view"/>
        </section>
      </div>
      <div class="details stack">
        <div class="stamp-line"><b>楠栖镇自营</b> {{shop.design.category}} · 免费</div>
        <h2>{{shop.design.name}}</h2>
        <h3 v-if="!using">{{shop.design.title}}</h3>
        <p class="body-copy">{{shop.design.description}}</p>
        <button v-if="!using" ref="cta" class="btn primary use" @click="open">{{product.label}} ›</button>
        <div v-if="!shop.role" class="feedback">
          <button class="link" :aria-expanded="feedback" @click="feedback=!feedback">提个建议 {{feedback?'−':'＋'}}</button>
          <form v-if="feedback&&h.state.me" class="stack" @submit.prevent="send">
            <label>希望这里怎样改进？
              <textarea rows="3" maxlength="300" v-model="message" placeholder="只发给小镇运营者"></textarea>
            </label>
            <button class="btn" :disabled="!message.trim()||h.pending">提交反馈</button>
          </form>
          <div v-else-if="feedback" class="hint"><RouterLink :to="h.login">登录后反馈</RouterLink>，使用本店无需登录。</div>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup>
import {defineAsyncComponent,inject,nextTick,ref} from 'vue'
import {useRouter} from 'vue-router'
import OfficialScene from './OfficialScene.vue'
import {useStreet} from '../street'
const props=defineProps({shop:{type:Object,required:true}})
const h=useStreet(),router=useRouter(),night=inject('night')
const product={
  photo:{label:'压缩图片',view:defineAsyncComponent(()=>import('./PhotoStudio.vue'))},
  print:{label:'制作明信片',view:defineAsyncComponent(()=>import('./PrintStudio.vue'))},
  star:{label:'开始翻牌',view:defineAsyncComponent(()=>import('./FireflyGame.vue'))}
}[props.shop.official]
const using=ref(false),started=ref(false),work=ref(null),title=ref(null),cta=ref(null)
const feedback=ref(false),message=ref('')
async function open(){
  started.value=using.value=true
  await nextTick()
  title.value?.focus({preventScroll:true})
  work.value?.scrollIntoView({block:'nearest'})
}
async function back(){
  using.value=false
  await nextTick()
  cta.value?.focus({preventScroll:true})
  cta.value?.closest('.visit')?.scrollIntoView({block:'start'})
}
function favorite(){
  if(!h.state.me)return router.push(h.login)
  h.run('favorite',{shopId:props.shop.id,value:!props.shop.favorite})
}
async function send(){
  const text=message.value.trim()
  if(text&&await h.run('send',{shopId:props.shop.id,edition:props.shop.edition,kind:'message',text},'已送到店铺手账，可在来往信件查看回复')){
    message.value=''
    feedback.value=false
  }
}
</script>
<style scoped>
.official-visit {--accent:#995126;scroll-margin-top:76px}
.official-visit.print {--accent:#a7424e}
.official-visit.star {--accent:#53457c}
.stage {min-width:0}
.workbench{max-width:660px;margin:auto}
.workbench .bar{margin-bottom:11px;scroll-margin-top:60px}
.workbench h3:focus{outline:0}
.locate img{width:23px;height:23px}
.visit .locate {color:var(--tea);gap:6px}
.details{justify-content:center}
.stamp-line{display:flex;flex-wrap:wrap;gap:9px;font-weight:bold;align-items:center;color:var(--accent);font-size:14px}
.stamp-line b{border:2px solid currentColor;padding:2px 7px;background:#fff9e1;border-radius:5px;letter-spacing:.06em}
.details h2{font-size:clamp(24px,2.4vw,34px)}
.details h3{color:var(--accent)}
.details .use{min-height:49px;font-size:18px;background:var(--accent);box-shadow:inset 0 2px #ffeda252,inset 0 -4px #422a3754,0 3px var(--edge)}
.tip{display:block;text-align:center;margin-top:14px}
.feedback{border-top:1px dashed #bf8b59;padding-top:5px}
.feedback form{padding-top:8px}
@media(max-width:840px){.official-visit .stack{gap:10px}.official-visit .split{gap:12px}.official-visit .body-copy{line-height:1.55}.official-visit .tip{margin-top:8px}.details h3{display:none}.official-visit>.bar{margin-bottom:12px}}
@media(max-width:520px){.official-visit>.bar{gap:3px 8px}.official-visit>.bar .btn{font-size:13px;padding-inline:9px}.official-visit .locate{font-size:13px}.tip{font-size:12px}}
</style>
