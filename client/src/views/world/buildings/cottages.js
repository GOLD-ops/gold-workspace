import {
  wood,edge,honey,ivory,gold,stone,both,disc,door,windowFrame,planter,
  vine,pot,awning,lantern,emblem,numberPlate
} from './details.js'

const halfPi=Math.PI/2
// roof, ridge, plaster, door & shutters, awning, primary flower
const schemes={
  recruitment:[0xeb4936,0x9b262c,0xffdfab,0x955035,0xdd4034,3],
  roomie:[0xff9a29,0xb45324,0xffedc5,0x95613e,0xee812c,0],
  florist:[0x7aba8c,0x396d5a,0xffebcd,0x478873,0xf36e59,4],
  bookshop:[0xffb34f,0xba602a,0xffe5bc,0x754739,0xffb335,3],
  tailor:[0x7393f1,0x414685,0xffebcf,0x32628b,0x6384de,4],
  studio:[0xdb606c,0x923355,0xffdcba,0x824339,0xd0525c,2]
}

// Each half of a pitched roof has a dimensional timber soffit, courses of
// overlapping tiles, carved gable fascia and overlayed barrel ridge caps.
function gable(p,wallW,wallD,y,rise,over,scheme,vent=true) {
  const [roof,ridge,plaster]=scheme
  const w=wallW+over,d=wallD+over,peak=y+rise
  const fall=rise*w/wallW, height=peak-fall
  const angle=Math.atan2(fall,w), span=Math.hypot(w,fall)
  for(const s of both) {
    const end=p.at(0,0,s*wallD,s<0?Math.PI:0)
    end.face([[-wallW,y,0],[wallW,y,0],[0,peak,0]],plaster,'plaster')
    end.box(0,y,.016,wallW*2,.142,.125,wood,'timber')
    if(vent) {
      end.box(0,y+rise/2,.026,.157,rise,.148,wood)
      for(const side of both) {
        end.box(side*wallW*.493,y+rise*.242,.034,.127,rise*.488,.134,wood)
        end.beam([side*wallW*.464,y,.042],[side*wallW*.218,y+rise*.741,.042],.127,.138,wood)
      }
      disc(end,0,peak-.544,.12,.241,edge,.044,8)
      disc(end,0,peak-.544,.149,.17,gold,.043,8)
      disc(end,0,peak-.544,.178,.113,0x336977,.039,8)
    }
    const slope=p.at(0,0,0,s*halfPi)
    const panel=slope.at(0,height+fall/2,w/2,0,angle)
    panel.box(0,-.108,0,d*2,.19,span+ .079,edge,'timber')
    const rows=Math.ceil(span/.496), unit=span/rows
    const tiles=Math.max(5,Math.round(2*d/.514))
    for(let i=0;i<rows;i++) {
      const f=span/2-i*unit,b=f-unit
      const v=i/4
      panel.face([[-d,.037,f],[d,.037,f],[d,-.002,b],[-d,-.002,b]],roof,'shingle',
        [[0,v],[tiles/4,v],[tiles/4,v+.25],[0,v+.25]])
      panel.face([[-d,-.022,f],[d,-.022,f],[d,.037,f],[-d,.037,f]],ridge)
    }
    for(const side of both){
      panel.box(side*d,-.067,0,.153,.24,span+.15,ridge)
      panel.box(side*(d+.069),-.114,0,.059,.078,span+.18,honey)
    }
    slope.box(0,height-.148,w,2*d+.153,.126,.203,ridge)
    slope.box(0,height-.214,w+.064,2*d+.168,.046,.111,honey)
  }
  const count=Math.max(3,Math.ceil(2*d/.52))
  for(let j=0;j<count;j++) {
    const q=p.at(0,peak+.037,-d+(j+.5)*2*d/count,0,halfPi)
    q.cylinder(0,0,0,.146,.181,2*d/count+.008,j%3===0?ridge:roof,8)
  }
  for(const s of both){
    disc(p,0,peak+.03,s*(d+.034),.194,ridge,.097,8)
    disc(p,0,peak+.03,s*(d+.092),.121,gold,.038,8)
  }
}

function dormer(p,scheme) {
  p.box(0,.509,0,1.804,1.02,1.906,scheme[2],'plaster')
  p.box(0,.026,.841,2.036,.136,.43,wood)
  gable(p,.902,.953,.997,.658,.18,scheme,false)
  for(const s of both) p.box(.833*s,.515,.962,.134,1.026,.099,wood)
  windowFrame(p.at(0,.152,.968),1.03,.731,{frame:scheme[3]})
  planter(p.at(0,.119,1.174),1.21,scheme[5])
}
function chimney(p,y,roof) {
  const h=y-4.8
  p.box(0,4.8+h/2,0,.842,h,.826,0xf8d7b6,'stone')
  p.box(0,y-.232,0,.91,.128,.914,wood)
  p.box(0,y-.103,0,1.056,.208,1.056,roof)
  p.box(0,y+.004,0,.66,.015,.645,edge)
}

function timberWall(p,w,scheme,side) {
  const frame=scheme[3],t=scheme[5]
  p.box(0,.594,.036,w,.225,.234,wood,'timber')
  p.box(0,3.852,.037,w,.143,.163,wood,'timber')
  p.box(0,3.959,.132,w,.055,.075,honey)
  for(const s of both) {
    p.box(s*(w/2-.075),2.085,.042,.208,3.881,.211,wood,'timber')
    for(const y of [.72,3.708]) p.box(s*(w/2-.075),y,.144,.276,.093,.138,honey)
    if(side==='front') continue
    p.beam([s*(w/2-.13),3.08,.016],[s*(w/2-1.039),3.852,.016],.123,.139,wood)
    windowFrame(p.at(s*w*.243,1.265,0),side==='rear'?1.547:1.175,1.697,{frame,shutters:true})
    if(s<0 || side==='rear') planter(p.at(s*w*.243,1.13,.269),side==='rear'?1.743:1.367,t)
  }
  if(side==='front')return
  p.box(0,2.298,.04,.155,3.292,.143,wood,'timber')
  for(let j=0;j<4;j++) {
    const x=(j-1.5)*w*.25
    p.beam([x,.682,.093],[x,1.056,.093],.088,.113,honey)
  }
}

function postbox(p) {
  p.cylinder(0,.111,0,.409,.379,.222,0x3c4143,10)
  p.cylinder(0,.875,0,.337,.337,1.376,0xd52f2b,10)
  p.cylinder(0,1.614,0,.409,.401,.116,0x8d2335,10)
  p.cylinder(0,1.732,0,.418,.266,.142,0xff5041,10)
  p.cylinder(0,1.829,0,.27,.063,.086,0xce2a2f,10)
  p.box(0,1.374,.314,.408,.166,.129,gold)
  p.box(0,1.38,.392,.342,.072,.037,edge)
  p.box(0,.936,.333,.301,.225,.038,ivory)
  for(const s of both) p.beam([0,.92,.366],[s*.135,1.03,.366],.022,.019,0xc93125)
}
function barrel(p) {
  p.cylinder(0,.242,0,.322,.38,.484,0xb66b38)
  p.cylinder(0,.732,0,.38,.328,.496,honey)
  for(const y of [.094,.494,.918]) {
    const r=y===.494?.399:.362
    p.cylinder(0,y,0,r,r,.074,0x4a4957)
  }
  p.cylinder(0,.989,0,.286,.286,.038,wood)
}
function firewood(p) {
  for(let y=0;y<3;y++) for(let x=0;x<4-y;x++) {
    const q=p.at((x-1.5+y/2)*.363,.19+y*.328,0,0,halfPi)
    q.cylinder(0,0,0,.189,.189,.594,wood,8)
    q.cylinder(0,.301,0,.139,.139,.012,0xf2be73,8)
    q.cylinder(0,.312,0,.053,.053,.012,honey,8)
  }
}
function easel(p) {
  for(const s of both) {
    p.beam([.495*s,0,.097],[.188*s,1.976,-.094],.104,.116,wood)
  }
  p.beam([0,0,-.355],[0,1.927,-.065],.123,.117,wood)
  p.box(0,.658,.111,1.496,.11,.194,honey)
  const canvas=p.at(0,1.288,.116,0,-.084)
  canvas.box(0,0,0,1.376,1.143,.076,wood)
  canvas.box(0,0,.058,1.282,1.04,.064,ivory)
  canvas.box(0,0,.105,1.11,.87,.036,0x61cef7)
  disc(canvas,.278,.244,.131,.109,0xffdf79,.035,8)
  canvas.face([[-.547,-.313,.142],[.424,-.313,.142],[-.118,.198,.142]],0x4984a8)
  canvas.face([[-.267,-.317,.148],[.556,-.317,.148],[.293,.067,.148]],0x4a995a)
  canvas.box(0,-.321,.152,1.116,.23,.028,0x93bd33)
  for(let i=0;i<6;i++) canvas.box((i-2.5)*.162,-.352+i%2*.069,.178,.063,.06,.022,i%2?ivory:0xff8560)
}
function mannequin(p) {
  p.cylinder(0,.089,0,.266,.253,.103,honey)
  p.cylinder(0,1,0,.043,.043,1.74,wood,6)
  p.cylinder(0,.796,0,.393,.17,.748,0xffca98)
  p.cylinder(0,1.156,0,.195,.202,.113,0xe26e5a)
  p.cylinder(0,1.364,0,.171,.318,.37,ivory)
  for(const s of both) p.box(s*.305,1.51,0,.187,.144,.276,ivory)
  p.cylinder(0,1.64,0,.226,.094,.17,0xf2ad7d)
  p.cylinder(0,1.819,0,.123,.086,.115,gold)
}
function hangingSign(p,id) {
  p.box(0,.873,.157,.153,.136,.761,wood)
  p.box(.041,.887,.49,1.49,.122,.15,edge)
  for(const s of both) {
    p.box(s*.465,.779,.489,.067,.295,.072,gold)
    p.box(s*.634,0,.538,.078,1.338,.178,gold)
    p.box(0,s*.635,.538,1.332,.075,.173,gold)
  }
  p.box(0,0,.459,1.456,1.47,.195,edge)
  emblem(p.at(0,0,.612),id)
}

// Hand-drawn pixel lettering on the florist's carved wooden sign. Keep
// lettering as inlaid runs so its dimensions don't depend on installed fonts.
const flowerShop=[
  '............. ...#....#.... ............. ..........#..',
  '.###########. ...#.....#... ..#.#....#... ......####...',
  '......#...... ..#.######### ..#..#...#... ..####.......',
  '......#...... ..#.......... ..#...#..#... ..#..........',
  '.###########. .##..#######. ..#...#..#... ..###########',
  '.#....#....#. .##..#.....#. ..#......#... ..#..........',
  '.#.#..#.#..#. #.#..#######. ..#......#... ..#.#######..',
  '.#..#.#..#.#. ..#.......... ..#..#..#.... ..#.#.....#..',
  '.#....#....#. ..#.######### ..###...##... ..#.#.....#..',
  '.#.#..#.#..#. ..#.#.......# .##....#..#.. ..#.#.....#..',
  '.#..#.#..#.#. ..#...#####.. .#....#....#. .#..#######..',
  '.#....#....#. ..#.....#.... .....#.....#. .#..#.....#..',
  '.#....#..###. ..#....##.... ...##.......# #............'
]
function flowerSign(p) {
  p.box(0,0,0,3.994,.809,.155,edge)
  p.box(0,0,.087,3.848,.684,.079,0xffb869,'timber')
  for(const s of both) {
    p.box(s*1.544,-.172,-.217,.104,.626,.488,wood)
    p.box(s*1.544,.413,0,.153,.194,.176,gold)
  }
  for(let i=0;i<flowerShop.length;i++) {
    const step=.0429
    for(const run of flowerShop[i].matchAll(/#+/g)) {
      const x=.425+(run.index+run[0].length/2-27.5)*step
      p.inlay(x,(6-i)*step,.137,step*run[0].length+.009,step+.01,0x371c26)
    }
  }
  const flower=p.at(-1.222,0,.165)
  for(let i=0;i<6;i++) flower.at(0,0,0,0,0,i*Math.PI/3).box(0,.234,0,.19,.31,.093,0xfff9ef)
  disc(flower,0,0,.093,.15,gold,.124,8)
}

function bouquet(p) {
  p.cylinder(0,.177,0,.126,.213,.353,0xcb8152,8)
  p.cylinder(0,.501,0,.131,.465,.51,ivory,8)
  p.box(0,.274,.193,.31,.127,.092,gold)
  for(let j=0;j<3;j++) for(let i=0;i<4-j;i++) {
    const x=(i-1.5+j*.5)*.225,y=.768+j*.165+(i%2)*.074
    p.box(x,y,.189-j*.114,.182,.263,.187,[0x7da5fc,0xff718b,0xffb8c1][j])
    p.box(x-.03,y+.054,.292-j*.114,.08,.103,.038,[0xaabbff,0xffa7b0,0xffefc7][j])
  }
}

function showcase(p,id,scheme) {
  const wide=id==='florist', tailor=id==='tailor', b=id==='bookshop'
  const frame=scheme[3],width=wide?4.32:3.637
  const x=wide?-1.16:-1.227, q=p.at(x,0,0)
  windowFrame(q.at(0,.975,0),width,1.994,{frame,grid:wide?4:3,books:b})
  if(wide) {
    planter(q.at(0,.844,.315),width,4)
    q.box(0,1.168,.269,1.41,.128,.499,wood)
    bouquet(q.at(0,1.232,.316))
    for(const s of both) {
      for(let j=0;j<3;j++) q.box(s*(width*.5-.084-j*.12),2.392,.231,.174-j*.018,1.027-j*.132,.122,j%2?0xf4b395:0xf67b6b)
    }
    flowerSign(q.at(0,3.948,.692))
  } else if(tailor) {
    mannequin(q.at(.024,1.079,.304))
    for(const s of both) for(let j=0;j<4;j++) {
      const x=s*(1.383-j*.077)
      q.box(x,1.164+j*.178,.247,.593,.157,.196,[0xf98c97,ivory,0x57b19e,0xe7ad46][j])
      q.box(x,1.164+j*.178,.357,.087,.162,.044,ivory)
    }
  } else if(!b) {
    planter(q.at(0,.921,.266),width-.231,scheme[5])
  }
  awning(q.at(0,wide?3.584:3.818,0),width+.328,scheme[4],wide?13:11)
}

// Two full walls of shops, a separate gabled wing over the display window
// where appropriate, a deep roof and side details visible when walking round.
export function cottage(p,id) {
  const scheme=schemes[id]
  const home=id==='roomie', post=id==='recruitment', flowers=id==='florist'
  const book=id==='bookshop', tailor=id==='tailor', studio=id==='studio'
  const doorX=home||studio?0:flowers?2.112:1.797
  const x=3.737,z=2.604,h=4.289
  p.box(0,h/2,0,2*x,h,2*z,scheme[2],'plaster')
  p.box(0,.288,0,2*x+.123,.576,2*z+.147,stone,'stone')
  const front=p.at(0,0,z)
  timberWall(front,2*x,scheme,'front')
  timberWall(p.at(0,0,-z,Math.PI),2*x,scheme,'rear')
  for(const s of both) timberWall(p.at(s*x,0,0,s*halfPi),2*z,scheme,'side')
  if(flowers || tailor) {
    gable(p.at(0,0,0,halfPi),z,x,h,2.22,.469,scheme)
    dormer(p.at(doorX-.161,4.594,1.281),scheme)
  } else {
    gable(p,x,z,h,2.514,.476,scheme)
    dormer(p.at(-2.25,4.745,.124,-halfPi),scheme)
    if(home||book) dormer(p.at(2.211,4.755,-.296,halfPi),scheme)
  }
  if(!tailor && !studio) chimney(p.at(flowers?-2.89:post?1.998:.994,0,-1.55),home?7.256:6.941,scheme[1])
  door(front.at(doorX,0,0),{color:scheme[3],wide:studio,round:!flowers&&!tailor&&!book})
  if(home||studio) {
    for(const s of both) {
      windowFrame(front.at(s*2.389,1.393,0),1.424,1.578,{frame:scheme[3],shutters:home})
      planter(front.at(s*2.389,1.277,.256),1.57,scheme[5])
    }
    if(home) {
      windowFrame(front.at(0,4.488,.077),1.147,1.154,{frame:scheme[3]})
      planter(front.at(0,4.469,.333),1.451,0)
      firewood(front.at(-2.573,0,.359))
      barrel(front.at(1.663,0,.402))
      front.at(0,3.466,.252,0,.308).box(0,0,0,2.336,.158,1.176,scheme[0],'shingle')
      const line=p.at(3.991,0,0,halfPi)
      for(const s of both) line.box(1.923*s,1.054,.279,.097,2.108,.104,wood)
      line.box(0,1.884,.274,3.934,.043,.047,ivory)
      ;[0xffefdb,0xa9d8ef,0xffb7b7].forEach((c,j)=>{
        line.box((j-1)*1.069,1.353,.297,.779,1.036,.047,c)
        line.box((j-1)*1.069,.942,.328,.781,.07,.043,ivory)
        for(const s of both) line.box((j-1)*1.069+s*.278,1.881,.349,.06,.177,.052,honey)
      })
    } else {
      emblem(front.at(0,5.138,.187),id)
      easel(front.at(-2.199,0,.533,.203))
      pot(front.at(1.572,0,.389),2)
    }
  } else {
    showcase(front,id,scheme)
    if(post||book) emblem(front.at(0,5.116,.233),id)
    if(post) postbox(front.at(3.057,0,.442))
    if(tailor||book) hangingSign(front.at(2.905,3.142,.094),id)
    if(flowers) pot(front.at(3.314,0,.454),0)
    if(!post) numberPlate(front.at(3.287,1.734,.156),flowers?1:book?2:3)
  }
  if(studio) numberPlate(front.at(1.366,1.819,.097),4)
  for(const s of both) {
    const offset=home||studio?s*1.255:s<0?.783:3.106
    if(s<0 || (!book&&!tailor&&!post)) {
      front.box(offset,3.262,.269,.083,.083,.552,edge)
      lantern(front.at(offset,2.736,.526))
    }
    vine(front.at(s*3.53,3.763,.209),s<0?10:7,scheme[5])
  }
  if(!home) pot(front.at(-3.267,0,.434),scheme[5])
  return doorX
}
