<template>
  <section class="folio visit" :class="{product:hasProduct}">
    <div class="bar">
      <div class="actions">
        <span v-if="preview" class="kicker">访客预览 · 不会保存互动</span>
        <template v-else>
          <button class="link" @click="h.go()">‹ 名录</button>
          <button class="link locate" @click="h.locate(shop)">
            <img src="/town-map.svg" alt="">风铃街 0{{shop.door}} 号 · 定位
          </button>
        </template>
      </div>
      <div class="actions">
        <button v-if="preview" class="btn" @click="$emit('back')">继续装修</button>
        <template v-else>
          <button v-if="shop.role" class="btn" @click="h.go('edit',shop.id)">编辑小店</button>
          <button v-if="shop.role==='owner'" class="btn" @click="h.go('ledger',shop.id)">店铺手账</button>
          <button v-if="!shop.role&&!h.owner" class="btn" :aria-pressed="shop.favorite" @click="favorite">{{ shop.favorite?'★ 已收藏':'☆ 收藏小店' }}</button>
          <button class="btn" @click="h.share(shop)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 2h8v8h-2V6l-7 7-2-2 7-7H6z" fill="currentColor"/>
            </svg>分享
          </button>
        </template>
      </div>
    </div>
    <div class="split">
      <div class="scenery">
        <div class="scene-frame">
          <ShopScene :design="d" :inside="inside" :night="night" open :title="shop.credit?.title||d.title" @part="part"/>
        </div>
        <div class="actions scene-caption">
          <button class="link" @click="inside=!inside">{{ inside?'‹ 回到门前':'进店逛逛 ›' }}</button>
          <button v-if="!preview&&h.demo&&!h.owner&&shop.id===101" class="link" @click="h.switchMode('owner','ledger',101)">体验小禾的手账 ›</button>
          <span v-else>{{ inside?'点选家具，探索小店':'点击大门进店，点击橱窗看作品' }}</span>
        </div>
      </div>
      <div class="stack details" ref="details">
        <template v-if="hasProduct">
          <div class="identity">
            <ArtSprite :art="d.art"/>
            <div>
              <div class="kicker">{{d.name||'未命名小店'}} · {{shop.owner}}</div>
              <h2>{{d.title||'未命名产品'}}</h2>
            </div>
          </div>
          <p class="body-copy" v-if="d.description">{{d.description}}</p>
          <div class="meta">
            <b>{{d.pricing}}</b><span>{{d.category}}</span><span v-if="url">{{local?'站内工具':'外部网站'}}</span>
          </div>
          <div v-if="url" class="launch-block">
            <a class="btn launch wide" :href="url.href" target="_blank" rel="noopener noreferrer nofollow ugc" aria-describedby="shop-destination">
              立即使用
              <svg width="19" height="19" viewBox="0 0 16 16" aria-hidden="true">
                <path fill="currentColor" d="M1 3h5v2H3v8h8v-3h2v5H1zm7-2h7v7h-2V5l-6 6-2-2 6-6H8z"/>
              </svg>
            </a>
            <small id="shop-destination">在新标签页打开 <bdi>{{url.host}}</bdi></small>
          </div>
          <p v-else class="warning">产品链接无效，暂时无法打开。</p>
        </template>
        <div v-else>
          <div class="kicker">{{ shop.owner }} 的{{templates[d.template].label}}</div>
          <h2>{{ d.name||'未命名小店' }}</h2>
        </div>
        <div class="actions tabs">
          <button v-for="[k,t] in tabs" :key="k" :class="hasProduct?'btn':'link'" :aria-pressed="panel===k" @click="select(hasProduct&&panel===k?'about':k)">{{t}}</button>
        </div>
        <template v-if="panel==='work'">
          <div class="work" v-if="!hasProduct||shop.credit">
            <ArtSprite :art="d.art"/>
            <div><h3>{{ shop.credit?.title||d.title||'橱窗作品' }}</h3>
              <small>绘制 · {{shop.owner}}</small><small v-if="shop.credit">取名 · {{shop.credit.author}}</small>
            </div>
          </div>
          <p v-if="!hasProduct" class="body-copy">{{d.description}}</p>
          <p v-if="shop.credit" class="kicker">共创已完成 · 纪念明信片已寄出</p>
          <template v-else-if="d.activity!=='none'">
            <strong>{{d.prompt}}</strong>
            <template v-if="d.activity==='vote'">
              <button v-for="(option,i) in d.options" :key="i" class="btn choice" :aria-pressed="shop.myVote===i" :disabled="locked||shop.myVote!=null" @click="vote(i)">
                {{shop.myVote===i?'✓ ':''}}{{ option }} · {{shop.votes[i]}} 票
              </button>
            </template>
            <p v-else-if="submitted" class="hint">已送达「{{submitted.text}}」，等待店主采纳。</p>
            <form v-else @submit.prevent="send('name')">
              <input v-model="name" placeholder="例如，借一点晴" aria-label="作品取名" required maxlength="24" :disabled="locked">
              <label class="consent"><input v-model="consent" type="checkbox" :disabled="locked"> 采纳后，允许公开这个名字和我的居民昵称</label>
              <button class="btn primary wide" :disabled="locked||!consent||!name.trim()">送出名字</button>
            </form>
          </template>
        </template>
        <template v-else-if="panel!=='about'">
          <p class="hint">{{panel==='inquiry'?(shop.remaining?'还可接 '+shop.remaining+' 份咨询。这里只沟通需求，请勿转账或发送付款信息。':'店主暂时不接新咨询。'):'仅你和店主可见。可在「来往信件」查看回复。'}}</p>
          <form v-if="h.state.me" @submit.prevent="send(panel)">
            <textarea v-model="message" rows="3" maxlength="300" required :disabled="locked" :aria-label="feedback?'产品反馈':'给店主写信'" :placeholder="feedback?'哪里不顺手？你期待增加什么功能？':'想对店主说些什么？'"></textarea>
            <button class="btn primary wide" :disabled="locked||!message.trim()||(panel==='inquiry'&&!shop.remaining)">{{feedback?'提交反馈':'寄给店主'}}</button>
          </form>
        </template>
        <template v-if="panel!=='about'">
          <p v-if="preview||shop.role" class="hint">当前为{{preview?'预览':'自家店铺'}}，不能参与顾客互动。</p>
          <RouterLink v-else-if="!h.state.me" class="btn" :to="h.login">登录后参与</RouterLink>
          <button v-else-if="h.demo&&h.owner" class="link" @click="h.switchMode('visit','shop',shop.id)">切换成阿梨再参与</button>
          <p v-else-if="h.demo&&shop.id!==101" class="hint">本机演示，互动不会发送给实际开发者。</p>
        </template>
        <button v-if="!preview&&h.demo&&shop.id===101&&submitted&&!shop.credit" class="btn primary" @click="h.switchMode('owner','ledger',101)">切换为小禾，查看投稿</button>
        <button v-if="!preview&&shop.credit&&h.state.cards.some(c=>c.shopId===shop.id)" class="link" @click="h.go('album')">打开我的纪念册 ›</button>
      </div>
    </div>
  </section>
</template>
<script setup>
import {ref,inject,computed,watch,nextTick} from 'vue'
import {useRouter} from 'vue-router'
import {productURL,templates} from './catalog'
import {useStreet} from './street'
import ShopScene from './ShopScene.vue'
import ArtSprite from './ArtSprite.vue'
const props=defineProps({shop:Object,preview:Boolean})
defineEmits(['back'])
const h=useStreet(),night=inject('night'),router=useRouter()
const d=computed(()=>props.shop.design)
const hasProduct=computed(()=>!!d.value.url?.trim())
const url=computed(()=>productURL(d.value.url))
const local=computed(()=>url.value?.origin===window.location.origin||url.value?.origin==='https://goldsm.site')
const tabs=computed(()=>{
  if(!hasProduct.value)return [['work','橱窗'],['message','留言簿'],['inquiry','服务铃']]
  const list=[['message','反馈'],['inquiry','咨询']]
  if(d.value.activity!=='none'||props.shop.credit)list.push(['work','共创'])
  return list
})
const panel=ref(hasProduct.value?'about':'work'),inside=ref(hasProduct.value)
const details=ref(null)
const name=ref(''),message=ref(''),consent=ref(false)
const feedback=computed(()=>hasProduct.value&&panel.value==='message')
const locked=computed(()=>props.preview||!!props.shop.role||h.owner||!h.state.me||h.pending)
const submitted=computed(()=>!props.preview&&h.state.inbox.find(m=>m.mine&&m.shopId===props.shop.id&&m.kind==='name'&&!m.stale))
watch(panel,()=>{message.value=''})
function select(key){
 panel.value=key
 nextTick(()=>details.value?.scrollIntoView({block:'nearest'}))
}
function part(key){
 if(key==='door'){inside.value=!inside.value;return}
 if(!props.preview&&key==='counter'&&props.shop.role==='owner')return h.go('ledger',props.shop.id)
 if(key==='bell'||key==='counter')select('inquiry')
 else if(key==='guestbook')select('message')
 else if(key==='board'&&d.value.activity!=='none')select('work')
 else select(hasProduct.value?'about':'work')
}
const action=(key,params,note)=>h.run(key,{shopId:props.shop.id,edition:props.shop.edition,...params},note)
function favorite(){return h.state.me?action('favorite',{value:!props.shop.favorite}):router.push(h.login)}
function vote(option){return action('vote',{option},'投票成功')}
async function send(kind){
 const text=(kind==='name'?name:message).value.trim()
 if(!text||locked.value)return
 const result=await action('send',{kind,text,consent:consent.value},'已送到店主的手账')
 if(result)message.value=name.value=''
}
</script>
<style scoped>
.visit .locate{gap:6px;color:var(--tea)}
.locate img{width:23px;height:23px}
.details h2{font-size:clamp(23px,3vw,31px)}
.details{scroll-margin-top:64px}
.work,.identity{display:grid;grid-template-columns:82px minmax(0,1fr);gap:14px;align-items:center}
.work canvas,.identity canvas{background:#fff8df;border:2px solid #b8784b;border-radius:7px}
.work small{display:block;color:#82563a;margin-top:4px}
.consent{display:flex;align-items:flex-start;gap:6px;font-size:13px;line-height:1.6;margin:10px 0 13px}
.consent input{margin:3px 0 0;flex:none}
.scene-caption{justify-content:space-between;color:#785435;font-weight:600;font-size:13px;margin-top:9px}
.identity{grid-template-columns:62px minmax(0,1fr)}
.identity canvas{box-shadow:0 3px #d39e65}
.identity h2{margin-top:3px}
.product .details{justify-content:center}
.product .meta{display:flex;gap:5px 15px;align-items:center;flex-wrap:wrap;font-size:14px;color:#795239;font-weight:700}
.meta b{background:#d0e7c1;color:#234e3d;padding:3px 10px;box-shadow:inset 0 -2px #4775492e;border-radius:4px}
.product .btn.launch{font-size:19px;min-height:52px;gap:12px;background:var(--honey);box-shadow:inset 0 3px #fff2bc,inset 0 -4px #d8883b,0 3px var(--edge)}
.launch-block{text-align:center}
.launch-block small{display:block;margin-top:11px;line-height:1.5}
.launch-block bdi{font-weight:700;color:var(--tea)}
.product .tabs{border-bottom:0;border-top:1px dashed #c99559;padding:16px 0 0;gap:12px}
.product .tabs .btn{flex:1}
@media(min-width:841px){
  .product .split{grid-template-columns:minmax(0,1.5fr) minmax(345px,1fr)}
}
@media(max-width:840px){
  .product .scenery{width:min(100%,465px);margin-inline:auto}
}
@media(max-width:600px){
  .identity{grid-template-columns:46px minmax(0,1fr);gap:10px}
  .product .btn.launch{min-height:44px;font-size:17px}
  .visit .bar{margin-bottom:11px}
}
</style>
