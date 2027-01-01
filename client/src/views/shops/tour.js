// The tour only touches its own browser storage. No session, messages or
// credentials are exchanged with the resident API.
import { clone, floorPlan } from './catalog.js'

const key = 'nanqi:windchime:tour:v1'
const examples = [
  ['雨停以后','小禾','garden','bouquet','一束还没有名字的花','阵雨停了，我在花园里捡到一小簇阳光。你会给它取什么名字？','帮这束花取个名字吧'],
  ['末班车书房','迟墨','library','book','开往山谷的列车','女孩收到了二十年后寄来的车票。翻到这一页，我想把决定权交给你。','下一站，在哪里停靠？',['萤火森林','海边灯塔']],
  ['松鼠裁缝铺','松子','studio','cat','小猫的第一件雨衣','一件开着小耳朵的雨衣，留给怕下雨的小猫。','哪种颜色更适合它？',['杏黄','湖蓝']],
  ['晴空画室','云雀','studio','sunset','桥边暮色','沿着溪水一直走，夜色就会追上来。','给这幅风景起个名字'],
  ['轻图工坊','示范选品','studio','sunset','Squoosh 图片压缩','对比原图与压缩效果，调整图片大小与格式。这里展示的是公开工具。'],
  ['白板小屋','示范选品','garden','cat','Excalidraw 手绘白板','用手绘风图形记录灵感、绘制流程图，或邀请朋友一起画。'],
  ['灯下慢读','小镇导览','library','book','听雨书院','打开小镇的公共书院，选一本书，收藏今天喜欢的诗。'],
  ['面试手记','小镇导览','studio','bouquet','求职事务所','前往小镇的公共事务所，记录投递进度、面试时间和复盘。']
]
const products=[
  ['https://squoosh.app/','实用工具','免费'],
  ['https://excalidraw.com/','创意设计','部分收费'],
  ['https://goldsm.site/tools/poem','学习效率','免费'],
  ['https://goldsm.site/tools/recruitment','学习效率','免费']
]

function initial(){
  const shops=examples.map(([name,owner,template,art,title,description,prompt,options],i)=>{
    const design={...floorPlan(template),name,art,title,description,prompt,activity:options?'vote':'name',options:options||['','']}
    if(i>=4){
      const [url,category,pricing]=products[i-4]
      Object.assign(design,{url,category,pricing,activity:'none',prompt:''})
    }
    if(i>2)design.awning=['blue','rose','sage','honey'][i%4]
    return {id:101+i,door:i+1,owner,design,credit:null,favorite:false,votes:[0,0],myVote:null,capacity:3,remaining:3,edition:1}
  })
  return { shops, inbox:[],cards:[], studio:{id:101,door:1,owner:'小禾',role:'owner',open:true,capacity:3,
    draft:clone(shops[0].design),published:clone(shops[0].design),previous:null,revision:1,review:null} }
}
// The owner walkthrough starts with a usable product, while the original
// visitor walkthrough and its local postcards remain available at door 01.
export function sampleProduct(template){
  const sample=initial().shops.find(s=>s.design.url&&s.design.template===template)
  const name={garden:'小禾的画园',studio:'小禾修图室',library:'小禾书屋'}[template]
  return {...sample.design,name}
}
let temporary
function read(){
  if(temporary)return clone(temporary)
  try{const value=JSON.parse(localStorage.getItem(key));if(value?.studio?.draft&&value.shops?.length===8){
    // Preserve previously collected cards and the owner's edited shop.
    const fresh=initial().shops
    for(const [i,shop] of value.shops.entries()){
      shop.door=i+1
      if(i>=4&&!shop.design.url){
        const oldWork=value.inbox.some(letter=>letter.shopId===shop.id)||shop.favorite||shop.myVote!=null
        if(!oldWork)value.shops[i]=fresh[i]
      }
    }
    return value
  }}catch{}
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
      if(['art','title','url','activity','prompt','options'].some(k=>JSON.stringify(st.published[k])!==JSON.stringify(shop.design[k]))){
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
