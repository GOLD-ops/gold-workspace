import * as T from 'three'
import { elevation, river } from './layout.js'

// The banks rise into the existing hills. The water spills across two stone
// shelves, with one continuous flow coordinate through both drops.
export function makeSpring(scene,time,night) {
  const rocks = []
  const stone = [0x646779,0x81828b,0x99a09e,0x929092]
  const moss = [0x5f963f,0x83b348,0x7cae51]
  const leaves = [0x20674d,0x38844c,0x69ac42]
  const add = (x,y,z,w,h,d,tint) => rocks.push({x,y,z,w,h,d,tint})
  for (const side of [-1,1]) {
    for (let i=0; i<5; i++) {
      const z = -26.15+i*.62
      const x = river(z)+side*(1.39+i*.26)
      const base = elevation(x,z)
      const crest = 4.05-.81*i+.22*Math.sin(i+side)
      add(x,(base+crest)/2,z,.94,(crest-base)/2+.44,.97,stone[(i+2+side)%4])
      add(x,crest+.11,z,.89,.32,.93,moss[i%3])
      const bank = x+side*1.28
      const ground = elevation(bank,z)
      add(bank,ground+.3,z,1.41,1.64-i*.15,1.14,stone[i%4])
      for (let k=0;k<3;k++) {
        add(bank+side*k*.56,Math.max(crest-.28,ground+1)+.16*k,z-.19*k,
          .91,.85-.1*k,.98,leaves[(i+k)%3])
      }
    }
  }
  for (const [z,h,w] of [[-26.38,3.31,1.99],[-25.25,1.57,2.23],[-24.06,.49,2.35]]) {
    add(river(z),h/2-.38,z,w,h/2+.5,.86,stone[0])
  }
  const bank = new T.InstancedMesh(new T.DodecahedronGeometry(1),
    new T.MeshLambertMaterial({flatShading:true}),rocks.length)
  const pose = new T.Object3D()
  rocks.forEach(({x,y,z,w,h,d,tint},i)=>{
    pose.position.set(x,y,z)
    pose.rotation.set(.08*Math.sin(i),i*1.726,.08*Math.cos(i))
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    bank.setMatrixAt(i,pose.matrix)
    bank.setColorAt(i,new T.Color(tint))
  })
  bank.castShadow = bank.receiveShadow = true
  scene.add(bank)

  const positions = [], uv = [], indices = []
  // z, surface height, half width
  const profile = [
    [-26.98,3.38,1.11],[-25.88,3.36,1.24],[-25.61,3.14,1.21],
    [-25.27,1.76,1.32],[-25.13,1.66,1.56],[-24.59,1.62,1.63],
    [-24.32,1.36,1.61],[-24.13,.64,1.68],[-23.54,.56,1.81],
    [-23.32,.32,1.82],[-23.13,-.12,1.91],[-23,-.18,1.99],
  ]
  let length = 0
  profile.forEach(([z,y,r],i)=>{
    if (i) length += Math.hypot(y-profile[i-1][1],z-profile[i-1][0])
    for (const s of [-1,1]) {
      positions.push(river(z)+s*r,y,z)
      uv.push(s,length)
    }
    if (i) {
      const k = i*2
      indices.push(k-2,k,k-1,k-1,k,k+1)
    }
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  const curtain = new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{time,night},side:T.DoubleSide,
    vertexShader:`
      varying vec2 stream;
      varying float level;
      void main(){
        stream=uv; level=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 stream;
      varying float level;
      uniform float time,night;
      void main(){
        float lane=floor(stream.x*17.);
        float roll=floor(stream.y*12.-time*21.)*.25;
        float crest=min(abs(level-1.68),min(abs(level-.58),abs(level+.11)));
        float surge=sin(roll+lane*1.72)*.5+.5;
        float foam=1.-smoothstep(.035,.155,crest+.05*sin(lane*4.+time*5.));
        vec3 col=mix(vec3(.026,.49,.63),vec3(.19,.79,.85),surge);
        col=mix(col,vec3(.024,.16,.34)+vec3(.014,.09,.13)*surge,night);
        float mist=max(foam,.78*step(.955,surge));
        gl_FragColor=vec4(mix(col,vec3(.85,1.,1.),mist*(.96-night*.56)),1.);
        #include <colorspace_fragment>
      }
    `,
  }))
  scene.add(curtain)
}
