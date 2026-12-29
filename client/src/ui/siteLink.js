// Upgrade old destinations at display time without rewriting saved notes or third-party URLs.
export function siteLink(url) {
  return url.replace(/^http:\/\/goldsm\.site(?::80)?(?=[/?#]|$)/i, 'https://goldsm.site')
}
