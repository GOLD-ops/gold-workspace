import * as T from 'three'

// Three's default billboard tilts backwards into the wall behind the feet.
// Keep its screen size and UVs, but use the depth of the vertical plane
// through the feet. Foreground geometry still wins the normal depth test.
export function uprightDepth(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>',`
    vec2 foot = modelViewMatrix[3].yz;
    vec2 up = viewMatrix[1].yz;
    float forward = foot.x * up.y - foot.y * up.x;
    // Bound the correction when looking almost straight down.
    float reach = max(forward, max(0.01, -foot.y * 0.25));
    gl_Position.z += projectionMatrix[3].z * rotatedPosition.y * up.y / reach;
    #include <logdepthbuf_vertex>
  `)
}

export function traveler(scene,refresh){
  const girl=new T.Group()
  const loader=new T.TextureLoader()
  function sprite(url,w,h,fallback){
    const map=loader.load(url,refresh,undefined,()=>{
      if(fallback)loader.load(fallback,texture=>{
        map.image=texture.image
        map.needsUpdate=true
        refresh()
      })
    })
    map.colorSpace=T.SRGBColorSpace
    map.minFilter=T.LinearFilter
    const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.05}))
    s.material.onBeforeCompile=uprightDepth
    s.scale.set(w,h,1)
    s.renderOrder=2
    girl.add(s)
    return s
  }
  const avatars={}
  for(const id of ['boy','girl']){
    const figure=sprite('/resident-'+id+'.svg',1.4,2.1)
    figure.center.set(.5,.06)
    figure.material.map.magFilter=T.NearestFilter
    figure.material.map.minFilter=T.NearestFilter
    avatars[id]=figure
  }
  const shadow=new T.Mesh(new T.CircleGeometry(.56,32),new T.MeshBasicMaterial({color:0x321434,transparent:true,opacity:.33,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.017
  shadow.scale.y=.62
  girl.add(shadow)
  scene.add(girl)
  const frames=[[.006,.232],[.236,.488],[.497,.748],[.758,.993]]
  return {girl,pose(time,walking,avatar){
    if(avatar==='host'&&!avatars.host){
      avatars.host=sprite('/nanqi-traveler.webp',1.66,3.32,'/nanqi-traveler.png')
      avatars.host.center.set(.5,.038)
    }
    if (!Object.hasOwn(avatars, avatar)) avatar='girl'
    for(const id in avatars)avatars[id].visible=id===avatar&&!!avatars[id].material.map.image
    const figure=avatars[avatar]
    const angle=girl.userData.heading||0
    const side=Math.abs(Math.sin(angle))>.36
    const frame=!walking?0:side?1+Math.floor(time/168)%2:Math.cos(angle)<0?3:0
    const direction=walking&&side&&Math.sin(angle)<0?-1:1
    const [left,right]=avatar==="host"?frames[frame]:[frame/4,(frame+1)/4]
    const tex=figure.material.map
    if(avatar==='host')figure.scale.x=frame===0?1.52:1.66
    tex.offset.x=direction<0?right:left
    tex.repeat.x=(right-left)*direction
    figure.position.y=walking?Math.abs(Math.sin(time*.0187))*.087:0
  },disposeActor(){
    Object.values(avatars).forEach(a=>a.material.map.dispose())
  }}
}
