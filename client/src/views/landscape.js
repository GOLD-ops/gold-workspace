import day from './goldvale-preview.webp?inline'
import night from './moonlight-preview.webp?inline'

export const landscape = dark => dark
  ? { preview: night, path: '/moonlight' }
  : { preview: day, path: '/goldvale' }
