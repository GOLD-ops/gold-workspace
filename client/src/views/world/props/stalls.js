import { box, drum, gem, group, rod, lantern, wood, beam, ink, brass, light, cream, gold, leaf, sides } from './parts.js'

const themes = [
  [0xf25c50,0xcb67ad], [0xffb531,0xe96a82], [0x4db99a,0xf67c88],
  [0xfa7b52,0xe75651], [0x587fd4,0x7094c5],
]

function canopy(g, color) {
  const w = 3.5/11
  for (let i=0; i<11; i++) {
    const x = (i-5)*w, c = i%2===0 ? color : 0xfff4d5
    // Fabric sweeps down from the high back rail. The two slopes soften
    // the silhouette, and the short stepped ends form the scalloped hem.
    rod(g,c,[x,3.237,-1.17],[x,2.939,-.077],w,.071)
    rod(g,c,[x,2.944,-.098],[x,2.927,1.027],w,.071)
    box(g,c,x,2.84,1.027,w-.005,.216,.082)
    box(g,c,x,2.733,1.027,w*.825,.08,.08)
    box(g,c,x,2.696,1.027,w*.56,.054,.08)
  }
}

function kiosk(g,index) {
  const [roof,cloth] = themes[index]
  canopy(g,roof)
  for (const s of sides) {
    box(g,beam,s*1.471,1.579,-.979,.126,3.158,.126)
    box(g,wood[0],s*1.471,1.42,.927,.128,2.84,.128)
    box(g,brass,s*1.471,2.378,.927,.151,.063,.151)
    box(g,wood[3],s*1.472,1.604,.993,.052,1.34,.017)
    rod(g,wood[0],[s*1.47,3.104,-1.039],[s*1.47,2.831,-.077],.104,.096)
    rod(g,wood[0],[s*1.47,2.833,-.09],[s*1.47,2.82,1.022],.104,.096)
    rod(g,beam,[s*1.471,2.138,.93],[s*1.47,2.772,.237],.083)
    lantern(g,s*1.255,2.633,.887,.68)
  }
  box(g,wood[0],0,2.787,.917,3.238,.134,.13)
  box(g,wood[0],0,3.094,-.984,3.224,.147,.152)
  box(g,beam,0,.737,-1,2.906,1.469,.076)
  box(g,wood[1],0,1.493,-.896,3,.085,.363)
  for (let i=-4;i<=4;i++) {
    const x = i*.326, y = 2.332+.212*(i/4)**2
    box(g,ink,x,y,-.928,.337,.024,.03).rotation.z = i*.079
    gem(g,light,x,y-.082,-.927,.061,.085,.061)
  }
  // Braced, timber counter with a small woven gingham runner.
  box(g,beam,0,.47,.673,2.974,.94,.744)
  for (let i=-6;i<=6;i++) {
    box(g,i%2 ? wood[1] : wood[0],i*.226,.47,1.05,.211,.889,.041)
  }
  box(g,wood[0],0,.134,1.056,2.98,.128,.069)
  box(g,wood[2],0,.957,.692,3.066,.113,.836)
  box(g,cream,0,1.019,.726,2.016,.015,.802)
  for (let i=0;i<16;i++) {
    const x = (i-7.5)*.126
    const c = i%2 ? cloth : 0xfff2d5
    box(g,c,x,.821,1.127,.126,.388,.035)
    box(g,i%2 ? 0xffbdab : cloth,x,.821,1.148,.126,.123,.009)
  }
}

const merchants = [
  // Counter position, hair, highlight, apron, shirt, skin.
  [-.23, 0x60362c,0x9f5a36,0x515d99,0xfff6df,0xffcca9],
  [   0, 0x8c849b,0xe6dceb,0xa55176,0xffffe6,0xffcd9e],
  [ .39, 0x362331,0x834534,0xd77639,0xfff4c5,0xffd5ae],
  [ .04, 0x843e2d,0xd87342,0x2b8067,0xffeebc,0xf1b285],
  [   0, 0x632f33,0xb95339,0x287491,0xfff7e6,0xffcfac],
]

function shopkeeper(g,index) {
  const [x,hair,shine,apron,shirt,skin] = merchants[index]
  const p = group(g,x,0,-.028)
  box(p,shirt,0,.968,0,.531,.609,.349)
  box(p,apron,0,.721,0,.566,.37,.37)
  box(p,apron,0,.946,.18,.413,.469,.043)
  box(p,skin,0,1.27,0,.239,.164,.21)
  for (const s of sides) {
    box(p,0x524059,.147*s,.344,0,.21,.598,.235)
    box(p,ink,.147*s,.073,.032,.233,.146,.338)
    box(p,apron,.164*s,1.195,.18,.069,.174,.033)
    box(p,gold,.164*s,1.147,.214,.031,.031,.017)
    rod(p,shirt,[.267*s,1.167,0],[.355*s,1.033,.183],.181)
    rod(p,skin,[.356*s,1.042,.166],[.31*s,1.102,.322],.126)
    box(p,skin,.299*s,1.085,.334,.132,.12,.12)
  }
  const head = group(p,0,1.602,.028)
  head.rotation.z = [.045,-.023,.055,-.047,-.049][index]
  head.rotation.y = -x*.32
  // Short, stepped locks frame the cheeks and keep the face legible at
  // normal walking distance. The two smiling vendors have closed eyes.
  box(head,hair,0,.033,-.083,.701,.574,.489)
  box(head,hair,0,.283,-.029,.595,.126,.477)
  box(head,skin,0,-.027,.124,.567,.398,.339)
  box(head,skin,0,-.205,.124,.426,.142,.312)
  box(head,hair,0,.231,.195,.613,.155,.248)
  const eye = 0x371e28, smile = index<2
  for (const s of sides) {
    box(head,skin,s*.302,-.055,.149,.095,.136,.103)
    box(head,hair,s*.299,.091,.187,.102,.322,.195)
    box(head,hair,s*.231,.152,.283,.078,.136,.077)
    box(head,shine,s*.252,.197,.327,.05,.038,.013)
    if (smile) {
      box(head,eye,s*.114,.008,.302,.089,.032,.019)
      box(head,eye,s*.168,-.018,.302,.03,.039,.019)
    } else {
      box(head,eye,s*.121,-.001,.303,.068,.105,.021)
      box(head,0xfff6de,s*.121-.011,.025,.314,.024,.028,.009)
    }
    box(head,0xf88976,s*.191,-.082,.302,.081,.036,.018)
    box(head,0x982e3c,s*.057,-.111,.303,.031,.038,.017)
  }
  box(head,0x982e3c,0,-.135,.302,.096,.028,.018)
  box(head,hair,-.113,.142,.312,.09,.116,.048)
  if (index===0) {
    // Baker's linen cap and red neckerchief.
    box(head,cream,0,.304,-.018,.716,.129,.716)
    for (let i=-1;i<=1;i++) gem(head,0xfff6e2,i*.213,.338,-.034,.199,.142,.303)
    for (const s of sides) box(p,0xd8453d,s*.055,1.246,.185,.107,.064,.06).rotation.z = s*.315
  } else if (index===1) {
    gem(head,shine,0,.279,-.236,.224,.196,.19)
    for (const s of sides) {
      box(head,shine,.165*s,.212,.281,.275,.114,.101).rotation.z = -.298*s
      gem(head,0xffecad,.318*s,-.117,.199,.041)
    }
  } else if (index===3) {
    drum(head,0xf5ba56,0,.263,-.02,.455,.063,1,12)
    drum(head,0xe6a13c,0,.366,-.047,.314,.143,.884,12)
    drum(head,0xc33638,0,.321,-.047,.32,.053,1,12)
  } else {
    const hat = index===2?0x4262b7:0xd34a34
    drum(head,hat,.04,.33,-.034,.404,.137,.806,10).rotation.z=-.12
    gem(head,hat,.072,.408,-.045,.053)
    for (const s of sides) box(head,hair,s*.289,-.135,.054,.138,.255,.279)
    if (index===2) {
      box(head,cream,.26,.285,.278,.133,.045,.024)
      box(head,cream,.26,.285,.278,.044,.131,.027)
      gem(head,gold,.26,.285,.301,.038)
    } else {
      for (const [dx,dy,c] of [[-.1,1.102,0xff6554],[.047,1.066,gold],[.055,1.129,0xabdcec]]) {
        box(p,c,dx,dy,.206,.042,.038,.015)
      }
    }
  }
}

function tray(g,x,y,z,w,d) {
  box(g,wood[2],x,y+.037,z,w,.067,d)
  for (const s of sides) {
    box(g,wood[1],x,y+.089,z+s*(d/2-.025),w,.131,.049)
    box(g,wood[0],x+s*(w/2-.024),y+.095,z,.044,.17,d)
  }
}

function bakery(g) {
  tray(g,-.796,1.025,.71,.985,.711)
  for (let i=0;i<3;i++) {
    const x = -1.101+i*.3
    const loaf = group(g,x,1.236,.709)
    loaf.rotation.y = -.255
    gem(loaf,0xe8882e,0,0,0,.159,.169,.343)
    for (const j of [-1,0,1]) {
      box(loaf,cream,0,j?.13:.145,j*.115,.152,.03,.035).rotation.y = .37
    }
  }
  drum(g,0xffd2ba,.157,1.05,.768,.36,.047)
  for (let i=0;i<4;i++) {
    const a = i*Math.PI*.5
    const x = .157+Math.cos(a)*.177, z = .768+Math.sin(a)*.177
    drum(g,0xbb6c4b,x,1.152,z,.092,.156,1.26)
    gem(g,cream,x,1.253,z,.138,.116,.138)
    gem(g,0xdf3d40,x,1.344,z,.055)
  }
  drum(g,brass,.875,1.084,.601,.207,.107,.4)
  drum(g,cream,.875,1.205,.601,.084,.2)
  drum(g,gold,.875,1.31,.601,.345,.054)
  drum(g,0x94492d,.875,1.48,.601,.288,.29,1,12)
  drum(g,0xffb7aa,.875,1.493,.601,.293,.055,1,12)
  drum(g,cream,.875,1.621,.601,.294,.082,1,12)
  for (let i=0;i<6;i++) {
    const a = i*Math.PI/3
    gem(g,0xec4147,.875+.191*Math.cos(a),1.696,.601+.191*Math.sin(a),.069,.085,.069)
  }
  for (const x of [-.974,.853]) {
    gem(g,0xd7812e,x,1.69,-.865,.357,.182,.177)
    for (const s of sides) box(g,cream,x+.106*s,1.744,-.727,.044,.112,.039).rotation.z=-.37
  }
}

function jars(g) {
  const berries = [0xc93341,0xe66051,0xf69b18,0x9653ab,0xf16c91]
  function jar(x,y,z,i) {
    const c = berries[i%berries.length]
    drum(g,c,x,y+.166,z,.155,.324,.96)
    drum(g,cream,x,y+.331,z,.172,.076,1)
    drum(g,gold,x,y+.382,z,.156,.052,1.02)
    box(g,0xffebbd,x,y+.183,z+.148,.16,.138,.019)
    gem(g,c,x,y+.184,z+.164,.047,.059,.025)
    box(g,cream,x-.09,y+.265,z+.121,.023,.076,.013)
  }
  for (const s of sides) box(g,wood[2],.827*s,1.172,.47,.866,.292,.336)
  for (let i=0;i<6;i++) {
    const x = (i-2.5)*.416
    jar(x,1.029,.904,i)
    if (Math.abs(x)>.4) jar(x,1.32,.49,i+3)
    if (Math.abs(x)>.4) jar(x,1.532,-.895,i+4)
  }
}

function plush(g,x,z,scale,c,bunny) {
  const p = group(g,x,1.027,z)
  p.scale.setScalar(scale)
  gem(p,c,0,.329,0,.325,.333,.29)
  gem(p,cream,0,.28,.19,.25,.256,.126)
  gem(p,c,0,.738,0,.412,.355,.32)
  for (const s of sides) {
    gem(p,c,.268*s,.126,.171,.159,.157,.181)
    gem(p,0xffb9b2,.268*s,.12,.311,.081,.083,.052)
    gem(p,c,.322*s,.409,.133,.131,.188,.146).rotation.z = -.523*s
    gem(p,c,.221*s,1.023,0,bunny?.133:.151,bunny?.353:.172,.117).rotation.z = -.292*s
    gem(p,0xffab9f,.235*s,1.057,.086,.071,bunny?.245:.091,.059).rotation.z = -.292*s
    gem(p,ink,.137*s,.772,.279,.047,.058,.037)
    gem(p,0xff9a92,.237*s,.68,.221,.062,.039,.032)
  }
  gem(p,0x86402a,0,.669,.306,.045,.031,.031)
  for (const s of sides) box(p,0xe6544a,s*.081,.478,.265,.131,.087,.061).rotation.z=.275*s
  gem(p,gold,0,.482,.305,.041)
}

function toys(g) {
  plush(g,-.738,.632,.877,0xfff8d8,true)
  plush(g,.018,.833,.523,0xc48249,false)
  plush(g,.927,.696,.596,0xffadb5,true)
  for(let i=0;i<5;i++) {
    const x = (i-2)*.48
    const c = [0x62c6be,0xff8396,0xc396e2,gold,0x7fcf72][i]
    box(g,c,x,1.689,-.876,.306,.306,.302)
    box(g,cream,x,1.691,-.875,.057,.312,.313)
    box(g,cream,x,1.691,-.87,.313,.057,.312)
  }
}

function orchard(g) {
  // Three raised crates. Taller fruit is at the back, clear of the runner.
  for(let i=0;i<3;i++) {
    const x = (i-1)*.853
    tray(g,x,1.025,.735,.824,.731)
    for(let j=0;j<(i===1?4:5);j++) {
      const a = j===4 ? x : x+(j%2?1:-1)*.163
      const b = j===4 ? 1.503:1.255
      const d = j===4 ? .711 : j<2?.568:.876
      gem(g,[0xf9a21d,0xe54434,0x8bc747][i],a,b,d,.183,i===2?.211:.18,.182)
      gem(g,leaf[0],a+.058,b+.164,d,.093,.044,.046).rotation.z=.45
      box(g,cream,a-.058,b+.057,d+.136,.054,.051,.026)
    }
  }
  for (const side of sides) {
    tray(g,side*.71,1.537,-.874,1.122,.384)
    for(let j=-1;j<2;j++) gem(g,0xf7cc35,side*.71+j*.337,1.749,-.87,.192,.174,.164)
  }
}

function canvas(parent,x,y,z,scale,night) {
  const g = group(parent,x,y,z)
  g.rotation.x = -.127
  g.scale.setScalar(scale)
  box(g,beam,0,.385,0,.825,.791,.102)
  box(g,wood[3],0,.395,.041,.786,.741,.061)
  box(g,cream,0,.395,.086,.712,.671,.033)
  box(g,night?0x363c82:0x7ccdee,0,.399,.11,.621,.581,.021)
  drum(g,night?0xffeda4:gold,-.115,.517,.133,.105,.018).rotation.x = Math.PI*.5
  if (night) {
    drum(g,0x363c82,-.065,.555,.148,.094,.018).rotation.x = Math.PI*.5
    for (const [a,b] of [[.21,.589],[.071,.427],[-.252,.374]]) box(g,cream,a,b,.147,.037,.037,.019)
  }
  for(let j=0;j<7;j++) {
    const h = [.083,.107,.155,.198,.153,.152,.104][j]
    box(g,night?0x576da7:0x5eac68,(j-3)*.088,.11+h/2,.139,.089,h,.02)
  }
  box(g,night?0x171f5b:0xd5df73,0,.155,.163,.621,.081,.021)
}

function paintings(g) {
  for (const side of sides) {
    const x = .812*side
    for (const s of sides) rod(g,wood[2],[x+.418*s,1.023,.55],[x+.097*s,2.285,.251],.076)
    box(g,wood[1],x,1.312,.574,1.107,.082,.126)
    canvas(g,x,1.354,.53,1.128,side>0)
  }
  for (let j=-1;j<=1;j++) canvas(g,j*.425,1.028,.896,.494,j===0)
  drum(g,0x318a84,1.043,1.181,.861,.131,.305,1.2)
  for (let i=0;i<3;i++) {
    const x = 1.061+(i-1)*.12
    rod(g,wood[2],[1.061,1.2,.861],[x,1.537,.881],.027)
    gem(g,[0xc34b54,0x934bb4,0x47a25f][i],x,1.563,.881,.042,.092,.042)
  }
}

export function stall(g,index) {
  kiosk(g,index)
  shopkeeper(g,index)
  const display = [bakery,jars,toys,orchard,paintings][index]
  display(g)
}
