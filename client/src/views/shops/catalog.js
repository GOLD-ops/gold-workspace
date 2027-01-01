export const templates = {
  garden: { label:'花木小屋', mood:'鲜花、手作与慢生活', sign:'wood', awning:'rose', plant:'tulip', art:'bouquet' },
  studio: { label:'临窗画室', mood:'插画、设计与灵感', sign:'cream', awning:'blue', plant:'daisy', art:'sunset' },
  library:{ label:'夜灯书房', mood:'故事、知识与工具', sign:'dark', awning:'sage', plant:'fern', art:'book' }
}
export const categories = ['实用工具','学习效率','创意设计','游戏娱乐','AI 应用','其他']
export const prices = ['免费','部分收费','付费']

// Check even local demos and unfinished drafts before rendering any anchor.
// Display the same normalized destination the browser will actually open.
export function productURL(raw) {
  if(typeof raw!=='string')return null
  const value=raw.trim()
  if(!/^https:\/\/[^/]/i.test(value)||value.length>2048||/[\s\\\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return null
  if(value.slice(8).split(/[/?#]/,1)[0].includes('@'))return null
  try{
    const url=new URL(value)
    if(url.protocol!=='https:'||url.username||url.password||url.href.length>2048)return null
    const labels=url.hostname.split('.')
    const suffix=labels.at(-1)
    if(labels.length<2||url.hostname.length>253||/^\d+$/.test(suffix))return null
    if(!labels.every(l=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l)))return null
    if(['local','localhost','localdomain','internal','lan','home','arpa','intranet','corp','test','invalid','onion'].includes(suffix))return null
    return url
  }catch{return null}
}

export const colors = {rose:'蔷薇粉',sage:'鼠尾草',blue:'湖水蓝',honey:'蜂蜜黄'}
export const artworks = {bouquet:'一束花',sunset:'晚霞',book:'手写书',cat:'小猫'}
export const furniture = {display:'展台',board:'画板',bell:'服务铃',guestbook:'留言簿',shelf:'书架',plant:'绿植'}
export const topics = ['花与信笺','夜读时光','旧物新生','街角的颜色']
export const clone = value => JSON.parse(JSON.stringify(value))

export function floorPlan(template) {
  const {sign,awning,plant,art} = templates[template]
  return {template,sign,awning,plant,art,pattern:'stripe',curtain:awning,
    name:'',title:'',description:'',url:'',category:'其他',pricing:'免费',activity:'none',prompt:'下一版最期待什么？',options:['',''],
    furniture:{display:0,board:1,bell:2,guestbook:3,shelf:4,plant:5}}
}

// The market stays open on weekdays. The theme changes once a week, and
// every participating shop gets equal time in the five spotlight positions.
export function marketAt(shops, time = Date.now()) {
  const now = new Date(time + 8*3600000)
  const day = now.getUTCDay()
  const week = Math.floor((now.getTime()+3*86400000)/604800000)
  const start = Math.floor(now.getTime()/3600000)
  const sorted = [...shops].sort((a,b)=>a.id-b.id)
  const picks = Array.from({length:Math.min(5,sorted.length)},(_,n)=>sorted[(start+n)%sorted.length])
  return { weekend:day===6||day===0, theme:topics[week%topics.length], picks }
}

export function validateWindow(d) {
  if(!d.name.trim()) return '给店铺写一个名字吧'
  if(!d.title.trim()) return '请填写产品或作品名'
  if(d.url?.trim()){
    if(!productURL(d.url))return '请填写以 https:// 开头的公开产品网址'
    if(!d.description.trim())return '请用一句话介绍你的产品'
  }
  if(d.activity!=='none'&&!d.prompt.trim()) return '请写下活动问题'
  if(d.activity==='vote'&&(!d.options.every(o=>o.trim())||d.options[0].trim()===d.options[1].trim())) return '请填写两个不同的选项'
  return ''
}
