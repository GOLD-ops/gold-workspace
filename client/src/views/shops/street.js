import { computed, reactive, ref, provide, inject, watch, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { tourState, tourAction } from './tour'
import { marketAt } from './catalog'
import { shopLocation } from '../world/street'

const streetKey = Symbol('windchime')
export const useStreet=()=>inject(streetKey)

export function provideStreet(){
  const route=useRoute(), router=useRouter()
  const session=inject('townSession')
  const state=ref(null),demo=ref(false),owner=ref(false)
  const loading=ref(true),error=ref(''),notice=ref(''),pending=ref(false)
  const now=ref(Date.now())
  const arrival=ref(null)
  let timer, sequence=0
  const clock=setInterval(()=>{now.value=Date.now()},60000)
  onUnmounted(()=>{clearInterval(clock);clearTimeout(timer);sequence++})
  function toast(message){
    notice.value=message
    clearTimeout(timer)
    timer=setTimeout(()=>{notice.value=''},3600)
  }
  const directory=computed(()=>state.value?.shops||[])
  const market=computed(()=>marketAt(directory.value,now.value))
  const page=computed(()=>route.query.open?'start':route.query.page||(route.query.shop||route.query.stall||route.query.door?'shop':'directory'))
  const id=computed(()=>Number(route.query.shop))
  const current=computed(()=>{
    const q=route.query
    if(q.shop)return directory.value.find(s=>s.id===id.value&&(!q.door||s.door===Number(q.door)))
    if(q.stall||q.door)return directory.value.find(s=>s.id===arrival.value)
  })
  const studio=computed(()=>state.value?.studios.find(s=>s.id===id.value))
  const mine=computed(()=>state.value?.studios.find(s=>s.role==='owner'))
  const login=computed(()=>({path:'/login',query:{redirect:page.value==='start'?'/street?open=1':(demo.value?'/street':route.fullPath)}}))
  const tour=()=>demo.value?(owner.value?'owner':'visit'):'off'
  function locate(s,walk=false){
    return router.replace(shopLocation(s,tour(),walk))
  }
  function close(){
    // From the map the entire street occupies one history entry. A shared
    // shop URL has no previous canvas, so exit at the published door.
    if(session.cached&&history.state?.back?.split(/[?#]/)[0]==='/')return router.back()
    if(current.value)return locate(current.value)
    return router.replace({path:'/',query:{locate:'street',tour:tour()}})
  }
  async function share(s){
    const path=router.resolve({path:'/street',query:{shop:s.id,...(demo.value?{tour:'visit'}:{})}}).href
    const url=new URL(path,location.origin).href
    try{
      if(navigator.share){
        await navigator.share({title:s.design.name,url})
        return
      }
      await navigator.clipboard.writeText(url)
      toast('店铺链接已复制')
    }catch(error){
      if(error.name!=='AbortError')window.prompt('复制店铺链接',url)
    }
  }
  function go(page='directory',shop,extra={}){
    const query={page, ...extra}
    if(shop)query.shop=String(shop)
    query.tour=tour()
    return router.replace({path:'/street',query})
  }
  function switchMode(tour, page='directory', shop, extra={}){
    return router.replace({path:'/street',query:{tour,page,shop:shop?String(shop):undefined,...extra}})
  }
  async function load(){
    const n=++sequence
    const q=route.query
    notice.value=''
    const explicit=q.tour==='visit'||q.tour==='owner'
    // The vacant shop always offers account sign-in before local decoration.
    const automatic=!q.tour&&!q.shop&&!q.open
    error.value=''
    loading.value=true
    try{
      const data=explicit?null:await api('/api/shops')
      if(n!==sequence)return
      demo.value=explicit||(automatic&&!data.me&&!data.shops.length)
      owner.value=q.tour==='owner'||(demo.value&&!!q.open)
      state.value=demo.value?tourState(owner.value):data
      // An hourly stall change must never redirect an unfinished letter to a different owner.
      arrival.value=q.stall?market.value.picks[Number(q.stall)-1]?.id:directory.value.find(s=>s.door===Number(q.door))?.id
      if(page.value==='shop'&&current.value&&!current.value.role&&state.value.me){
        const target=current.value.id
        const updated=await dispatch({action:'visit',shopId:target})
        if(n===sequence)state.value=updated
      }
    }catch(e){
      if(n===sequence)error.value=e.message
    }finally{if(n===sequence)loading.value=false}
  }
  const dispatch=body=>demo.value?tourAction(owner.value,body):api('/api/shops',{method:'POST',body})
  async function act(action, args={}){
    if(pending.value)throw Error('请稍候，上一次操作还在保存')
    const n=++sequence
    pending.value=true
    try{
      const result=await dispatch({action,shopId:id.value,...args})
      if(n===sequence)state.value=result
      return result
    }finally{pending.value=false}
  }
  async function run(action,args={},message){
    try{
      const result=await act(action,args)
      if(message)toast(message)
      return result
    }catch(e){toast(e.message);return null}
  }
  watch(()=>route.fullPath,()=>{if(route.name==='street')load()},{immediate:true})
  const street=reactive({state,demo,owner,current,studio,mine,page,id,directory,market,notice,error,pending,loading,login,
    go,load,switchMode,run,act,toast,locate,close,share})
  provide(streetKey,street)
  return street
}
