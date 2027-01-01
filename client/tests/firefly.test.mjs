import test from 'node:test'
import assert from 'node:assert/strict'
import { deal, turn, symbols, readBest, saveBest, recordKey } from '../src/views/shops/official/FireflyGame.js'

test('每个图案成对，连续点击同一盏灯或已经点亮的灯不会计步',()=>{
  const r=deal(()=>.5)
  assert.equal(r.deck.length,12)
  for(const symbol of symbols)assert.equal(r.deck.filter(item=>item===symbol).length,2)
  assert.equal(turn(r,0),'first')
  assert.equal(turn(r,0),undefined)
  assert.equal(r.moves,0)
  assert.equal(turn(r,r.deck.lastIndexOf(r.deck[0])),'match')
  assert.equal(turn(r,0),undefined)
  assert.equal(r.moves,1)
  assert.deepEqual(r.open,[])
})

test('两图案不匹配时等待盖灯，配齐后停止计步，重玩时清空状态',()=>{
  const r=deal(()=>.99)
  turn(r,0)
  assert.equal(turn(r,1),'miss')
  assert.equal(turn(r,2),undefined)
  assert.deepEqual(r.open,[0,1])
  r.open=[]
  for(const [i,symbol] of symbols.entries()){
    assert.equal(turn(r,r.deck.indexOf(symbol)),'first')
    assert.equal(turn(r,r.deck.lastIndexOf(symbol)),i===symbols.length-1?'complete':'match')
  }
  assert.equal(r.moves,7)
  assert.equal(turn(r,0),undefined)
  assert.equal(r.moves,7)
  const next=deal(()=>.1)
  assert.deepEqual(next.lit,[])
  assert.equal(next.moves,0)
  assert.notDeepEqual(next.deck,r.deck)
})

test('只保存较少的步数，存储不可用时保留本局成绩',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const data=new Map([[recordKey,'1']])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }})
  assert.equal(readBest(),null)
  assert.equal(saveBest(8,null),8)
  assert.equal(saveBest(12,null),8)
  assert.equal(saveBest(7,8),7)
  assert.equal(readBest(),7)
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('存储受限')}})
  assert.equal(readBest(),null)
  assert.equal(saveBest(9,7),7)
})
