import request from '@/api'
export const pages = { research: '/ai', chart: '/indicators/chart', strategy: '/trading', manage: '/profile/credentials', market: '/market', catalog: '/market/all' }
export const mobile = true
export const query = data => request({ url: '/api/portfolio/overview', params: { journalPaging: 1 }, data, method: data ? 'post' : 'get', timeout: 100000, suppressErrorToast: true })
export const queryJournal = (scope, before) => request({
  url: '/api/portfolio/overview/journal',
  method: 'get',
  params: before ? { scope, before } : { scope },
  suppressErrorToast: true
})

export const queryFills = (scope, account) => request({
  url: '/api/portfolio/overview/fills',
  method: 'get',
  params: { scope, account },
  timeout: 30000,
  suppressErrorToast: true
})
