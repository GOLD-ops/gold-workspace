// One move consists of two different, unlit lanterns. Positions are stable
// within a round so that screen reader users can revisit a known symbol.
export const symbols=['弯月','金星','萤火虫','桃花','银河','新叶']
export const recordKey='nanqi:firefly:best:v1'

export function deal(rng=Math.random){
  const deck=[...symbols,...symbols]
  for(let i=deck.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    const copy=deck[i]
    deck[i]=deck[j]
    deck[j]=copy
  }
  return {deck,moves:0,lit:[],open:[]}
}

export function turn(round,index){
  const {open,lit,deck}=round
  if(!deck[index]||open.length===2||open.includes(index)||lit.includes(index))return
  open.push(index)
  if(open.length===1)return 'first'
  round.moves++
  if(deck[open[0]]!==deck[index])return 'miss'
  lit.push(...open)
  round.open=[]
  return lit.length===deck.length?'complete':'match'
}

export function readBest(){
  try{
    const value=Number(localStorage.getItem(recordKey))
    if(Number.isSafeInteger(value)&&value>=symbols.length)return value
  }catch{ /* The round is playable even if browser storage is blocked. */ }
  return null
}

export function saveBest(moves,current){
  const best=Math.min(readBest()??Infinity,current??Infinity,moves)
  try{localStorage.setItem(recordKey,String(best))}catch{ /* Keep the session score. */ }
  return best
}
