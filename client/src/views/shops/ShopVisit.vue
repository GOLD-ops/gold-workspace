<template>
  <section class="folio visit">
    <div class="bar">
      <div class="actions"><button class="link" @click="h.go()">‹ 名录</button>
        <span class="kicker">{{ preview?'访客预览 · 不会保存互动':'风铃街 · 0'+shop.door+' 号' }}</span>
      </div>
      <div class="actions">
        <button v-if="!preview&&shop.role" class="btn" @click="h.go('edit',shop.id)">装修</button>
        <button v-if="!preview&&shop.role==='owner'" class="btn" @click="h.go('ledger',shop.id)">店铺手账</button>
        <button v-if="!preview&&!shop.role&&!h.owner" class="btn" :aria-pressed="shop.favorite" @click="favorite">{{ shop.favorite?'★ 已收藏':'☆ 收藏小店' }}</button>
        <button v-if="preview" class="btn" @click="$emit('back')">继续装修</button>
        <button class="btn primary" @click="inside=!inside">{{ inside?'回到门前':'进店逛逛' }}</button>
      </div>
    </div>
    <div class="split">
      <div>
        <div class="scene-frame">
          <ShopScene :design="d" :inside="inside" :night="night" open :title="shop.credit?.title||d.title" @part="part"/>
        </div>
        <div class="actions scene-caption">
          <span>{{ inside?'点家具看看能做什么':'点击大门进店，点击橱窗看作品' }}</span>
          <button v-if="!preview&&h.demo&&!h.owner&&shop.id===101" class="link" @click="h.switchMode('owner','ledger',101)">体验小禾的手账 ›</button>
        </div>
      </div>
      <div class="stack details">
        <div><div class="kicker">{{ shop.owner }} 的{{templates[d.template].label}}</div><h2>{{ d.name||'未命名小店' }}</h2></div>
        <div class="actions tabs">
          <button v-for="[k,t] in tabs" :key="k" class="link" :aria-pressed="panel===k" @click="panel=k">{{t}}</button>
        </div>
        <template v-if="panel==='work'">
          <div class="work">
            <ArtSprite :art="d.art"/>
            <div><h3>{{ shop.credit?.title||d.title||'橱窗作品' }}</h3>
              <small>绘制 · {{shop.owner}}</small><small v-if="shop.credit">取名 · {{shop.credit.author}}</small>
            </div>
          </div>
          <p class="body-copy">{{d.description}}</p>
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
        <template v-else>
          <h3>{{panel==='inquiry'?'向店主咨询定制':'给店主留句话'}}</h3>
          <p class="hint">{{panel==='inquiry'?(shop.remaining?'还可接 '+shop.remaining+' 份咨询。这里只沟通需求，请勿转账或发送付款信息。':'店主暂时不接新咨询。'):'只有你和店主看得到。回信会放进来往信件。'}}</p>
          <form @submit.prevent="send(panel)">
            <textarea v-model="message" rows="5" maxlength="300" required :disabled="locked" aria-label="给店主写信" placeholder="想对店主说些什么？"></textarea>
            <button class="btn primary wide" :disabled="locked||!message.trim()||(panel==='inquiry'&&!shop.remaining)">寄给店主</button>
          </form>
        </template>
        <p v-if="preview||shop.role" class="hint">当前为{{preview?'预览':'自家店铺'}}，不能参与顾客互动。</p>
        <RouterLink v-else-if="!h.state.me" class="btn" :to="h.login">登录后参与</RouterLink>
        <button v-else-if="h.demo&&h.owner" class="link" @click="h.switchMode('visit','shop',shop.id)">切换成阿梨再参与</button>
        <p v-else-if="h.demo&&shop.id!==101" class="hint">这家示范店可试投，只有小禾的店提供完整店主体验。</p>
        <button v-if="!preview&&h.demo&&shop.id===101&&submitted&&!shop.credit" class="btn primary" @click="h.switchMode('owner','ledger',101)">切换为小禾，查看投稿</button>
        <button v-if="!preview&&shop.credit&&h.state.cards.some(c=>c.shopId===shop.id)" class="link" @click="h.go('album')">打开我的纪念册 ›</button>
      </div>
    </div>
    <div v-if="neighbors.length" class="actions more">
      <b>同门牌小店</b>
      <button v-for="s in neighbors" :key="s.id" class="btn" @click="h.go('shop',s.id)">{{s.design.name}} ›</button>
    </div>
  </section>
</template>
<script setup>
import {ref,inject,computed,watch} from 'vue'
import {useRouter} from 'vue-router'
import {templates} from './catalog'
import {useStreet} from './street'
import ShopScene from './ShopScene.vue'
import ArtSprite from './ArtSprite.vue'
const props=defineProps({shop:Object,preview:Boolean})
defineEmits(['back'])
const h=useStreet(),night=inject('night'),router=useRouter()
const d=computed(()=>props.shop.design)
const tabs=[['work','橱窗'],['message','留言簿'],['inquiry','服务铃']]
const panel=ref('work'),inside=ref(false),name=ref(''),message=ref(''),consent=ref(false)
const locked=computed(()=>props.preview||!!props.shop.role||h.owner||!h.state.me||h.pending)
const submitted=computed(()=>!props.preview&&h.state.inbox.find(m=>m.mine&&m.shopId===props.shop.id&&m.kind==='name'&&!m.stale))
const neighbors=computed(()=>!props.preview?h.directory.filter(s=>s.door===props.shop.door&&s.id!==props.shop.id):[])
watch(panel,()=>{message.value=''})
function part(key){
 if(key==='door'){inside.value=!inside.value;return}
 if(!props.preview&&key==='counter'&&props.shop.role==='owner')return h.go('ledger',props.shop.id)
 panel.value=key==='bell'||key==='counter'?'inquiry':key==='guestbook'?'message':'work'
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
.details h2{font-size:clamp(23px,3vw,31px)}
.work{display:grid;grid-template-columns:82px 1fr;gap:14px;align-items:center}
.work canvas{background:#fff8df;border:2px solid #b8784b;border-radius:7px}
.work small{display:block;color:#82563a;margin-top:4px}
.consent{display:flex;align-items:flex-start;gap:6px;font-size:13px;line-height:1.6;margin:10px 0 13px}
.consent input{margin:3px 0 0;flex:none}
.scene-caption{justify-content:space-between;color:#785435;font-weight:600;font-size:13px;margin-top:10px}
.more{margin-top:18px;border-top:1px dashed #c89861;padding-top:14px}
</style>
