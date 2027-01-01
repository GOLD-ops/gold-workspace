import {ref,onMounted,onUnmounted,inject,watch} from 'vue'
import {api,getToken} from '../api'

export function useResidents(world){
  const total=ref(null), online=ref(null), neighbors=ref([]), away=ref([]), me=inject('resident')
  const tab=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
  let timer, pending, stopped=false, paused=false
  const sync=async()=>{
    if(stopped||paused||document.hidden||pending)return
    pending=new AbortController()
    const request=pending
    const timeout=setTimeout(()=>request.abort(),6500)
    try{
      const logged=!!getToken()&&!!world()
      const state=logged
        ? await api('/api/town/presence',{method:'POST',body:{tab,cells:world().track(),area:'world'},signal:request.signal})
        : await api('/api/town/count',{signal:request.signal})
      if(request.signal.aborted)return
      total.value=state.total
      online.value=state.online
      if(state.self){
        if(me.value && !me.value.avatar)me.value={...me.value,...state.self}
        world()?.setAvatar(state.self.avatar)
      }
      neighbors.value=state.others||[]
      away.value=state.away||[]
      world()?.refresh()
    }catch{
      if(!request.signal.aborted||!document.hidden){
        online.value=null
        neighbors.value=[]
        away.value=[]
      }
    }finally{
      clearTimeout(timeout)
      if(pending===request){
        pending=null
        if(!stopped&&!paused&&!document.hidden)timer=setTimeout(sync,getToken()?1100:18000)
      }
    }
  }
  function leave(){
    clearTimeout(timer)
    pending?.abort()
    pending=null
    neighbors.value=[]
    away.value=[]
    if(getToken() && world())api('/api/town/leave',{method:'POST',body:{tab},keepalive:true}).catch(()=>{})
  }
  function pause(value){
    if(paused===value)return
    paused=value
    if(value)leave()
    else visibility()
  }
  function visibility(){
    if(paused)return
    if(document.hidden)leave()
    else {clearTimeout(timer);sync()}
  }
  watch(me,user=>{
    if(!user)return
    world()?.setAvatar(user.is_admin?'host':user.avatar)
    clearTimeout(timer)
    sync()
  })
  onMounted(()=>{
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('pagehide',leave)
    sync()
  })
  onUnmounted(()=>{
    stopped=true
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('pagehide',leave)
    if(!paused)leave()
  })
  return {pause,total,online,neighbors,away,me,visibility}
}
