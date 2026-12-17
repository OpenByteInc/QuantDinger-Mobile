export function exchangeEnvironmentKey(account) {
  const environment = String(account?.environment || '').toLowerCase()
  if (!environment && account?.enable_demo_trading === true) return 'credentials.environment_demo'
  if (!environment && account?.is_testnet === true) return 'credentials.environment_testnet'
  if (environment === 'paper' || environment === 'sandbox') return 'broker_mobile.' + environment
  if (environment === 'testnet' || environment === 'demo') return 'credentials.environment_' + environment
  return 'credentials.environment_live'
}
