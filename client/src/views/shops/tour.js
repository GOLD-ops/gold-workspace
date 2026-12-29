// The tour only touches its own browser storage. No session, messages or
// credentials are exchanged with the resident API.
import { clone, floorPlan } from './catalog.js'

const key = 'nanqi:windchime:tour:v1'
const examples = [
  ['雨停以后','小禾','garden','bouquet','一束还没有名字的花','阵雨停了，我在花园里捡到一小簇阳光。你会给它取什么名字？','帮这束花取个名字吧'],
  ['末班车书房','迟墨','library','book','开往山谷的列车','女孩收到了二十年后寄来的车票。翻到这一页，我想把决定权交给你。','下一站，在哪里停靠？',['萤火森林','海边灯塔']],
  ['松鼠裁缝铺','松子','studio','cat','小猫的第一件雨衣','一件开着小耳朵的雨衣，留给怕下雨的小猫。','哪种颜色更适合它？',['杏黄','湖蓝']],
  ['晴空画室','云雀','studio','sunset','桥边暮色','沿着溪水一直走，夜色就会追上来。','给这幅风景起个名字'],
  ['四季小笺','南枝','library','bouquet','花期手记','每年春天我都从这一页开始记录。','给这本手记起个书名'],
  ['山间游戏屋','深川','garden','cat','猫咪探险日记','一只胆小的猫成为主角。下一关，它会先去哪里？','帮我决定下一关',['山顶','溪谷']],
  ['灯下工坊','晚晴','library','book','手工装订小册','摊开一张纸，横竖各折两次，裁开中间两格，再沿折痕收拢。','这本小册子叫什么好？'],
  ['夕照相馆','拾光','studio','sunset','收集日落','我收集了七张日落，挑一张印成明信片。','下一次想看哪里的日落？',['老桥','风铃街']]
]

function initial(){
  const shops=examples.map(([name,owner,template,art,title,description,prompt,options],i)=>{
    const design={...floorPlan(template),name,art,title,description,prompt,activity:options?'vote':'name',options:options||['','']}
    if(i>2)design.awning=['blue','rose','sage','honey'][i%4]
    return {id:101+i,door:i%4+1,owner,design,credit:null,favorite:false,votes:[0,0],myVote:null,capacity:3,remaining:3,edition:1}
  })
  return { shops, inbox:[],cards:[], studio:{id:101,door:1,owner:'小禾',role:'owner',open:true,capacity:3,
    draft:clone(shops[0].design),published:clone(shops[0].design),previous:null,revision:1,review:null} }
}
let temporary
function read(){
  if(temporary)return clone(temporary)
  try{const value=JSON.parse(localStorage.getItem(key));if(value?.studio?.draft&&value.shops?.length)return value}catch{}
  return initial()
}
function write(state){
  try{localStorage.setItem(key,JSON.stringify(state));temporary=undefined}
  catch{temporary=clone(state)}
}
export function resetTour(){
  temporary=undefined
  try{localStorage.removeItem(key)}catch{temporary=initial()}
}
function unopenedDemo(studio,first,inbox){
  return studio.revision===1&&!first.favorite&&!inbox.some(i=>i.shopId===first.id)
}

export function tourState(owner){
  const {shops,inbox,cards,studio}=read()
  const [first]=shops
  const incoming=inbox.filter(i=>i.shopId===first.id)
  studio.stats={visitors:first.visited?1:0,returning:0,participants:incoming.some(i=>i.kind==='name')||first.myVote!=null?1:0,
    favorites:Number(first.favorite),inquiries:incoming.filter(i=>i.kind==='inquiry').length}
  if(owner){
    studio.unopened=unopenedDemo(studio,first,inbox)
    first.role='owner'
    for(const shop of shops){shop.favorite=false;shop.myVote=null}
  }
  return {temporary:!!temporary,me:{id:owner?1:2,name:owner?'小禾':'阿梨'},shops:shops.filter(s=>s!==first||studio.open),
    studios:owner?[studio]:[],inbox:(owner?incoming:inbox).map(i=>({...i,mine:!owner})),cards:owner?[]:cards,reviews:[]}
}

export function tourAction(owner,a){
  const s=read(), st=s.studio
  const shop=s.shops.find(item=>item.id===a.shopId)
  const letter=s.inbox.find(i=>i.id===a.id)
  switch(a.action){
    case 'create':
      // On a fresh tour, let the player experience the first opening.
      // If the original flower shop has visitors' work, keep it live during edits.
      if(unopenedDemo(st,s.shops[0],s.inbox)){
        st.open=false
        st.published=null
      }
      st.snapshot=null
      st.review=null
      st.draft=clone(a.design)
      st.revision++
      break
    case 'save':
      if(a.revision!==st.revision)throw Error('另一页更新了草稿，请先读取最新版本')
      st.draft=clone(a.design);st.revision++;break
    case 'submit':
      st.snapshot=clone(st.draft)
      if(st.snapshot.activity==='none')st.snapshot.prompt=''
      if(st.snapshot.activity!=='vote')st.snapshot.options=['','']
      st.review='approved'
      break
    case 'publish': {
      if(!st.snapshot)throw Error('请先提交演示审核')
      st.previous=st.published
      st.published=st.snapshot
      st.snapshot=null
      st.review=null
      st.open=true
      if(['art','title','activity','prompt','options'].some(k=>JSON.stringify(st.published[k])!==JSON.stringify(shop.design[k]))){
        shop.edition++;shop.credit=null;shop.myVote=null;shop.votes=[0,0]
        for(const item of s.inbox)if(item.shopId===shop.id&&item.kind==='name')item.stale=true
      }
      shop.design=clone(st.published)
      break
    }
    case 'close':st.open=false;break
    case 'reopen':st.open=true;break
    case 'favorite':shop.favorite=a.value;break
    case 'visit':if(!owner)shop.visited=true;break
    case 'vote':if(shop.myVote==null){shop.votes[a.option]++;shop.myVote=a.option}break
    case 'send':
      if(a.kind==='name'&&s.inbox.some(i=>i.shopId===shop.id&&!i.stale&&i.kind==='name'))throw Error('你已经为这件作品投过稿了')
      if(a.kind==='inquiry'&&shop.remaining<=0)throw Error('店主暂时忙不过来')
      s.inbox.unshift({id:Date.now(),shopId:shop.id,author:'阿梨',text:a.text,kind:a.kind,accepted:false,createdAt:new Date().toISOString()})
      break
    case 'accept':
      if(!letter||letter.stale||shop.credit)throw Error('活动已结束')
      letter.accepted=true
      shop.credit={title:letter.text,author:letter.author}
      s.cards.unshift({id:letter.id,shopId:shop.id,shopName:shop.design.name,owner:shop.owner,author:letter.author,title:letter.text,art:shop.design.art})
      break
    case 'reply':letter.reply=a.text;break
    case 'capacity':
      if(!Number.isInteger(a.value)||a.value<0||a.value>20)throw Error('咨询名额为 0 至 20 的整数')
      shop.capacity=st.capacity=a.value;break
    default:throw Error('此功能需要居民账号')
  }
  if(shop)shop.remaining=Math.max(0,shop.capacity-s.inbox.filter(i=>i.shopId===shop.id&&i.kind==='inquiry'&&!i.reply).length)
  write(s)
  return tourState(owner)
}
