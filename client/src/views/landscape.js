import day from './goldvale-preview.webp'
import night from './moonlight-preview.webp'

export const laneArt = (area,dark) => '/lanes/'+area+'-'+(dark?'night':'day')+'.webp'

export const landscape = dark => dark
  ? { preview: night, path: '/moonlight' }
  : { preview: day, path: '/goldvale' }
