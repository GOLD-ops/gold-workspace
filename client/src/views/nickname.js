export function randomNickname(previous = '') {
  const pick = list => list[Math.floor(Math.random()*list.length)]
  const places = ['楠溪','桥边','花田','云间','松林','星河','月下','听雨','山岚','春日','晚风','樱树','溪畔','南巷','竹影','晴空','晨露','檐下','青石','暮色']
  const friends = ['小鹿','小满','拾星人','纸鸢','小橘','团子','小狸','小雀','小禾','阿茶','书童','白桃','点灯人','风铃','小鱼','知夏','小舟','流萤','小溪','邮差']
  let name
  do { name = pick(places) + pick(friends) } while (name === previous)
  return name
}
