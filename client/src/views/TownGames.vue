<template>
  <section class="games">
    <button v-if="selected || ranking" class="back" aria-label="返回游戏列表" title="返回游戏列表" @click="leave">
      <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 2h3v3H8v3h10v4H8v3h3v3H8v-2H6v-2H4V8h2V6h2z"/></svg>
    </button>
    <h2 id="cardTitle">{{ selected?.title || (ranking ? '小镇榜' : '游艺阁') }}</h2>

    <ArcadeRound v-if="selected" :key="selected.id" :game="selected" :resident="!!user"
      :best="best[selected.id]" @result="remember" @rank="openRank(selected)"/>

    <template v-else-if="ranking">
      <nav class="switcher" aria-label="切换榜单">
        <button v-for="g in games" :key="g.id" :aria-label="g.title" :title="g.title"
          :aria-pressed="g.id===current.id" @click="openRank(g)">
          <img :src="'/'+g.id+'.svg'" alt="">
        </button>
      </nav>
      <div class="ranking" aria-live="polite">
        <div class="rank-head">
          <h3>{{ current.title }}</h3>
          <span :title="current.timed?'越低越好':'越高越好'">{{ current.metric }} {{ current.timed?'↓':'↑' }}</span>
        </div>
        <p v-if="failed" class="empty">榜单加载失败 <button class="link" @click="openRank(current)">重试</button></p>
        <p v-else-if="!board" class="empty" role="status">正在取榜…</p>
        <template v-else>
          <ol ref="standings" :key="current.id" aria-label="成绩榜">
            <li v-for="(row,i) in ranks" :key="i" :class="{mine:row.mine}">
              <b class="medal" :class="'place-'+row.rank" :aria-label="row.rank?'第'+row.rank+'名':'暂未上榜'">{{ row.rank ?? '—' }}</b>
              <span class="who"><span :title="row.name">{{ row.name }}</span><small v-if="row.mine && row.rank">我</small></span>
              <strong>{{ formatScore(current.id,row.score) }}</strong>
            </li>
          </ol>
          <p v-if="!board.top.length" class="empty">等你来摘榜首</p>
        </template>
      </div>
      <div class="rank-actions">
        <RouterLink v-if="!user" to="/login">登录上榜</RouterLink>
        <button class="arcade-primary" @click="select(current)">去挑战</button>
      </div>
    </template>

    <template v-else>
      <div class="shelves">
        <button v-for="g in games" :key="g.id" class="game" :title="g.skill" @click="select(g)">
          <span class="arcade-art" :data-scene="g.id"><img :src="'/'+g.id+'.svg'" alt=""></span>
          {{ g.title }}
        </button>
      </div>
      <button class="arcade-primary" @click="openRank(current)"><img src="/laurel.svg" alt="">小镇榜</button>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { api, getStoredUser } from '../api'
import { games, formatScore } from './arcade'
import ArcadeRound from './ArcadeRound.vue'

const props = defineProps({ initial:String })
const user = getStoredUser()
const prefix = 'nanqi:best:' + (user?.id ?? user?.username ?? 'guest') + ':'
const best = ref({})
const selected = ref(games.find(g => g.id === props.initial) || null)
const current = ref(selected.value || games[0])
const ranking = ref(false)
const board = ref(null)
const standings = ref(null)
const failed = ref(false)
let request = 0
const ranks = computed(() => {
  const { top, me } = board.value
  // 同分可能排在十名以内却没出现在前十行，按实际返回的行去重。
  if (top.some(row => row.mine)) return top
  const personal = me || { mine:true, rank:null, name:'我的成绩', score:best.value[current.value.id] }
  return [personal, ...top]
})

// 仅在换榜后滚动榜单内部，保留本人的原始顺序。
watch(standings, list => {
  const mine = list?.querySelector('li.mine')
  if (!mine) return
  const overflow = mine.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom
  if (overflow > 0) list.scrollTop = Math.ceil(overflow)
}, { flush:'post' })

function remember(id, value) {
  if (!Number.isInteger(value) || value < 0) return
  const old = best.value[id]
  const g = games.find(game => game.id === id)
  if (!g || (old != null && (g.timed ? old <= value : old >= value))) return
  best.value[id] = value
  try { localStorage.setItem(prefix + id, String(value)) } catch { /* 无存储权限时仍可挑战 */ }
}
onMounted(async () => {
  for (const g of games) {
    try {
      const raw = localStorage.getItem(prefix + g.id)
      if (raw !== null) remember(g.id, Number(raw))
    } catch { /* 仍可读取账号纪录 */ }
  }
  if (user) {
    try {
      const remote = await api('/api/town/games')
      for (const [id,value] of Object.entries(remote)) remember(id,value)
    } catch { /* 保留上次本机成绩 */ }
  }
})
function select(g) {
  request++
  selected.value = g
  current.value = g
  ranking.value = false
}
function leave() {
  request++
  selected.value = null
  ranking.value = false
}
async function openRank(g) {
  const serial = ++request
  selected.value = null
  current.value = g
  ranking.value = true
  board.value = null
  failed.value = false
  try {
    const data = await api('/api/town/games/' + g.id)
    if (request !== serial) return
    board.value = data
    if (data.me) remember(g.id,data.me.score)
  } catch {
    if (request === serial) failed.value = true
  }
}
</script>

<style scoped>
.games { color:#442936; font:600 15px/1.5 "Microsoft YaHei","PingFang SC",sans-serif; text-align:center }
h2 { margin:0 36px 18px; line-height:34px; white-space:nowrap }
button { font:inherit; color:inherit; background:none; padding:0; border:0; cursor:pointer }
img { image-rendering:pixelated; width:25px; height:25px }
.back { position:absolute; top:12px; left:12px; width:34px; height:34px; display:grid; place-items:center; background:#fff9e6; border:2px solid; border-radius:4px; box-shadow:0 2px #472b3a }
.shelves,.switcher { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px 10px }
.shelves { margin:0 0 20px }
.game { display:grid; gap:6px; border:2px solid #753e2e; background:#fffbed; border-radius:7px; overflow:hidden; padding-bottom:7px; font-size:16px; font-weight:900; box-shadow:0 3px #c78f50; transition:transform .15s }
.game .arcade-art { position:relative; display:grid; place-items:center; aspect-ratio:1.55; border-bottom:2px solid #864937 }
.game img { width:40%; height:auto; filter:drop-shadow(0 2px #fff5ce) drop-shadow(1px -1px #fff5ce) drop-shadow(-1px -1px #fff5ce) drop-shadow(0 3px 3px #431d3880); transition:transform .2s }
.game [data-scene=boat] img,.game [data-scene=tea] img { align-self:end; margin-bottom:6% }
.switcher { grid-template-columns:repeat(6,minmax(0,1fr)); gap:6px }
.switcher button { position:relative; display:grid; place-items:center; height:46px; background:#fffbed; border:1px solid #c6975d; border-radius:6px; box-shadow:0 2px #dab579 }
.switcher button[aria-pressed=true] { background:#ffdb72; border:2px solid #502e36; box-shadow:inset 0 -3px #efa341,0 2px #502e36 }
.switcher button[aria-pressed=true]::after { content:""; position:absolute; top:calc(100% + 2px); border:6px solid transparent; border-top-color:#502e36 }
.switcher img { width:30px; height:30px }
.ranking { background:#fffcf1; border:1px solid #c29059; border-radius:6px; margin:19px 0 16px; overflow:hidden; box-shadow:0 2px #bc743322 }
.rank-head { display:flex; justify-content:space-between; align-items:center; padding:10px 16px; background:#f8e5b9; border-bottom:1px solid #d7a86b }
h3 { font-size:16px; margin:0; font-weight:900 }
.rank-head span { font-size:13px; color:#7c4633 }
ol { padding:0; margin:0; max-height:min(43dvh,350px); overflow-y:auto; overscroll-behavior:contain; list-style:none; scrollbar-color:#bd8550 transparent; scrollbar-width:thin }
/* 留出标题和操作区，尽量以完整的一行结束。 */
@supports (height:round(down,100vh,50px)) {
  ol { max-height:clamp(100px,round(down,92dvh - 280px,50px),550px) }
}
li { display:grid; grid-template-columns:max-content minmax(0,1fr) auto; align-items:center; gap:10px; padding:10px 16px; min-height:50px; text-align:left; font-weight:700; font-variant-numeric:tabular-nums }
li+li { border-top:1px dashed #dabc88 }
li.mine { background:#d9f1e8; color:#165d56 }
.medal { display:grid; place-items:center; min-width:26px; height:26px; font:bold 15px Arial,sans-serif; color:#82563c }
.place-1,.place-2,.place-3 { border:2px solid #7b4c2a; color:#613218; background:#ffd253; box-shadow:inset 0 2px #fff2ac,0 2px #cc8339; border-radius:50% }
.place-2 { background:#d9e5ef; border-color:#606078; color:#384360; box-shadow:inset 0 2px white,0 2px #94a3b8 }
.place-3 { background:#ffc085; border-color:#884426; box-shadow:inset 0 2px #ffe2b3,0 2px #c28253 }
.who { display:flex; align-items:center; gap:6px; min-width:0 }
.who span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
small { flex:none; font-size:11px; color:#fff; background:#247869; border-radius:4px; padding:1px 5px }
li strong { color:#165d56; white-space:nowrap }
.empty { padding:18px 8px; margin:0; font-size:14px; color:#8b5b3d }
.link,a { color:#185f56; text-underline-offset:3px; text-decoration:underline; font-size:14px }
.rank-actions { display:flex; gap:18px; align-items:center; white-space:nowrap }
@media(hover:hover) {
  .game:hover,.back:hover,.switcher button:not([aria-pressed=true]):hover { background:#ffe7a8; transform:translateY(-2px) }
  .game:hover img { transform:translateY(-3px) rotate(-5deg) }
}
@media(max-width:420px) {
  .game { font-size:14px }
  h2 { margin-bottom:14px }
  .shelves { gap:12px 7px }
  .switcher { gap:4px }
  .switcher button { height:40px }
  .switcher img { width:25px; height:25px }
  li { gap:6px; padding:9px; font-size:14px }
  .rank-head { padding:9px 12px }
}
@media(max-width:350px) { .game { font-size:13px } }
</style>

<style>
/* 游戏入口和关卡使用同一张六格小镇风景图。 */
.games .arcade-art {
  background-color:#6a91a7;
  background-image:url('./arcade-scenes.webp');
  background-size:202% 303%;
  background-position:var(--scene-x,0%) var(--scene-y,0%);
}
.games :is([data-scene=tea],[data-scene=bells],[data-scene=fire]) { --scene-x:100% }
.games :is([data-scene=windows],[data-scene=bells]) { --scene-y:50% }
.games :is([data-scene=flowers],[data-scene=fire]) { --scene-y:100% }
.games button.arcade-primary {
  display:flex; justify-content:center; align-items:center; gap:8px; width:100%; min-height:46px;
  font-size:16px; font-weight:900; color:#492735; padding:6px 12px 9px;
  border:2px solid #462e39; border-radius:6px; background:#ffd363;
  box-shadow:inset 0 3px #fff19c,inset 0 -4px #eb983a,0 3px #462e39;
}
.games button.arcade-primary:hover { filter:brightness(1.05) }
.games button.arcade-primary:active { transform:translateY(2px); box-shadow:inset 0 -3px #eb983a }
.games button:disabled { cursor:default }
@media(prefers-reduced-motion:reduce) { .games * { transition:none!important; animation:none!important } }
</style>
