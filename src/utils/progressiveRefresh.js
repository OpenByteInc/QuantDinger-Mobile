export function progressiveRefresh(jobs, isCurrent = () => true, accept = () => true) {
  return Promise.allSettled(jobs.map(async ({ name, load, apply, reject }) => {
    try {
      const value = await load()
      if (isCurrent() && accept(name)) apply(value)
      return value
    } catch (error) {
      if (isCurrent() && accept(name)) reject?.(error)
      throw error
    }
  }))
}
