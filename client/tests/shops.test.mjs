import test from 'node:test'
import assert from 'node:assert/strict'
import { templates, floorPlan, marketAt, validateWindow, productURL } from '../src/views/shops/catalog.js'
import { isPixelArt, paintArt } from '../src/views/shops/shopPixels.js'
import { tourState, tourAction, resetTour, sampleProduct } from '../src/views/shops/tour.js'
import { directoryVisit, matchesPlot, shopLocation, streetFor } from '../src/views/world/street.js'

test('三个铺面共用经营规则，投票需要有效选项，家具没有重叠', () => {
  assert.equal(Object.keys(templates).length,3)
  for(const key of Object.keys(templates)){
    const d=floorPlan(key)
    const positions=Object.values(d.furniture)
    assert.equal(positions.length,new Set(positions).size)
    assert.ok(positions.every(n=>n>=0&&n<8))
    assert.ok(validateWindow(d))
    Object.assign(d,{name:'试营业',title:'新花束',activity:'vote',options:['蓝','蓝 ']})
    assert.ok(validateWindow(d))
    d.options[1]='白'
    assert.equal(validateWindow(d),'')
  }
})

test('周末按北京时间开始，八间小店在五个摊位的机会相同', () => {
  const shops=Array.from({length:8},(_,i)=>({id:8-i}))
  const saturday=Date.parse('2026-12-26T00:00:00+08:00')
  const hours=3600000
  assert.equal(marketAt(shops,saturday-1).weekend,false)
  const total=new Map()
  for(let h=0;h<48;h++){
    const now=saturday+h*hours
    const market=marketAt(shops,now)
    assert.equal(market.weekend,true)
    assert.equal(market.theme,marketAt(shops,saturday).theme)
    assert.equal(new Set(market.picks).size,5)
    assert.deepEqual(market.picks,marketAt([...shops].reverse(),now+hours-1).picks)
    for(const {id} of market.picks)total.set(id,1+(total.get(id)||0))
  }
  assert.equal(total.size,8)
  for(const count of total.values())assert.equal(count,30)
  assert.equal(marketAt(shops,saturday+48*hours).weekend,false)
  assert.notEqual(marketAt(shops,saturday+48*hours).theme,marketAt(shops,saturday).theme)
  assert.equal(marketAt(shops.slice(0,2)).picks.length,2)
  assert.deepEqual(marketAt([]).picks,[])
})

test('手绘作品的透明格保留底色，同一幅画可以在橱窗与卡片重绘',()=>{
  const blank='px:'+'0'.repeat(256)
  const art=blank.slice(0,-1)+'f'
  assert.equal(isPixelArt(art),true)
  for(const value of [blank,art+'0',art.toUpperCase(),0])assert.equal(isPixelArt(value),false)
  const pixels=[]
  const ctx={save(){},restore(){},translate(){}}
  paintArt({ctx,rect:(...args)=>pixels.push(args)},art)
  assert.equal(pixels.length,1)
  assert.deepEqual(pixels[0].slice(0,4),[30,30,2,2])
})

test('示范花铺的采纳记录、装修改动与来信分开保留，不改居民存储', t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const local=new Map([['tk_user','resident']])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const shopId=101
  const guest=(action,parameters)=>tourAction(false,{shopId,action,...parameters})
  const owner=(action,parameters)=>tourAction(true,{shopId,action,...parameters})
  const design=tourState(true).studios[0].draft
  owner('create',{design})
  assert.ok(!tourState(false).shops.some(s=>s.id===shopId))
  owner('submit')
  owner('publish')
  assert.equal(tourState(false).shops[0].design.name,'雨停以后')
  resetTour()
  const name={kind:'name',text:'借一点晴',consent:true}
  const letter=guest('send',name).inbox[0]
  assert.throws(()=>guest('send',name))
  assert.equal(tourState(true).inbox[0].mine,false)
  owner('accept',{id:letter.id})
  assert.throws(()=>owner('accept',{id:letter.id}))
  const card=tourState(false).cards[0]
  assert.deepEqual([card.title,card.owner,card.author],['借一点晴','小禾','阿梨'])
  const draft=tourState(true).studios[0]
  const save=(design,revision)=>owner('save',{design,revision})
  const next={...draft.draft,awning:'honey'}
  save(next,draft.revision)
  assert.throws(()=>save(next,draft.revision))
  owner('submit')
  save({...next,title:'另一束花'},draft.revision+1)
  assert.notEqual(tourState(false).shops[0].design.awning,next.awning)
  owner('publish')
  assert.equal(tourState(false).shops[0].credit.title,name.text)
  owner('submit')
  owner('publish')
  assert.equal(tourState(false).shops[0].credit,null)
  owner('close')
  assert.ok(!tourState(false).shops.some(s=>s.id===shopId))
  assert.deepEqual(tourState(false).cards,[card])
  resetTour()
  assert.deepEqual([...local],[['tk_user','resident']])
})

test('产品送审只接受公开 HTTPS 域名并要求简介，普通作品可不填链接',()=>{
  const d={...floorPlan('studio'),name:'修图室',title:'裁剪图片'}
  assert.equal(d.activity,'none')
  assert.equal(validateWindow(d),'')
  for(const url of ['http://example.org','https://localhost','https://127.1','https://192.168.1.1',
    'https://[::1]/','https://demo.local','https://user@example.org','https://@example.org',
    'https://example.org/\u202Epath','javascript:alert(1)','//example.org','https:///example.org']){
    assert.equal(productURL(url),null,url)
    assert.ok(validateWindow({...d,url,description:'裁剪'}))
  }
  d.url='https://Example.org:443/app?mode=1#open'
  assert.equal(productURL(d.url).href,'https://example.org/app?mode=1#open')
  assert.ok(validateWindow(d))
  assert.equal(validateWindow({...d,description:'裁剪'}),'')
  for(const key of Object.keys(templates)){
    const sample=sampleProduct(key)
    assert.equal(sample.template,key)
    assert.equal(sample.activity,'none')
    assert.ok(productURL(sample.url))
    assert.equal(validateWindow(sample),'')
  }
})

test('八个独立门牌在名录、定位、步行中一致，空铺和替换的店主不会收到旧店访客',()=>{
  const {shops}=tourState(false)
  const street=streetFor(shops,'visit')
  assert.equal(street.filter(p=>p.shop).length,8)
  assert.equal(new Set(street.map(p=>p.id)).size,street.length)
  for(const [i,s] of shops.entries()){
    assert.equal(s.door,i+1)
    const located=shopLocation(s,'visit')
    assert.equal(located.query.locate,'1')
    const walk=shopLocation(s,'visit',true)
    assert.equal(walk.query.locate,undefined)
    const target=directoryVisit(walk.query)
    assert.deepEqual(street.find(p=>p.id===target.id).street,target.street)
    assert.equal(matchesPlot(shops,target),s)
    assert.equal(matchesPlot([{...s,id:999}],target),undefined)
    assert.equal(matchesPlot([{...s,door:9}],target),undefined)
  }
  assert.equal(streetFor([]).some(p=>p.shop),false)
  assert.deepEqual(street.find(p=>p.street.open).street,{open:'1'})
})
