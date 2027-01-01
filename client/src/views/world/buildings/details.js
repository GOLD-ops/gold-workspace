export const wood=0x875035, edge=0x513034, honey=0xd88642, ivory=0xffecba
export const gold=0xffc048, stone=0xd7b8a1, glass=0x85d8ed
const halfPi=Math.PI/2
export const both=[-1,1]

// A roundel facing the viewer, in the current wall's local coordinates.
export function disc(p,x,y,z,r,c,depth=.06,n=12) {
  p.at(x,y,z,0,halfPi).cylinder(0,0,0,r,r,depth,c,n)
}
export function arch(p,x,y,z,r,bar,deep,tint,segments=10) {
  const xy=i=>[x+r*Math.cos(Math.PI*i/segments),y+r*Math.sin(Math.PI*i/segments),z]
  for(let i=0;i<segments;i++) p.beam(xy(i),xy(i+1),bar,deep,tint)
}
function fanlight(p,y,r,color) {
  const xy=i=>[r*Math.cos(Math.PI*i/10),y+r*Math.sin(Math.PI*i/10),.079]
  const uv=i=>[.5+.5*Math.cos(Math.PI*i/10),Math.sin(Math.PI*i/10)]
  for(let i=0;i<10;i++) p.face([[0,y,.079],xy(i),xy(i+1)],glass,'glass',[[.5,0],uv(i),uv(i+1)])
  for(const a of [1,2,3]) {
    p.beam([0,y,.12],[r*Math.cos(a*Math.PI/4),y+r*Math.sin(a*Math.PI/4),.12],.057,.065,color)
  }
  arch(p,0,y,.09,r,.16,.17,color)
}

export function door(p,{color=wood,frame=edge,wide=false,round=true}={}) {
  const w=wide?1.94:1.55, h=round?2.04:2.42
  // Three courses of pale stone and two inset wooden leaves.
  for(let j=0;j<3;j++) p.box(0,.062+j*.124,.32-j*.09,w+.7-.16*j,.124,.84-.18*j,stone,'stone')
  const q=p.at(0,.372,0)
  q.box(0,h/2,.039,w+.24,h,.13,frame)
  if(round) fanlight(q,h,w/2+.024,frame)
  for(const s of both) {
    const x=s*w/4
    q.box(x,h/2,.113,w/2-.04,h-.08,.095,color,'timber')
    q.box(x,h-.6,.17,w/2-.22,.84,.04,edge)
    q.box(x,h-.59,.191,w/2-.295,.75,.04,glass,'glass')
    q.box(x,h-.59,.226,.044,.76,.055,frame)
    q.box(x,h-.59,.226,w/2-.24,.054,.055,frame)
    q.box(x,.46,.17,w/2-.22,.6,.062,frame)
    q.box(x,.46,.202,w/2-.32,.49,.036,color,'timber')
    q.box(s*(w/2+.086),h/2,.12,.145,h+.08,.19,frame,'timber')
    q.box(s*.128,.925,.218,.1,.25,.056,edge)
    disc(q,s*.128,.93,.267,.064,gold,.06,8)
  }
  q.box(0,h,.142,w+.36,.13,.23,frame)
  q.box(0,h+.04,.27,w+.25,.04,.034,honey)
}

export function windowFrame(p,w,h,{frame=wood,round=false,shutters=false,books=false,grid=2}={}) {
  p.box(0,h/2,.018,w+.18,h+.18,.085,edge)
  p.box(0,h/2,.075,w-.06,h-.06,.055,glass,'glass')
  if(round) fanlight(p,h,w/2,frame)
  for(const s of both) {
    p.box(s*w/2,h/2,.11,.128,h+.15,.15,frame,'timber')
    if(shutters) {
      const x=s*(w/2+.24)
      p.box(x,h/2,.063,.32,h,.09,frame,'timber')
      for(const j of [.15,.85]) p.box(x,h*j,.135,.35,.08,.055,honey)
      p.beam([x-.12,h*.21,.136],[x+.12,h*.79,.136],.07,.04,honey)
    }
  }
  for(let i=1;i<grid;i++) p.box(w*(i/grid-.5),h/2,.139,.069,h,.09,frame)
  p.box(0,h,.112,w+.16,.132,.16,frame)
  p.box(0,h*.53,.138,w,.073,.09,frame)
  p.box(0,-.014,.131,w+.33,.14,.32,frame)
  p.box(0,.05,.176,w+.38,.052,.3,ivory)
  if(books) bookshelves(p.at(0,.05,.155),w-.14,h-.12,3)
}

const bindings=[0xbd4934,0xf7b53a,0x429690,0x43658d,0xb65852,0xe69544,0x49714b,0x86528b,ivory]
export function bookshelves(p,w,h,rows) {
  const count=Math.floor(w/.158), thick=w/count, unit=h/rows
  p.box(0,h/2,0,w,h,.065,edge)
  for(let r=0;r<rows;r++) {
    for(let i=0;i<count;i++) {
      const shade=(i*5+r*7+i*r)%bindings.length
      const y=(unit-.105)*(.73+.27*((i*7+r*5)%11)/10)
      const x=-w/2+(i+.5)*thick
      p.box(x,unit*r+y/2+.04,.069,thick-.018,y,.13,bindings[shade])
      if((i+r)%3===0) p.inlay(x,unit*r+y-.04,.143,thick*.8,.035,ivory)
    }
    p.box(0,r*unit,.115,w+.08,.075,.245,wood,'timber')
  }
}

const shades=[0x397441,0x609736,0x89bb38,0x529551]
const flowers=[0xff78a5,0xfff8ec,0xffbe31,0xc880ff,0x7aabff]
export function planter(p,w,palette=0) {
  p.box(0,0,.02,w,.256,.31,wood,'timber')
  p.box(0,.111,.018,w+.08,.08,.37,honey)
  const count=Math.ceil(w/.16)
  for(let j=0;j<count;j++) {
    const x=w*((j+.5)/count-.5), y=.212+.054*((j*3)%5)
    p.box(x,y-.057,.066,.226,.23,.29,shades[(j+palette)%4])
    if(j%4===1) p.box(x,.063,.217,.17,.22,.106,shades[(j+2)%4])
    else {
      const c=flowers[(palette+j%2)%flowers.length]
      p.box(x,y+.067,.12,.145,.137,.19,c)
      p.box(x,y+.087,.216,.061,.062,.026,0xffcf52)
    }
  }
}

// Leafy, tapering strands, meant to hang from windows, gables and eaves.
export function vine(p,drop,petals=0) {
  for(let i=0;i<drop;i++) {
    const x=.104*Math.sin(i*1.31), z=.062+.043*Math.cos(i)
    p.box(x,-i*.169,z,.226,.218,.2,shades[i%4])
    const s=i%2?1:-1
    p.box(x+s*.138,-i*.169+.05,z+.06,.162,.131,.176,shades[(i+2)%4])
    if(i%3===1) {
      p.box(x,-i*.169,z+.137,.167,.16,.11,flowers[petals])
      p.box(x,-i*.169-.12,z+.132,.091,.1,.076,flowers[petals])
    }
  }
}
export function pot(p,petals=0) {
  p.cylinder(0,.23,0,.25,.346,.46,0xc3693d)
  p.cylinder(0,.45,0,.37,.37,.126,0xed9953)
  p.cylinder(0,.6,0,.31,.244,.32,0x53872e,7)
  for(let j=0;j<7;j++) {
    const q=p.at(0,.6,0,j*2*Math.PI/7)
    q.box(0,.082,.258,.212,.28,.204,shades[j%4])
    q.box(0,.207+j%2*.121,.236,.176,.173,.164,flowers[(petals+j%2)%flowers.length])
  }
}

export function awning(p,w,tint,n=9,pattern='stripe') {
  const size=w/n
  for(let i=0;i<n;i++) {
    const x=-w/2+(i+.5)*size, c=i%2&&pattern==='stripe'?0xfff2d3:tint
    p.at(x,-.214,.377,0,.517).box(0,0,0,size,.092,.896,c)
    p.box(x,-.526,.755,size-.004,.206,.088,c)
    p.box(x,-.65,.755,size*.78,.076,.085,c)
  }
  p.box(0,.028,.05,w+.13,.105,.139,edge)
  for(const s of both) p.beam([s*(w/2-.04),-.83,0],[s*(w/2-.04),-.49,.666],.072,.073,wood)
}
export function lantern(p,asian=false) {
  const n=asian?8:4
  p.box(0,.4,0,.055,.38,.055,edge)
  p.cylinder(0,.27,0,.258,.085,.174,asian?0xc53327:edge,n)
  p.cylinder(0,0,0,.207,.207,.42,0xffdf93,n,'glass')
  for(let i=0;i<n;i++) {
    const q=p.at(0,0,0,(i+.5)*2*Math.PI/n)
    q.box(0,0,.204,.028,.46,.028,asian?gold:wood)
  }
  p.cylinder(0,-.247,0,.146,.218,.093,asian?0x9d2520:edge,n)
  if(asian) {
    p.cylinder(0,-.341,0,.052,.052,.104,gold,6)
    p.cylinder(0,-.48,0,.094,.042,.22,0xe3342c,6)
  }
}

export function bookIcon(p,s=1) {
  p.box(0,-.032,0,1.316*s,.876*s,.1,0x593427)
  for(const sign of both) {
    const leaf=p.at(.307*s*sign,0,.06,0,0,.087*sign)
    leaf.box(0,0,0,.62*s,.84*s,.127,gold)
    leaf.box(0,.02,.08,.538*s,.755*s,.096,0xfff3cf)
    for(let i=-1;i<=1;i++) leaf.box(0,.165*s*i+.04,.133,.398*s,.031*s,.017,0xc18142)
  }
  p.box(0,-.022,.133,.036*s,.784*s,.025,0xc6873d)
}
export function emblem(p,name) {
  if(name==='game'){
    p.box(0,.103,0,.963,.56,.186,ivory)
    p.box(.123,-.051,.126,.139,.053,.057,wood)
    for(const s of both){
      p.at(s*.445,-.058,.008,0,0,s*.31).box(0,0,0,.328,.809,.187,ivory)
      disc(p,.371+s*.091,.109+s*.099,.104,.097,s<0?0xf55c71:0x288aca)
    }
    p.box(-.347,.094,.109,.122,.362,.063,0x452965)
    p.box(-.347,.094,.111,.362,.122,.063,0x452965)
  }
  if(name==='software'){
    p.box(0,-.402,0,.188,.322,.118,edge)
    p.box(0,-.528,.034,.729,.117,.188,wood)
    p.box(0,.066,0,1.297,.894,.15,edge)
    p.box(0,.112,.083,1.126,.641,.094,0x245b75)
    for(const s of both) p.beam([-.216,.101,.149],[-.414,.101+s*.178,.149],.099,.071,0x9df6fc)
    p.box(.213,-.063,.149,.389,.08,.081,ivory)
    disc(p,0,-.294,.099,.05,gold,.042,8)
  }
  if(name==='bookshop' || name==='literature') bookIcon(p)
  if(name==='recruitment') {
    p.box(0,0,0,1.92,1.225,.18,edge)
    p.box(0,0,.102,1.794,1.099,.064,0xffe5aa)
    for(const s of both) for(const t of both)
      p.beam([s*.88,t*.532,.144],[0,0,.144],.051,.041,0xa73e2b)
    disc(p,0,0,.196,.217,0xc22e29)
    disc(p,0,0,.231,.106,0xfe6653)
  }
  if(name==='tailor') {
    for(const s of both) {
      disc(p,s*.283,-.283,.065,.219,gold,.106)
      disc(p,s*.283,-.283,.125,.111,edge,.043)
      p.beam([s*.19,-.185,.124],[-s*.42,.52,.124],.102,.078,ivory)
    }
    disc(p,0,.054,.196,.093,gold)
  }
  if(name==='studio') {
    disc(p,0,0,0,.662,0xffdfa4,.15)
    ;[0xe63833,0xe89726,0x6cb946,0x359fe2,0xbb4d8f].forEach((c,i)=>{
      const a=i*.852+1.63
      disc(p,.458*Math.cos(a),.458*Math.sin(a),.105,.103,c,.063,8)
    })
    disc(p,.287,0,.12,.135,wood)
    p.beam([.609,.718,.142],[-.053,.018,.142],.094,.139,0x955a36)
    p.beam([.07,.132,.174],[-.128,-.081,.174],.14,.111,0xed563b)
  }
}

const numerals=['75557','26227','71747','71717','55711','74717','74757','71111','75757']
export function numberPlate(p,n) {
  p.box(0,0,0,.583,.424,.068,0x37316e)
  p.box(0,0,.046,.526,.361,.039,0xfff4db)
  for(const k of [0,1]) {
    const mask=numerals[k?n:0]
    for(let y=0;y<5;y++) for(let x=0;x<3;x++) {
      if((+mask[y] & (4>>x))) p.inlay((x-1)*.05+(k-.5)*.224,(2-y)*.051,.077,.051,.052,0x243871)
    }
  }
}
