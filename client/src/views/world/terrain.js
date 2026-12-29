import * as T from 'three'
import { bank, elevation, river, roadDistance } from './layout.js'
import { makeSpring } from './spring.js'

export function rng(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function random(x,z){
  let n=Math.imul(x,2654435761)^Math.imul(z,1597334677)
  n=Math.imul(n^(n>>>15),2246822519)
  return ((n^(n>>>13))>>>0)/4294967296
}

// A nearest-sampled colour atlas keeps the stepping of the cobbles and tufts
// in world space. Zooming and rotating never changes which way they face.
function meadow(){
  const w=960,h=720,pixels=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++){
    const z=j/7.5-40
    for(let i=0;i<w;i++){
      const x=i/7.5-54,offset=(j*w+i)*4
      const coarse=random(i>>2,j>>2),r=random(i,j)
      const d=x<-30||x>51||z<-18||z>33?8:roadDistance(x,z)
      const grass=Math.sin(x*1.55+z*.9)+Math.cos(z*1.21-x*.72)+Math.sin(z*3.4+x*.4)*.5
      const stone=x>22||(x-9.5)**2+(z-19)**2<93
      let tone
      const edge=bank(x,z)
      if(edge<.48+coarse*.26)tone=0xc9ac79
      else if(d<.10+(coarse-.5)*.24+r*.12){
        const b=(j/3)|0,a=(i+((b%2)*2))
        const shade=random((a/5)|0,b)
        const seam=j%3===0||a%5===0
        if(stone){
          tone=seam?0xc9b1a1:shade<.28?0xdec2a8:shade<.6?0xe2d0b7:shade<.8?0xd9bfb4:0xecdac2
        }else{
          tone=coarse<.22?0xf3c383:0xfacd8b
          if(shade<.13)tone=seam?0xd69864:0xffdfac
          else if(r<.08)tone=r<.04?0xe4ac6f:0xffebb0
        }
      }else{
        const shift=grass+coarse*1.6+r*.5
        tone=shift<-.35?0x7ab745:shift<.75?0x90c443:shift<2?0xa2d449:0xb4dd52
        if(d<.46+r*.17)tone=coarse<.5?0xeabe74:0xcace53
        else if(r<.075)tone=r<.036?0xd6eb63:0x78af3e
      }
      pixels[offset]=tone>>16
      pixels[offset+1]=tone>>8
      pixels[offset+2]=tone
      pixels[offset+3]=255
    }
  }
  const tex=new T.DataTexture(pixels,w,h)
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  tex.magFilter=T.NearestFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

// The forest extends further east and west than along the stream.
const valleyWidth=1.32
function landscape(){
  const geo=new T.PlaneGeometry(128,96,256,192)
  geo.rotateX(-Math.PI/2)
  geo.translate(10,0,8)
  const {position,uv}=geo.attributes
  const colors=new Float32Array(position.count*3)
  for(let i=0;i<position.count;i++){
    const side=position.getX(i)-10,edge=position.getZ(i)-8
    // Extend the distant riverbanks under the hills without increasing the
    // mesh density or moving any of the walkable ground.
    const x=10+side+Math.sign(side)*22*T.MathUtils.smoothstep(Math.abs(side),44,64)
    const z=8+edge+Math.sign(edge)*16*T.MathUtils.smoothstep(Math.abs(edge),36,48)
    const radius=Math.hypot((x-10)/valleyWidth,z-8)
    const rim=T.MathUtils.smoothstep(radius,39,62)
    // Round off both ends of the stream inside the forest.
    const shore=Math.abs(z-8)>39 ? T.MathUtils.smoothstep(Math.abs(z-8)+Math.min(5,.74*(x-river(z))**2),44,53) : 0
    const y=elevation(x,z)-12*T.MathUtils.smoothstep(radius,56,64)+.92*shore
    position.setXYZ(i,x,y,z)
    uv.setXY(i,(x+54)/128,(z+40)/96)
    colors[i*3]=1-.73*rim
    colors[i*3+1]=1-.48*rim
    colors[i*3+2]=1+.42*rim
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map:meadow(),vertexColors:true}))
  mesh.receiveShadow=true
  return mesh
}

function ridge(scene,rand,r,base,color){
  const segments=156,points=[],colors=[],indices=[]
  const tint=new T.Color(color)
  for(let i=0;i<=segments;i++){
    const a=(i%segments)*Math.PI*2/segments
    const bend=3*Math.sin(a*5+r)+2*Math.sin(a*9-r)
    const rise=base*(.55+.4*Math.sin(a*7+r)**2+.27*Math.cos(a*14)**2+rand()*.18)
    for(const [d,h,light] of [[-16,-3,.62],[-6,rise*.58,.82],[1,rise,1.13],[16,-2,.82]]){
      const distance=r+d+bend
      points.push(10+Math.cos(a)*distance*valleyWidth,h,8+Math.sin(a)*distance)
      colors.push(...tint.clone().multiplyScalar(light).toArray())
    }
    if(i===segments)continue
    for(let k=i*4;k<i*4+3;k++)indices.push(k,k+4,k+1,k+1,k+4,k+5)
  }
  points.copyWithin(-12,0,12)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  const material=new T.MeshLambertMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide})
  // Let the outer peaks fade into the sky on the near side of an aerial view too.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        float radius = length((position.xz - vec2(10.,8.)) / vec2(${valleyWidth},1.));
        float mist = smoothstep(49.,105.,radius);
        float range = length(cameraPosition-vec3(10.,2.,8.));
        vFogDepth = max(vFogDepth, range*smoothstep(36.,68.,range) + mist*78.);
      #endif
    `)
  }
  const mountain=new T.Mesh(g,material)
  scene.add(mountain)
}

const skyShader=`
  varying vec3 vDirection;
  uniform float night;
  float noise(vec2 at){
    return fract(sin(dot(at,vec2(15.31,79.21)))*39437.3);
  }
  float gridNoise(vec2 p){
    vec2 f=fract(p);
    f=f*f*(3.0-2.0*f);
    vec2 i=floor(p);
    return mix(mix(noise(i),noise(i+vec2(1.,0.)),f.x),mix(noise(i+vec2(0.,1.)),noise(i+1.),f.x),f.y);
  }
  void main(){
    vec3 ray=normalize(vDirection);
    float high=clamp(ray.y*6.5+.2,0.,1.);
    vec3 dawn=mix(vec3(.48,.84,1.),vec3(.048,.48,.96),high);
    vec3 twilight=mix(vec3(.044,.11,.30),vec3(.004,.011,.073),high);
    vec3 col=mix(dawn,twilight,night);
    vec2 p=floor(ray.xz/max(.09,ray.y+.16)*120.)/65.;
    float c=gridNoise(p)+gridNoise(p*2.6)*.34+gridNoise(p*6.)*.09;
    if(c>.86)col=mix(col,mix(vec3(.94,.97,1.),vec3(.067,.12,.31),night),(c>.94?1.:.56)*smoothstep(-.18,0.,ray.y));
    col=mix(col,mix(vec3(.328,.76,.974),vec3(.03,.065,.23),night),smoothstep(.12,.4,-ray.y));
    if(night>.5){
      vec2 stars=floor(ray.xz/(abs(ray.y)+.4)*220.);
      if(noise(stars)>.9987)col+=.64;
      vec2 moon=(ray.xy-vec2(-.286,.054))*41.;
      if(ray.z<0.&&length(moon)<1.&&length(moon-vec2(.32,.28))>.88)col=vec3(1.,.78,.34);
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`

const waterShader=`
  uniform float time,night;
  varying vec2 world;
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.,289.)))*45758.5);}
  void main(){
    vec2 p=floor(world*10.)*.1;
    float s=sin(p.x*6.7+sin(p.y*3.-time)*1.4)+cos(p.y*7.-time*1.9)*.8+sin(p.x*2.8+p.y*4.-time);
    vec3 col=mix(vec3(.012,.53,.63),vec3(.02,.74,.77),clamp(s*.4+.5,0.,1.));
    col=mix(col,vec3(.012,.14,.30)+vec3(0.,.04,.047)*s,night);
    if(s>1.94||hash(floor(vec2(p.x*2.,p.y*9.-time*2.)))>.975)col=mix(col,vec3(.75,1.,1.),.8-.3*night);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`

export function makeTerrain(scene,lite){
  const land=landscape()
  scene.add(land)
  const rand=rng(18)
  ridge(scene,rand,62,7,0x549575)
  ridge(scene,rand,76,10,0x70a7ab)
  ridge(scene,rand,94,13,0x85abc9)
  scene.fog=new T.Fog(0x9be2fc,34,110)
  const night={value:0},time={value:0}
  makeSpring(scene,time,night)
  const sky=new T.Mesh(new T.SphereGeometry(148,28,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{night},
    vertexShader:'varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:skyShader
  }))
  const water=new T.Mesh(new T.PlaneGeometry(23,119),new T.ShaderMaterial({
    uniforms:{time,night},
    vertexShader:'varying vec2 world;void main(){world=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:waterShader
  }))
  water.rotation.x=-Math.PI/2
  water.position.set(-2,-.155,8)
  const light=new T.HemisphereLight(0xfffaff,0xc6e2bf,1.89)
  const sun=new T.DirectionalLight(0xfff3dc,2.03)
  sun.position.set(-20,53,32)
  sun.target.position.set(8,0,7)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(lite?1024:2048)
  Object.assign(sun.shadow.camera,{left:-46,right:46,bottom:-37,top:37,near:1,far:132})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.055
  sun.shadow.bias=-.00025
  scene.add(water,sky,light,sun,sun.target)
  const dayColors=[0xfffaff,0xc6e2bf,0xfff3dc,0x9be2fc]
  const darkColors=[0x96b9ff,0xb4a3df,0x8fb2ff,0x304884]
  return {
    land,
    tick(now,cam,range=0){
      time.value=now*.001
      sky.position.copy(cam.position)
      const extra=Math.max(0,range-33)
      sky.scale.setScalar(1+extra/148)
      scene.fog.near=34+extra
      scene.fog.far=110+extra
    },
    illuminate(dark){
      night.value=dark?1:0
      light.intensity=dark ? .81:1.89
      sun.intensity=dark ? .95:2.03
      const palette=dark?darkColors:dayColors
      light.color.setHex(palette[0])
      light.groundColor.setHex(palette[1])
      sun.color.setHex(palette[2])
      scene.fog.color.setHex(palette[3])
    },
    dispose(){sun.shadow.dispose()}
  }
}
