export function assetStart () {
  const path = localStorage.getItem('qd.asset.start')
  return ['/market', '/ai', '/trading', '/indicators/chart'].includes(path) ? path : '/market'
}
