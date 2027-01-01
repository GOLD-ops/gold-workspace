<template>
  <div class="photo-studio" @dragover.prevent @drop.prevent="pick($event.dataTransfer.files[0])">
    <input ref="picker" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="picked">
    <div v-if="!source" class="drop">
      <svg viewBox="0 0 36 28" width="96" shape-rendering="crispEdges" aria-hidden="true">
        <path fill="#492b39" d="M1 6h5V3h5v3h2V1h12v5h10v19H1z"/>
        <path fill="#ed9f44" d="M3 8h30v15H3zM15 3h8v6h-8z"/>
        <path fill="#fff3bc" d="M3 8h30v4H3zM7 4h3v2H7z"/>
        <path fill="#563448" d="M3 14h30v5H3zM14 8h10v3h3v9h-3v3H14v-3h-3v-9h3z"/>
        <path fill="#387486" d="M16 10h6v2h3v6h-3v3h-6v-3h-3v-6h3z"/>
        <path fill="#aff5db" d="M15 12h4v3h-4zM6 9h3v2H6z"/>
      </svg>
      <button class="btn primary choose" :disabled="busy" @click="picker.click()">选择图片</button>
      <small>也可拖入一张 JPG、PNG 或 WebP，最大 25 MB</small>
      <button class="link sample" :disabled="busy" @click="sample">用小镇风景试一试 ›</button>
    </div>
    <template v-else>
      <div class="proof">
        <button class="proof-image" :aria-label="showOriginal?'查看处理效果':'查看原图'" @click="compare=!compare">
          <img :src="showOriginal?source.url:result" alt="照片预览">
          <span>{{showOriginal?'原图':'效果'}} · 点图对比</span>
        </button>
        <div class="stack">
          <div><b>{{source.name}}</b><br><small>原图 {{source.width}} × {{source.height}} · {{size(source.bytes)}}</small></div>
          <div class="actions">
            <button class="link" @click="picker.click()">换张图</button>
            <button class="link" @click="clear">移除</button>
          </div>
        </div>
      </div>
      <div class="settings">
        <label>最长边（像素）
          <input type="number" min="1" :max="maximum" step="1" v-model.number="edge" inputmode="numeric">
        </label>
        <div class="format" role="group" aria-label="保存格式">
          <button v-for="f in ['WebP','JPEG']" :key="f" class="btn" :aria-pressed="format===f" @click="format=f">{{ f }}</button>
        </div>
      </div>
      <label class="quality">画质 {{quality}}%
        <input type="range" v-model.number="quality" min="10" max="100" step="1">
      </label>
      <small>{{format==='JPEG'?'JPEG 将透明区域填为白色':'WebP 保留透明背景'}} · 等比缩放，最长边不超过 {{maximum}} 像素</small>
      <div v-if="result" class="result" aria-live="polite">
        <span><b>{{width}} × {{height}} · {{size(bytes)}}</b><br>
          <small>{{ savings>0?'节省 '+savings+'%':bytes>source.bytes?'比原图更大，可降低画质':'大小与原图接近' }}</small>
        </span>
        <a class="btn primary download" :href="result" :download="fileName">下载 {{format}}</a>
      </div>
    </template>
    <div v-if="busy" role="status">正在处理图片…</div>
    <div v-if="error" role="alert" class="warning">{{error}}</div>
    <small>处理全程在本机完成，照片不会上传。请保留原图。</small>
  </div>
</template>
<script setup>
import {computed,ref,shallowRef,watch,onBeforeUnmount} from 'vue'

const picker=ref(null),source=shallowRef(null),result=ref(''),compare=ref(false)
const format=ref('WebP'),quality=ref(80),edge=ref(1600)
const busy=ref(false),error=ref(''),bytes=ref(0),width=ref(0),height=ref(0)
const maximum=computed(()=>source.value?Math.min(4096,Math.max(source.value.width,source.value.height)):0)
const showOriginal=computed(()=>compare.value||!result.value)
const savings=computed(()=>Math.round((1-bytes.value/source.value.bytes)*100))
const fileName=computed(()=>source.value.name.replace(/\.[^.]*$/,'')+'-'+width.value+'x'+height.value+(format.value==='WebP'?'.webp':'.jpg'))
const size=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB'
let job=0,read=0,timer
function discard(){
  job++
  clearTimeout(timer)
  if(result.value)URL.revokeObjectURL(result.value)
  result.value=''
  compare.value=false
}
function clear(){
  read++
  discard()
  if(source.value)URL.revokeObjectURL(source.value.url)
  source.value=null
  busy.value=false
  error.value=''
}
onBeforeUnmount(clear)
function picked(e){
  const file=e.target.files[0]
  e.target.value=''
  if(file)pick(file)
}
async function sample(){
  const n=++read
  busy.value=true
  try{
    const r=await fetch('/goldvale.webp')
    if(!r.ok)throw Error()
    const blob=await r.blob()
    if(n===read)await pick(new File([blob],'楠栖镇.webp',{type:'image/webp'}))
  }catch{
    if(n===read){busy.value=false;error.value='示例暂时不可用，请选择自己的图片。'}
  }
}
async function pick(file){
  const n=++read
  busy.value=false
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>25*1024**2){
    error.value='请选择 25 MB 以内的 JPG、PNG 或 WebP。'
    return
  }
  busy.value=true
  error.value=''
  const image=new Image()
  const url=URL.createObjectURL(file)
  try{
    image.src=url
    await image.decode()
    if(n!==read)return
    const {naturalWidth:w,naturalHeight:h}=image
    if(!w||!h||w*h>50000000){error.value='请选择 5000 万像素以内的照片。';return}
    if(source.value)URL.revokeObjectURL(source.value.url)
    source.value={image,url,name:file.name,bytes:file.size,width:w,height:h}
    edge.value=Math.min(maximum.value,1600)
  }catch{
    if(n===read)error.value='图片无法读取，请换一张试试。'
  }finally{
    if(source.value?.url!==url)URL.revokeObjectURL(url)
    if(n===read)busy.value=false
  }
}
watch([source,format,quality,edge],([src,fmt,q,pixels])=>{
  discard()
  if(!src)return
  busy.value=false
  if(!Number.isInteger(pixels)||pixels<1||pixels>maximum.value){
    error.value='最长边请填写 1 至 '+maximum.value+' 的整数。'
    return
  }
  const n=job
  error.value=''
  busy.value=true
  timer=setTimeout(async()=>{
    const canvas=document.createElement('canvas')
    try{
      const ratio=pixels/Math.max(src.width,src.height)
      canvas.width=Math.max(1,Math.round(src.width*ratio))
      canvas.height=Math.max(1,Math.round(src.height*ratio))
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingQuality='high'
      if(fmt==='JPEG'){ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)}
      ctx.drawImage(src.image,0,0,canvas.width,canvas.height)
      const mime=fmt==='JPEG'?'image/jpeg':'image/webp'
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,q/100))
      if(n!==job)return
      if(blob?.type!==mime)throw Error()
      bytes.value=blob.size
      width.value=canvas.width
      height.value=canvas.height
      result.value=URL.createObjectURL(blob)
    }catch{
      if(n===job)error.value='当前浏览器处理失败，请改用 JPEG 或缩小尺寸。'
    }finally{
      canvas.width=canvas.height=0
      if(n===job)busy.value=false
    }
  },160)
})
</script>
<style scoped>
.photo-studio input[hidden]{display:none}
.photo-studio{display:grid;grid-template-columns:minmax(0,1fr);gap:15px;min-width:0}
.drop{display:grid;justify-items:center;gap:13px;text-align:center;padding:clamp(14px,4vw,35px) 10px 18px;background:#ffe4ab7a;border:2px dashed #b67949;border-radius:10px}
.choose{width:min(88%,240px)}
.proof{display:grid;grid-template-columns:1.3fr 1fr;align-items:center;gap:16px}
.proof-image{padding:0;background:repeating-conic-gradient(#f9edcb 0 25%, #fffaeb 0 50%) 50%/16px 16px;border:2px solid #5d3442;border-radius:6px;overflow:hidden;position:relative;cursor:pointer}
.proof-image img{width:100%;height:clamp(130px,23vh,220px);object-fit:contain;display:block}
.proof-image span{position:absolute;left:7px;bottom:6px;background:#422234de;color:white;font-size:12px;padding:3px 6px;border-radius:3px}
.settings,.format,.quality,.result{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:11px}
.settings{align-items:end}
.settings label{min-width:105px;flex:1}
.settings input{min-width:0}
.photo-studio .quality input[type=range]{flex:1;min-width:98px;accent-color:var(--tea);padding:0;border:0;box-shadow:none;margin:0;cursor:pointer;background:none}
.result{border-top:2px dashed #d79a65;padding-top:15px}
@media(max-width:520px){.proof{grid-template-columns:1fr;gap:8px}.proof .stack{gap:1px}.proof .stack b{font-size:13px}.settings .btn{padding-inline:7px}.format{gap:6px}}
</style>
