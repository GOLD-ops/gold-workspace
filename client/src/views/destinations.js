// Sign and awning bounds in the original paintings. Doors are on the
// pavement, independent of the image hit zones and of the camera zoom.
export const districts = {
  town: '楠栖镇', plaza: '溪畔广场', market: '溪畔集市', street: '风铃街',
}
export const isSquare = area => area==='plaza'||area==='market'
export const arrival = { town:[49,78], plaza:[47,73], market:[44,79], street:[32,86] }

const bridge = { to:'town', label:'回楠栖镇', at:[17,24], rect:[10,18,25,33] }
const arch = { to:'street', label:'穿过花架去风铃街', at:[84,19], rect:[76,13,93,47] }
export const exits = {
  town:[{to:'plaza',label:'沿溪去风铃街',at:[77,65],rect:[71,58,81,80]}],
  plaza:[bridge,arch],
  market:[bridge,arch],
  street:[{to:'plaza',label:'穿过花架回溪畔',at:[14,42],rect:[4,34,22,85]}],
}

const stop = (name,door,rect) => ({name,door,rect})
export const sights={
  street:[
    stop('01 · 雨停以后',[88,92],[59,38,99,86]),
    stop('02 · 末班车书房',[36,62],[24,22,49,60]),
    stop('03 · 松鼠裁缝铺',[57,37],[46,9,69,36]),
    stop('04 · 晴空画室',[79,28],[70,4,92,27]),
  ],
  plaza:[
    stop('溪边小码头',[16,57],[4,45,20,69]),
    stop('风铃树下',[48,56],[36,18,61,54]),
  ],
  market:[
    stop('刚出炉的面包',[35,57],[19,32,34,53]),
    stop('手作果酱',[31,84],[14,54,32,81]),
    stop('绒兔小铺',[65,58],[62,33,74,55]),
    stop('画里的小镇',[65,91],[59,61,78,90]),
    stop('今日鲜果',[92,73],[74,49,90,75]),
  ],
}
export const contains = (u,v) => ({rect:[l,t,r,b]}) => u>=l && u<=r && v>=t && v<=b
