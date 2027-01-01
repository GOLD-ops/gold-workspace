<template>
  <div class="firefly">
    <div class="score">
      <span>步数 <b>{{round.moves}}</b></span>
      <span>点亮 <b>{{round.lit.length/2}} / {{symbols.length}}</b></span>
      <span>最佳 <b>{{best??'—'}}</b></span>
    </div>
    <div class="lanterns" :class="{complete}" role="group" aria-label="十二盏萤火灯，每行四盏" @keydown="navigate">
      <button v-for="(picture,i) in round.deck" :key="i" type="button"
        :class="{lit:round.lit.includes(i),open:round.open.includes(i)}"
        :aria-label="'第'+(i+1)+'盏，'+label(i)"
        :aria-disabled="visible(i)||round.open.length===2" @click="flip(i)">
        <svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">
          <g v-if="!visible(i)">
            <!-- A brass lantern with a tiny firefly trapped behind the glass. -->
            <path fill="#cd7642" d="M11 0h2v5h2v2h2v2h2v10h-2v2h-3v2h-4v-2H7v-2H5V9h2V7h2V5h2z"/>
            <path fill="#ffd982" d="M11 2h2v3h-2zM7 7h10v2H7zM4 9h16v1H4zM6 18h12v2H6z"/>
            <path fill="#744476" d="M7 10h10v8H7z"/>
            <path fill="#402e61" d="M8 11h8v7H8z"/>
            <path fill="#fff8b3" d="M11 11h2v2h2v2h-2v2h-2v-2H9v-2h2zM7 7h3v1H7zM6 18h2v2H6z"/>
          </g>
          <g v-else-if="picture==='弯月'">
            <path fill="#f8aa4c" d="M8 3h5v2h-3v8h2v2h3v1h5v-2h2v3h-2v2h-3v2H9v-1H6v-2H4v-3H3V9h1V6h2V4h2z"/>
            <path fill="#fff5a0" d="M8 3h5v1h-2v2h-1v6h1v2h2v1h3v1h3v1h-3v1H9v-1H6v-2H5V8h1V6h2z"/>
            <path fill="#ffe982" d="M17 4h1v2h2v1h-2v2h-1V7h-2V6h2z"/>
          </g>
          <g v-else-if="picture==='金星'">
            <path fill="#ffa440" d="M11 2h2v3h2v3h7v3h-2v2h-2v2h1v6h-3v-2h-3v-2h-2v2H8v2H5v-6h1v-2H4v-2H2V8h7V5h2z"/>
            <path fill="#ffdf52" d="M11 2h2v5h2v2h5v2h-3v2h-1v5h-2v-2h-4v1H7v-3h1v-2H6v-2H4V8h5V5h2z"/>
            <path fill="#fff7bd" d="M11 2h2v4h-2v3H9V5h2zM4 8h4v2H4z"/>
          </g>
          <g v-else-if="picture==='萤火虫'">
            <path fill="#c7f5fa" d="M2 8h4v2h2v2h1v5H5v-2H3v-3H2zM22 8h-4v2h-2v2h-1v5h4v-2h2v-3h1z"/>
            <path fill="#8599e3" d="M7 2h2v2H7zM9 4h2v2H9zM15 2h2v2h-2zM13 4h2v2h-2z"/>
            <path fill="#dbc7fa" d="M9 6h6v1h1v4H8V7h1z"/>
            <path fill="#312742" d="M9 8h2v2H9zM13 8h2v2h-2z"/>
            <path fill="#86eb82" d="M10 12h4v2h2v6h-2v2h-4v-2H8v-6h2z"/>
            <path fill="#ffff9c" d="M10 14h4v5h-4z"/>
          </g>
          <g v-else-if="picture==='桃花'">
            <path fill="#e96686" d="M9 2h6v2h1v4h5v2h2v4h-3v2h-2v5h-6v-3h-1v3H5v-5H3v-2H1v-4h2V8h5V4h1z"/>
            <path fill="#ffadb2" d="M10 2h4v7h5v1h2v3h-5v2h1v4h-3v-2h-4v2H7v-4h1v-2H3v-3h2V9h5z"/>
            <path fill="#fff184" d="M10 9h4v1h1v4h-1v1h-4v-1H9v-4h1z"/>
          </g>
          <g v-else-if="picture==='银河'">
            <path fill="#b497ff" d="M8 5h8v2h2v10h-2v2H8v-2H6V7h2z"/>
            <path fill="#8664cb" d="M14 7h2v2h2v8h-2v2H8v-2H6v-2h6v-2h2z"/>
            <path fill="#c4e9ff" d="M8 8h4v2H8zM19 5h3v3h-2V7h-1zM18 9h2v2h-2v2h-4v1h-4v2H6v1H2v-4h2v2h2v-1h4v-2h4v-1h4z"/>
            <path fill="#fffeba" d="M4 2h1v2h2v1H5v2H4V5H2V4h2zM20 15h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/>
          </g>
          <g v-else>
            <path fill="#50b780" d="M15 4h6v9h-2v3h-3v2H7V8h2V6h6z"/>
            <path fill="#c1f789" d="M15 4h6v2h-3v2h-3v3h-3v2H9v3H5v-6h2V8h2V6h6z"/>
            <path fill="#ffefb0" d="M3 19h2v-2h2v-2h2v-2h2v-2h2V9h2v2h-2v2h-2v2H9v2H7v2H5v2H3z"/>
          </g>
        </svg>
      </button>
    </div>
    <div class="result">
      <span role="status" aria-live="polite">{{message}}</span>
      <button type="button" class="btn" :class="{primary:complete}" @click="restart">{{complete?'再来一局':'重新开始'}}</button>
    </div>
  </div>
</template>
<script setup>
import {computed,ref,onUnmounted} from 'vue'
import {deal,turn,symbols,readBest,saveBest} from './FireflyGame.js'

const round=ref(deal()),best=ref(readBest())
const tip='翻开两盏图案相同的灯吧。'
const message=ref(tip)
const complete=computed(()=>round.value.lit.length===round.value.deck.length)
let timer
onUnmounted(()=>clearTimeout(timer))
function restart(){
  clearTimeout(timer)
  round.value=deal()
  message.value=tip
}
function visible(i){return round.value.lit.includes(i)||round.value.open.includes(i)}
function label(i){
  if(!visible(i))return '未翻开'
  return round.value.deck[i]+(round.value.lit.includes(i)?'，已点亮':'，已翻开')
}
function flip(i){
  const result=turn(round.value,i)
  const picture=round.value.deck[i]
  if(result==='first')message.value='另一盏「'+picture+'」藏在哪里？'
  if(result==='match')message.value='点亮了一对「'+picture+'」！'
  if(result==='miss'){
    message.value='差一点，再试试！'
    timer=setTimeout(()=>{round.value.open=[]},850)
  }
  if(result==='complete'){
    const moves=round.value.moves
    best.value=saveBest(moves,best.value)
    message.value=moves+' 步点亮整片星夜！'+(moves===best.value?'本机最佳！':'')
  }
}
function navigate(event){
  const delta={ArrowRight:1,ArrowLeft:-1,ArrowUp:-4,ArrowDown:4}[event.key]
  if(!delta)return
  event.preventDefault()
  const cells=Array.from(event.currentTarget.children)
  const next=cells.indexOf(event.target)+delta
  cells[(next+cells.length)%cells.length].focus()
}
</script>
<style scoped>
.firefly {container-type:inline-size;min-width:0}
.score,.result {display:flex;align-items:center;justify-content:space-between;gap:6px}
.score {font-size:14px;font-weight:bold}
.score b {color:#304781;font-size:18px;margin-left:3px}
.lanterns {
  display:grid; grid-template-columns:repeat(4,minmax(0,1fr));
  gap:clamp(6px,2cqi,13px); padding:clamp(9px,3cqi,19px);
  margin:10px 0 12px; border:3px solid #382543; border-radius:9px;
  box-shadow:inset 0 0 0 2px #8b698d,0 3px #c5884a;
  background:
    radial-gradient(1px 1px at 65% 20%,#e3caba 95%,transparent) 0 0/41px 30px,
    radial-gradient(1px 1px at 30% 10%,#efe4a8 95%,transparent) 0 0/89px 62px,
    linear-gradient(#242042,#293667 67%,#4a738b);
}
.lanterns button {
  display:grid;place-items:center;cursor:pointer;padding:0;
  border:2px solid #171b35;border-radius:7px;
  background:radial-gradient(closest-side at 50% 63%,#ba7d6260,#593e68aa 72%,transparent),
    linear-gradient(150deg,#4d557e 0 20%,#3a416c 20% 68%,#343662 68%);
  box-shadow:inset 0 0 0 2px #8087b5,0 2px #181324;
  height:clamp(61px,19cqi,106px);
}
.lanterns button:focus-visible {outline:3px solid #ffdb60;outline-offset:0}
.lanterns button[aria-disabled=true]{cursor:default}
.lanterns button.open {box-shadow:inset 0 0 0 2px #d7e7fa,0 2px #181324;background:#252348}
.lanterns button.lit {
  background:radial-gradient(closest-side,#656343,#29565e);
  box-shadow:inset 0 0 0 2px #f2c967,0 0 8px #ffcc5399;
}
.lanterns svg {display:block;width:min(82%,14cqi,75px);height:auto;pointer-events:none}
.result {min-height:42px;font-size:14px;font-weight:bold;color:#533142}
.result button {flex:none}
@media(hover:hover){
 .lanterns button[aria-disabled=false]:hover {box-shadow:inset 0 0 0 2px #ffd575}
}
@media(prefers-reduced-motion:no-preference){
 .lanterns button[aria-disabled=false]:active {transform:translateY(2px)}
 .open svg,.complete svg {animation:glimmer .28s ease-out}
 @keyframes glimmer {from{transform:scale(.88)} 55%{transform:scale(1.07)}}
}
@container(max-width:355px){
  .score,.result {font-size:12px}
  .score b {font-size:15px}
  .result .btn {font-size:13px;padding-inline:8px}
}
</style>
