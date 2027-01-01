<template>
  <section class="folio ledger">
    <div class="bar">
      <h2>{{ studio.draft.name || '我的小店' }} · 手账</h2>
      <div class="actions">
        <button class="link" @click="h.go('start')">我的小店</button>
        <button v-if="!studio.official" class="btn" @click="h.go('edit',studio.id)">编辑小店</button>
        <button v-if="studio.open" class="btn" @click="h.go('shop',studio.id)">查看橱窗</button>
      </div>
    </div>
    <nav class="actions tabs">
      <button v-for="(label,key) in pages" :key="key" class="link" :aria-pressed="page===key" @click="page=key">{{label}}</button>
    </nav>
    <div v-if="page==='inbox'" class="journal">
      <aside>
        <h3>来信 · {{letters.length}}</h3>
        <button v-for="m in letters" :key="m.id" class="letter" :aria-pressed="chosen?.id===m.id" @click="select(m)">
          <span>{{m.author}} · {{kinds[m.kind]}} <small>{{m.accepted?'已采纳':m.reply?'已回信':m.stale?'已结束':''}}</small></span>
          <strong>{{m.text}}</strong>
        </button>
        <p v-if="!letters.length" class="hint">还没有来信。客人的产品反馈、留言和咨询会送到这里。</p>
      </aside>
      <article v-if="chosen" class="stack">
        <span class="kicker">{{chosen.author}} 的{{kinds[chosen.kind]}}</span>
        <p class="body-copy">{{chosen.text}}</p>
        <template v-if="chosen.kind==='name'&&!chosen.stale&&live">
          <small>{{ chosen.accepted?'橱窗已更新 · 明信片已寄出':'采纳后，橱窗将这样展示' }}</small>
          <div class="stamp">
            <ArtSprite :art="live.design.art"/>
            <div><h2>{{chosen.text}}</h2><p>绘制 · {{studio.owner}}</p><p>取名 · {{live.credit?.author||chosen.author}}</p></div>
          </div>
          <button v-if="!live.credit" class="btn primary" :disabled="h.pending" @click="accept">{{confirming?'确定采纳并寄出纪念卡':'采纳这个名字'}}</button>
          <button v-else-if="h.demo" class="btn primary" @click="h.switchMode('visit','album')">切换为阿梨，查收明信片</button>
        </template>
        <p v-else-if="chosen.kind==='name'" class="hint">{{studio.open?'这期征名已经结束。':'打烊期间暂时无法采纳。'}}</p>
        <p v-if="chosen.reply" class="body-copy">回信 · {{chosen.reply}}</p>
        <form v-else @submit.prevent="reply">
          <textarea v-model="text" rows="3" aria-label="回信内容" placeholder="写一封回信…" maxlength="300"></textarea>
          <button class="btn" :disabled="!text.trim()||h.pending">寄出回信</button>
        </form>
      </article>
      <article v-else class="empty">
        <ArtSprite :art="studio.draft.art"/>
        <p>有新反馈时，点左侧来信就能回复。</p>
        <button v-if="h.demo&&studio.open" class="btn primary" @click="h.switchMode('visit','shop',101)">让阿梨来逛店</button>
      </article>
    </div>
    <div v-else-if="page==='stats'" class="stack">
      <div class="actions">
        <span class="kicker">{{h.demo?'本机体验记录':'经营周报 · 北京时间，周一开始'}}</span>
        <template v-if="studio.lastWeek">
          <button class="link" :aria-pressed="!previous" @click="previous=false">本周</button>
          <button class="link" :aria-pressed="previous" @click="previous=true">上周</button>
        </template>
      </div>
      <div class="totals">
        <div v-for="(label,key) in metrics" :key="key"><strong>{{(previous?studio.lastWeek:studio.stats)[key]}}</strong>{{label}}</div>
      </div>
      <p class="hint">{{h.demo?'示范街只记录本机上阿梨的互动。':'访客按居民去重，店主与合伙人不计入。再次光顾指同一周内至少两天来访。咨询按会话计算。'}}</p>
      <p v-if="!previous&&live?.design.activity==='vote'">投票进度　{{live.design.options.map((t,i)=>t+' · '+live.votes[i]+' 票').join('　')}}</p>
      <div v-if="letters.some(m=>m.accepted)" class="seal">共创店章 · 初次相遇</div>
    </div>
    <div v-else-if="page==='settings'" class="journal">
      <div v-if="studio.official" class="stack"><h3>官方自营</h3><p>工作台和门面随小镇更新。可以在这里管理营业状态、查看经营小结或回复产品反馈。</p></div>
      <div v-else class="stack">
        <h3>服务铃</h3>
        <p class="hint">设置同时接待的咨询数。回信后会腾出名额，设为 0 即暂停接单。站内不收款。</p>
        <label>咨询名额<input type="number" min="0" max="20" v-model.number="capacity"></label>
        <div class="actions">
          <button class="btn primary" @click="updateCapacity(capacity)">保存名额</button>
          <button class="btn" @click="updateCapacity(0)">暂停接单</button>
        </div>
      </div>
      <div class="stack">
        <h3>营业木牌</h3>
        <p>{{studio.open?'离线时也会正常营业。打烊后保留门牌，店铺暂停展示。':studio.hidden?'已被下架，请修改后重新送审。':studio.published?'小店已打烊，重新开张将展示上一次发布的版本。':'装修好后，到门前点击木牌送审。'}}</p>
        <button v-if="studio.open" class="btn" @click="closeShop">挂牌打烊</button>
        <button v-else-if="studio.published&&!studio.hidden" class="btn primary" @click="h.run('reopen',{},'小店重新开张了')">重新开张</button>
        <button v-else class="btn primary" @click="h.go('edit',studio.id)">前往装修台</button>
      </div>
    </div>
    <div v-else class="stack">
      <h3>店铺副钥匙</h3>
      <p>合伙人可以一起装修和编辑作品，只有你能发布、翻牌、处理投稿与私人咨询。</p>
      <p v-if="h.demo" class="hint">副钥匙需要真实居民账号。请在居民街区开店后使用。</p>
      <template v-else>
        <strong v-if="studio.partner">合伙人 · {{studio.partner}}</strong>
        <strong v-else-if="studio.invite">店铺编号 {{studio.id}}　合伙码 {{studio.invite}}</strong>
        <p v-if="studio.invite">把店铺编号与合伙码私下交给对方，在「使用副钥匙」输入。合伙码仅可使用一次，24 小时有效。</p>
        <div class="actions">
          <button v-if="!studio.partner" class="btn primary" @click="h.run('invite')">{{studio.invite?'换一个合伙码':'生成副钥匙'}}</button>
          <button v-if="studio.invite||studio.partner" class="btn" @click="revoke">收回副钥匙</button>
        </div>
      </template>
    </div>
  </section>
</template>
<script setup>
import {computed,ref} from 'vue'
import {useStreet} from './street'
import ArtSprite from './ArtSprite.vue'
const h=useStreet(),studio=computed(()=>h.studio),live=computed(()=>h.directory.find(s=>s.id===h.id))
const kinds={name:'取名投稿',message:'反馈与留言',inquiry:'定制咨询'}
const metrics={visitors:'来访居民',returning:'再次光顾',participants:'参与共创',favorites:'新增收藏',inquiries:'定制咨询'}
const pages={inbox:'处理来信',settings:'经营设置',stats:'经营小结',...(!studio.value.official?{team:'合伙人'}:{})}
const previous=ref(false)
const page=ref('inbox'),capacity=ref(studio.value.capacity),selected=ref(null),text=ref(''),confirming=ref(false)
const letters=computed(()=>h.state.inbox.filter(m=>m.shopId===h.id&&!m.mine))
const chosen=computed(()=>letters.value.find(m=>m.id===selected.value)||letters.value[0])
function select(m){selected.value=m.id;text.value='';confirming.value=false}
async function accept(){
  if(!confirming.value){confirming.value=true;return}
  if(await h.run('accept',{id:chosen.value.id},'新名字已经挂在橱窗里了'))confirming.value=false
}
async function reply(){
  if(await h.run('reply',{id:chosen.value.id,text:text.value.trim()},'回信已寄出'))text.value=''
}
async function updateCapacity(value){
  if(await h.run('capacity',{value},'服务铃已更新'))capacity.value=value
}
function closeShop(){
 if(window.confirm(h.demo?'确定打烊？访客将暂时无法进店。':'打烊会保留门牌，访客将暂时无法进店。确定打烊？'))h.run('close',{},'已打烊')
}
function revoke(){
 if(window.confirm('确认收回副钥匙？旧合伙码及合伙人的编辑权限将失效。'))h.run('revoke',{},'已收回副钥匙')
}
</script>
<style scoped>
.journal{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:clamp(20px,4vw,50px)}
.journal>aside,.journal>div:first-child{border-right:3px double #dfb578;padding-right:clamp(15px,3vw,36px)}
.journal aside{max-height:52vh;overflow:auto}
.journal .letter{display:grid;gap:5px;text-align:left;width:100%;font:inherit;border:0;border-bottom:1px dashed #cd995f;background:none;cursor:pointer;padding:12px 8px;color:#543439}
.letter span{color:#855131;font-size:14px}
.letter strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.letter[aria-pressed=true]{background:#ffe099}
.stamp{display:grid;grid-template-columns:104px 1fr;gap:15px;align-items:center;padding:14px;background:#fffbec;border:2px dashed #b87547;box-shadow:0 3px #e4b672}
.stamp p{font-size:14px}
.empty canvas{width:95px}
.totals{display:flex;flex-wrap:wrap;gap:16px}
.totals div{display:grid;gap:8px;flex:1;min-width:86px;text-align:center;font-size:14px}
.totals strong{font-size:33px;color:#964129}
.seal{border:4px double #a23c2c;width:fit-content;padding:8px 12px;rotate:-4deg;color:#a23c2c;font-weight:900}
@media(max-width:660px){.journal{grid-template-columns:minmax(0,1fr)}.journal>aside,.journal>div:first-child{border:none;border-bottom:2px dashed #dfb578;padding:0 0 14px}.journal aside{max-height:180px}.stamp{grid-template-columns:70px 1fr;padding:9px}}
</style>
