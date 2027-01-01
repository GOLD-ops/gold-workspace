import {
  wood,edge,ivory,gold,both,disc,door,windowFrame,planter,vine,
  pot,awning,lantern,numberPlate,emblem
} from './details.js'

// All three fit the normal shop collision volume. Craft combines these parts
// with the shared walls in the same material batches as a resident cottage.
const ink=0x342944, teal=0x297978, plum=0x85395a, rose=0xef577e
const navy=0x292654, dusk=0x564c99, cream=0xfff1cb, lit=0xffe88d

function sparkle(p,x,y,z,r){
  p.box(x,y,z,r*.32,r*2,r*.3,lit,'glass')
  p.box(x,y,z,r*1.6,r*.32,r*.29,lit,'glass')
  p.at(x,y,z+.01,0,0,.785).box(0,0,0,r*.78,r*.78,r*.32,cream)
}

function photoPrint(p,tint){
  p.box(0,0,0,.81,.97,.074,cream)
  p.inlay(0,.065,.042,.66,.657,tint)
  disc(p,.127,.203,.056,.097,lit,.018,8)
  p.face([[-.33,-.234,.069],[.167,-.234,.069],[-.103,.123,.069]],teal)
  p.face([[-.18,-.234,.076],[.329,-.234,.076],[.179,.044,.076]],0x579e72)
  p.inlay(0,-.173,.089,.66,.18,0x77bf7a)
}

function lens(p,r){
  for(const [z,size,tint] of [[0,1,ink],[.09,.9,gold],[.17,.8,ink],[.25,.69,0x3b7e89],[.3,.53,0x243d62]])
    disc(p,0,0,z*r,size*r,tint,r*.122,16)
  disc(p,-.215*r,.232*r,.38*r,.168*r,0xb7ffff,r*.048,8)
  p.inlay(.235*r,-.113*r,.39*r,.139*r,.134*r,ivory)
}

// A stepped parapet, projecting film strips and a bellows camera.
function photo(p,front,signX){
  p.box(0,4.408,0,8.127,.354,5.906,edge,'timber')
  p.box(0,4.686,0,8.303,.346,6.081,0xe57e29,'shingle')
  p.box(0,4.899,0,8.165,.097,5.951,ivory)
  p.box(0,5.141,-.266,6.673,.402,4.217,0xb6592b,'timber')
  p.box(0,5.387,-.266,6.992,.181,4.56,0xffad39,'shingle')
  for(const s of both){
    const film=p.at(3.78*s,5.035,-.227,s*Math.PI/2)
    film.box(0,0,0,4.289,.808,.144,ink)
    for(let i=-2;i<=2;i++) film.inlay(i*.824,0,.079,.668,.496,i%2?0xffac4a:cream)
    for(let i=-6;i<=6;i++)for(const d of both)film.inlay(i*.314,.328*d,.083,.128,.088,cream)
    const strip=front.at(s*2.66,5.016,.421,0,0,s*.156)
    strip.box(0,0,0,2.545,.776,.241,ink)
    for(let i=-1;i<=1;i++)strip.inlay(i*.81,0,.126,.689,.465,i?0xfd9942:cream)
    for(let i=-3;i<=3;i++)for(const d of both)strip.inlay(i*.335,.316*d,.13,.132,.079,cream)
    windowFrame(front.at(s*2.389,1.211,0),1.841,1.846,{frame:teal})
    planter(front.at(s*2.389,1.101,.238),1.871,1)
    awning(front.at(s*2.389,3.764,0),2.197,0xffa22f,5)
    photoPrint(front.at(s*2.398,2.181,.327,0,0,-s*.134),s>0?0xffa893:0x72d9ed)
    pot(front.at(3.249*s,0,.494),1)
  }
  const c=front.at(signX,5.597,.043)
  c.box(0,0,-.25,3.362,1.942,1.217,ink)
  c.box(0,0,.368,3.202,1.766,.152,cream)
  c.box(0,-.143,.486,3.214,1.01,.092,0xc36932,'timber')
  c.box(-.05,1.077,-.097,1.421,.389,.934,ink)
  c.box(-.05,1.061,.401,.783,.209,.103,0x74daf2,'glass')
  c.cylinder(-1.134,1.063,0,.258,.24,.245,rose)
  c.box(1.176,.537,.488,.613,.4,.107,wood)
  c.box(1.176,.537,.543,.476,.266,.042,lit,'glass')
  disc(c,-1.196,.566,.492,.174,ink)
  disc(c,-1.196,.566,.557,.092,rose)
  lens(c.at(0,-.024,.596),.943)
  // The small camera next to the door faces people approaching from the square.
  const t=front.at(-2.129,0,.682,.231)
  for(const x of both)t.beam([x*.46,.02,.01],[0,1.32,0],.117,.12,wood)
  t.beam([0,.02,-.36],[0,1.32,0],.107,.11,edge)
  t.box(0,1.523,0,1.056,.771,.543,ink)
  t.box(0,1.734,.266,.999,.224,.067,ivory)
  lens(t.at(0,1.5,.299),.362)
}

function letter(p) {
  p.box(0,0,0,2.62,1.657,.267,plum)
  p.box(0,0,.149,2.461,1.504,.114,cream)
  for(const s of both){
    p.beam([0,.111,.227],[s*1.218,-.727,.227],.073,.071,0xe6a263)
    p.beam([0,-.207,.245],[s*1.218,.702,.245],.092,.093,0xc26954)
    for(let i=0;i<3;i++){
      const wing=p.at(s*(1.559+i*.168),-.441+i*.274,.065,0,0,.29*s)
      wing.box(0,0,0,.622+i*.31,.369,.18,plum)
      wing.box(0,.012,.112,.533+i*.319,.256,.136,cream)
    }
  }
  disc(p,0,-.076,.313,.389,plum,.081,10)
  disc(p,0,-.076,.367,.343,rose,.081,10)
  for(const s of both){
    p.at(.074*s,-.038,.429,0,0,-.779*s).box(0,0,0,.19,.364,.062,cream,'glass')
    disc(p,.116*s,.036,.433,.097,cream,.071,8)
  }
}

function print(p,front,signX,shop){
  const g=front.at(signX,5.413,.027,0,0,.061)
  g.box(0,-.072,-.361,1.305,1.395,.686,wood,'timber')
  letter(g)
  for(let i=0;i<3;i++){
    const pen=front.at(1.943+.492*i,5.328,-.951,0,0,.278-.305*i)
    const color=[0x46c2bc,0xffb333,0xfd6b75][i]
    const top=i===1?1.29:.915
    pen.cylinder(0,0,0,.226,.226,2*top,color,6)
    pen.cylinder(0,top+.185,0,.226,.098,.37,ivory,6)
    pen.cylinder(0,top+.452,0,.099,0,.184,color,6)
  }
  windowFrame(front.at(-1.182,1.019,0),4.269,2.018,{frame:plum,grid:4})
  planter(front.at(-1.218,.891,.301),4.379,0)
  awning(front.at(-1.182,3.669,0),4.804,rose,13)
  front.box(-1.182,2.59,.315,4.081,.037,.076,wood)
  for(let i=0;i<4;i++){
    const x=-2.678+i*.993
    photoPrint(front.at(x,2.077,.387,0,0,.19*Math.sin(i*2-1)),[0x9bd8ff,0xffc590,0xf1bfef,0x72d9ed][i])
    front.box(x,2.592,.486,.102,.26,.082,gold)
  }
  const post=front.at(3.353,0,.571,-.192)
  post.box(0,.624,0,.483,1.247,.44,plum)
  post.box(0,1.458,0,.883,.829,.626,rose)
  post.box(0,1.928,0,1.018,.157,.739,plum)
  post.box(0,1.649,.319,.68,.089,.055,edge)
  numberPlate(post.at(0,1.329,.352),shop.door)
  pot(front.at(-3.227,0,.599),0)
}

// The moon is carved in steps so the sky can be seen through its two horns.
function crescent(p){
  const slices=[[.011,.42],[-.292,.744],[-.578,.093],[-.69,-.225],[-.793,-.329],
    [-.87,-.364],[-.86,-.332],[-.799,-.21],[-.707,.08],[-.527,.663],[-.218,.392]]
  for(const [i,[a,b]] of slices.entries()){
    const x=(a+b)/2,y=(5-i)*.183
    p.box(x,y,0,b-a+.115,.183,.186,0xed9931)
    p.box(x,y,.112,b-a,.183,.09,lit,'glass')
    // Sample one bright pixel of the lit glass to keep a solid silhouette
    // in daylight and the same warm illumination as the windows after dark.
    const h=.0915
    p.face([[a,y-h,.161],[b,y-h,.161],[b,y+h,.161],[a,y+h,.161]],
      lit,'glass',Array(4).fill([.426,.816]))
  }
  sparkle(p,.32,.075,.106,.457)
  sparkle(p,.862,.439,.137,.238)
}

function star(p,front,signX){
  // A stepped, faceted night-sky observatory with a brass cornice.
  p.box(0,4.396,0,8.201,.376,5.826,navy)
  p.box(0,4.518,0,8.318,.093,5.926,gold)
  for(const s of both){
    const turret=p.at(s*2.924,4.581,-.117)
    turret.cylinder(0,.232,0,.986,.885,.462,dusk,8)
    turret.cylinder(0,.484,0,.929,.901,.115,gold,8)
    turret.cylinder(0,1.084,0,1.113,.12,1.076,navy,8,'shingle')
    turret.cylinder(0,1.676,0,.206,.087,.389,gold,8)
    turret.box(0,1.942,0,.193,.193,.193,lit,'glass')
    // String a short chain of hanging star lights from each turret.
    for(let i=0;i<4;i++){
      const x=s*(1.809+i*.573), y=5.217+.087*(i-1.5)**2
      const length=i%2?.195:.372
      if(i>0)front.beam([x-s*.573,5.217+.087*(i-2.5)**2,.416],[x,y,.416],.043,.049,gold)
      front.box(x,y-length/2,.416,.032,length,.038,gold)
      sparkle(front,x,y-length,.424,i%2?.157:.203)
    }
    pot(front.at(s*3.196,0,.567),4)
  }
  const radii=[2.738,2.69,2.583,2.403,2.157,1.828,1.364,.732]
  for(let i=1;i<radii.length;i++){
    const y=4.38+i*.321,r=radii[i-1]
    p.cylinder(0,y,.097,r,radii[i],.322,[navy,dusk,0x775eb7][i%3],16,'shingle')
    p.cylinder(0,y-.143,.097,r+.035,r+.032,.074,i===2||i===7?gold:navy,16)
  }
  p.cylinder(0,6.865,.097,.778,.39,.243,gold,16)
  p.cylinder(0,7.097,.097,.429,.167,.356,navy,16)
  p.cylinder(0,7.361,.097,.196,.06,.253,gold,8)
  disc(front,0,5.748,.032,1.289,navy,.781,16)
  disc(front,0,5.748,.432,1.243,gold,.131,16)
  disc(front,0,5.748,.512,1.168,dusk,.112,16)
  crescent(front.at(-.053,5.77,.596,0,0,.23))
  const w=front.at(signX-.17,1.012,0)
  windowFrame(w,3.682,1.991,{frame:navy,grid:3})
  w.box(0,1.03,.217,3.457,1.724,.048,navy)
  for(let i=0;i<3;i++){
    const card=w.at((i-1)*1.023,1.065,.282,0,0,.156*(1-i))
    card.box(0,0,0,.84,1.139,.078,gold)
    card.box(0,0,.052,.735,1.04,.061,i===1?plum:dusk)
    sparkle(card,0,0,.139,i===1?.355:.266)
  }
  planter(front.at(-1.176,.896,.284),3.751,4)
  awning(front.at(-1.204,3.77,0),4.096,dusk,9)
  front.box(2.99,3.784,.441,1.632,.141,.162,gold)
  front.box(2.99,3.101,.447,1.485,1.179,.246,navy)
  emblem(front.at(2.99,3.117,.645),'game')
}

export const officialShops = new Map([
  ['photo',{scheme:[0xffa934,wood,0xffe7bb,teal,0xffa932,1],doorX:0,make:photo}],
  ['print',{scheme:[0xfa7392,plum,0xffead9,plum,rose,0],gable:true,doorX:2.112,make:print}],
  ['star',{scheme:[dusk,navy,0xb2b6ec,dusk,dusk,4],doorX:1.797,make:star}]
])

export function officialFront(p,front,shop,kit){
  const {scheme,doorX,make}=kit
  const centered=doorX===0
  make(p,front,centered?0:-1.02,shop)
  door(front.at(doorX,0,0),{color:scheme[3],wide:centered,round:centered})
  if(shop.official!=='print')numberPlate(front.at(centered?1.267:3.287,1.764,.256),shop.door)
  for(const s of both){
    if(s===-1||centered){
      const x=centered?s*1.261:.725
      front.box(x,3.253,.267,.077,.077,.523,edge)
      lantern(front.at(x,2.719,.524))
    }
    vine(front.at(3.576*s,3.754,.152),s<0?9:6,scheme[5])
  }
}
