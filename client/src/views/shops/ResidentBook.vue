<template>
  <section class="folio resident-book">
    <template v-if="h.page==='album'">
      <div class="bar"><h2>我的纪念册</h2><span>共 {{ h.state.cards.length }} 张</span></div>
      <div v-if="h.state.cards.length" class="album">
        <article v-for="card in h.state.cards" :key="card.id" class="postcard">
          <div class="postmark" aria-hidden="true">风铃街<br>共创</div>
          <div class="stamp"><ArtSprite :art="card.art"/></div>
          <div class="lettering">
            <small>楠栖镇 · {{ card.shopName }}</small>
            <h3>《{{ card.title }}》</h3>
            <p>店主　<b>{{ card.owner }}</b></p>
            <p>取名　<b>{{ card.author }}</b></p>
          </div>
          <div class="actions">
            <button v-if="openShops.has(card.shopId)" class="link" @click="h.go('shop',card.shopId)">回店看看</button>
            <small v-else>小店暂未营业，明信片已留存</small>
          </div>
        </article>
      </div>
      <div v-else class="empty">
        <img src="/books.svg" alt="">
        <h3>第一张明信片，等你来署名</h3>
        <p>去小店给作品取名。店主采纳后，印着你们名字的明信片就会寄到这里。</p>
        <button class="btn primary" @click="h.go()">找一家小店</button>
      </div>
    </template>

    <template v-else-if="h.page==='mail'">
      <div class="bar"><h2>我的信箱</h2><span>寄出的信与店主的回信</span></div>
      <article v-for="m in sent" :key="m.id" class="letter">
        <div class="bar">
          <h3>寄给 {{ openShops.get(m.shopId)?.design.name || '暂未营业的小店' }}</h3>
          <small>{{ kinds[m.kind] }} · {{ date.format(new Date(m.createdAt)) }}</small>
        </div>
        <p class="writing">{{ m.text }}</p>
        <blockquote v-if="m.reply"><b>店主回信</b><p class="writing">{{ m.reply }}</p></blockquote>
        <div class="actions">
          <button v-if="m.accepted" class="link" @click="h.go('album')">已采纳 · 查看明信片</button>
          <small v-else-if="m.stale">本期征名已结束</small>
          <small v-else-if="!m.reply">已送达</small>
          <button v-if="openShops.has(m.shopId)" class="link" @click="h.go('shop',m.shopId)">再去逛逛</button>
        </div>
      </article>
      <div v-if="!sent.length" class="empty">
        <img src="/scroll.svg" alt="">
        <h3>还没寄出过信</h3>
        <p>在小店里提交反馈、留言或咨询后，可以在这里读到店主的回信。</p>
        <button class="btn primary" @click="h.go()">去逛小店</button>
      </div>
    </template>

    <template v-else-if="h.page==='join'">
      <form class="key-form" @submit.prevent="join">
        <svg class="key" viewBox="0 0 30 16" aria-hidden="true" shape-rendering="crispEdges">
          <path fill="#592d37" d="M4 1h8v2h2v3h15v7h-4v-2h-2v3h-5v-3h-4v2h-2v2H4v-2H2v-2H1V5h1V3h2z"/>
          <path fill="#e79740" d="M5 2h6v2h2v3h15v5h-2V9h-5v4h-2V9h-6v3h-2v2H5v-2H3V4h2z"/>
          <path fill="#ffdc65" d="M5 2h6v2h2v3h15v2H12v2h-2v1H5v-2H3V4h2z"/>
          <path fill="#78412d" d="M6 5h4v5H6z"/><path fill="#fff4c8" d="M6 6h3v3H6zM4 4h2v1H4zM5 3h5v1H5z"/>
        </svg>
        <h2>接过副钥匙</h2>
        <template v-if="!h.demo">
          <p>请向店主索取店铺编号和合伙码。合伙码生成后 24 小时内有效，只能用一次。</p>
          <label>店铺编号<input v-model.trim="shopNumber" type="text" inputmode="numeric" required
            pattern="[1-9][0-9]*" maxlength="16" placeholder="店主提供的编号"></label>
          <label>合伙码<input v-model.trim="code" class="code" autocomplete="off" spellcheck="false"
            required pattern="[0-9a-fA-F]{16}" maxlength="16" placeholder="16 位合伙码"></label>
          <p class="permission">加入后可和店主一起装修、修改草稿。发布、打烊和处理来信仍由店主负责。</p>
          <div class="actions"><button class="btn primary" :disabled="h.pending">加入小店</button></div>
        </template>
        <template v-else>
          <p>请到居民街区，使用店主交给你的合伙码。</p>
          <div class="actions"><button type="button" class="btn" @click="h.switchMode('off','join')">去居民街区</button></div>
        </template>
      </form>
    </template>

    <template v-else-if="h.page==='admin' && h.state.me?.admin">
      <h2>店铺审核</h2>
      <p>审核通过后，由店主决定何时发布。退回或下架时，请写明需要修改的地方。</p>
      <section v-for="list in queues" :key="list.action" class="queue">
        <h3>{{ list.heading }} · {{ list.rows.length }}</h3>
        <article v-for="row in list.rows" :key="row.shopId" class="entry">
          <div class="preview" v-if="list.action==='review'">
            <ShopScene :design="row.design" :night="night" :inside="inside[row.shopId]" open compact/>
            <button class="link" @click="inside[row.shopId]=!inside[row.shopId]">{{inside[row.shopId]?'预览门面':'预览室内'}}</button>
          </div>
          <div class="details">
            <h4>{{ row.design.name }}　<small>店主 {{ row.owner }}</small></h4>
            <ProductDestination :design="row.design"/>
            <template v-if="list.action==='review'">
              <p>送审第 {{ row.revision }} 版 · 《{{ row.design.title }}》</p>
              <p v-if="row.design.description" class="writing">{{ row.design.description }}</p>
              <p v-if="row.design.activity!=='none'">{{ row.design.activity==='vote'?'投票':'征名' }} · {{ row.design.prompt }}</p>
              <ol v-if="row.design.activity==='vote'"><li v-for="option in row.design.options" :key="option">{{ option }}</li></ol>
            </template>
            <form v-if="decision?.action===list.action && decision.row.shopId===row.shopId" @submit.prevent="submitDecision">
              <label>{{ list.reason }}原因<textarea v-model="decision.reason" rows="2" maxlength="200" required
                placeholder="写给店主，最多 200 字"></textarea></label>
              <p v-if="list.action==='hide'">确认后立即停止展示，并撤回送审版本。重新开张前需再送审。</p>
              <div class="actions">
                <button class="btn" type="button" :disabled="h.pending" @click="decision=null">取消</button>
                <button class="btn caution" :disabled="h.pending || !decision.reason.trim()">确认{{ list.reason }}</button>
              </div>
            </form>
            <div v-else class="actions">
              <button v-if="list.action==='review'" class="btn primary" :disabled="h.pending || !!decision || !!row.design.url&&!productURL(row.design.url)"
                @click="approve(row)">通过审核</button>
              <button v-else class="link" @click="h.go('shop',row.shopId)">查看营业中的店铺</button>
              <button class="btn" :disabled="h.pending || !!decision" @click="decision={row,action:list.action,reason:''}">{{ list.reason }}</button>
            </div>
          </div>
        </article>
        <p v-if="!list.rows.length">{{ list.action==='review'?'没有待审核的店铺。':'还没有营业中的店铺。' }}</p>
      </section>
    </template>
  </section>
</template>

<script setup>
import { computed, inject, reactive, ref } from 'vue'
import { useStreet } from './street'
import ArtSprite from './ArtSprite.vue'
import ShopScene from './ShopScene.vue'
import ProductDestination from './ProductDestination.vue'
import {productURL} from './catalog'

const h=useStreet(), night=inject('night')
const openShops=computed(()=>new Map(h.state.shops.map(s=>[s.id,s])))
const sent=computed(()=>h.state.inbox.filter(m=>m.mine))
const kinds={name:'取名投稿',message:'反馈与留言',inquiry:'咨询'}
const date=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short'})

const shopNumber=ref(''),code=ref('')
async function join(){
  const shopId=Number(shopNumber.value)
  if(!Number.isSafeInteger(shopId)||shopId<1)return h.toast('请填写正确的店铺编号')
  const result=await h.run('join',{shopId,code:code.value.toUpperCase()},'已加入小店，可以一起装修了')
  if(result && h.page==='join')h.go('edit',shopId)
}

const inside=reactive({}),decision=ref(null)
const queues=computed(()=>[
  {action:'review',heading:'待审核',reason:'退回',rows:h.state.reviews},
  {action:'hide',heading:'营业中',reason:'下架',rows:h.state.shops.filter(s=>!s.official).map(s=>({...s,shopId:s.id}))}
])
function approve({shopId,revision}){
  return h.run('review',{shopId,revision,approve:true},'审核通过，等待店主发布')
}
async function submitDecision(){
  const {action,row,reason}=decision.value
  const args={shopId:row.shopId,reason:reason.trim()}
  if(action==='review')Object.assign(args,{revision:row.revision,approve:false})
  const updated=await h.run(action,args,action==='review'?'已退回给店主修改':'小店已下架')
  if(updated)decision.value=null
}
</script>

<style scoped>
.resident-book { overflow-wrap:anywhere }
.resident-book p { margin:.5em 0; line-height:1.7 }
.resident-book small,.resident-book .bar>span { color:#7b503f; font-size:14px }
.resident-book .writing { white-space:pre-wrap }
.resident-book .actions { margin-top:12px }
.album { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr)); gap:20px; margin-top:20px }
.postcard {
  display:grid; grid-template-columns:clamp(68px,10vw,110px) minmax(0,1fr); align-items:center;
  column-gap:clamp(16px,2.5vw,30px); position:relative; width:100%; max-width:570px; margin:auto;
  padding:clamp(16px,3.5vw,34px) clamp(12px,3vw,30px) 12px;
  border:6px solid transparent; background:linear-gradient(160deg,#fffdf0,#ffedbf) padding-box,
    repeating-linear-gradient(-50deg,#be5249 0 12px,#fff4d9 12px 23px,#347976 23px 35px,#fff4d9 35px 46px) border-box;
  outline:1px solid #b28356; box-shadow:0 4px 0 #b78752,0 8px 12px #6f402128;
}
.stamp {
  position:relative; padding:10%; background:#b5dbbb; border:5px dotted #fffcec;
  outline:1px dashed #a18456; box-shadow:inset 0 0 0 2px #4b7365,0 2px 4px #68442745;
}
.postmark {
  position:absolute; top:10px; left:9px; z-index:1; transform:rotate(-16deg);
  display:grid; place-content:center; width:54px; height:54px; border:4px double currentColor;
  border-radius:50%; color:#9f4235; opacity:.84; font-size:11px; font-weight:900; text-align:center; line-height:1.25;
}
.lettering { padding-left:clamp(10px,2vw,22px); border-left:1px dashed #af8558 }
.lettering h3 { margin:10px 0; line-height:1.5 }
.lettering p { margin:0; font-size:14px; line-height:2; color:#764432; border-bottom:1px solid #70422533 }
.lettering b { color:#362338 }
.postcard .actions { grid-column:1/-1; justify-content:flex-end; min-height:36px }
.letter,.queue { border-top:2px dashed #cc9a69; margin-top:20px; padding:18px 0 0 }
.letter h3,.entry h4 { font-size:18px; margin:0 }
.letter blockquote { margin:14px 0 0; padding:12px 16px; border-left:4px solid #488164; background:#47816514; color:#285344 }
.letter blockquote p { margin-bottom:0 }
.key-form { max-width:440px; margin:0 auto; padding:10px 0 }
.key-form h2,.key-form .permission { text-align:center }
.key { width:80px; display:block; margin:4px auto 16px; transform:rotate(-18deg); filter:drop-shadow(0 3px #d09350) }
.resident-book label { display:grid; gap:6px; margin:16px 0; font-weight:700 }
.resident-book input,.resident-book textarea { width:100%; min-width:0; font-weight:400 }
.key-form .code { text-transform:uppercase; letter-spacing:.09em }
.key-form .permission { font-size:14px; color:#76513f }
.key-form .actions { justify-content:center; margin:20px 0 5px }
.queue h3 { margin:0 0 14px; color:#7d4a35 }
.entry { display:flex; gap:20px; align-items:flex-start; padding:14px 0 }
.entry+.entry { border-top:1px solid #d6ab79 }
.preview { width:min(33%,280px); text-align:center }
.preview :deep(.shop-scene) { border:2px solid var(--edge); border-radius:5px }
.details { flex:1; min-width:0 }
.details ol { margin:0; padding-left:1.6em }
.details .btn.caution { background:#9b3930; color:#fff5d9 }
@media (max-width:620px) {
  .entry { flex-direction:column; gap:10px }
  .details { width:100% }
  .preview { width:min(100%,320px); align-self:center }
  .postmark { font-size:9px; width:44px; height:44px; top:6px; left:4px }
  .postcard { padding-top:28px }
  .lettering h3 { font-size:17px }
}
</style>
