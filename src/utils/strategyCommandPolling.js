const delay = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds))

export function strategyStopPending (strategy) {
  const status = String(strategy?.status || '').toLowerCase()
  const health = strategy?.runtime_health || {}
  if (status === 'stopping' || health.health === 'stopping' || health.stop_pending === true) return true
  return status === 'stopped' && (health.runtime_lease_active === true || health.runtime_command_active === true)
}

export async function waitForStrategyCommand (
  fetchStatus,
  {
    timeoutMs = 60000,
    intervalMs = 1000,
    sleep = delay,
    now = () => Date.now(),
    shouldContinue = () => true,
    isPending = data => data.status === 'stopping'
  } = {}
) {
  const deadline = now() + timeoutMs
  while (shouldContinue() && now() < deadline) {
    const response = await fetchStatus()
    const data = (response && response.data) || {}
    if (!isPending(data)) return response
    await sleep(intervalMs)
  }
  return null
}
