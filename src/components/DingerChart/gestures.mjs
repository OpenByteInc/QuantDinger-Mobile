// A gesture remains a drag after either finger moves, even if it ends at its origin.
export function createTimeGesture({ pan, zoom, select }) {
  const pointers = new Map()
  let moved = false
  let pinchDistance = 0
  let axis = null
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return b ? Math.hypot(b.x - a.x, b.y - a.y) : 0
  }
  return {
    down(event) {
      if (!pointers.size) { moved = false; axis = null }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY })
      if (pointers.size > 1) { moved = true; pinchDistance = distance() }
    },
    move(event, enabled) {
      const point = pointers.get(event.pointerId)
      if (!point) return false
      const dx = event.clientX - point.x
      point.x = event.clientX
      point.y = event.clientY
      if (pointers.size > 1) {
        const next = distance()
        if (enabled && pinchDistance > 0 && next > 0) zoom(Math.max(0.5, Math.min(2, next / pinchDistance)))
        pinchDistance = next
      } else {
        const horizontal = Math.abs(point.x - point.startX)
        const vertical = Math.abs(point.y - point.startY)
        if (Math.hypot(horizontal, vertical) >= 5) moved = true
        if (!axis && moved) axis = horizontal > vertical ? 'x' : 'y'
        if (enabled && moved && axis === 'x') pan(dx)
      }
      return true
    },
    up(event) {
      const point = pointers.get(event.pointerId)
      const tap = point && !moved && pointers.size === 1 && Math.hypot(event.clientX - point.startX, event.clientY - point.startY) < 5
      pointers.delete(event.pointerId)
      if (tap) select(event)
    },
    cancel(event) {
      pointers.delete(event.pointerId)
      moved = true
    },
    reset() { pointers.clear(); moved = false; pinchDistance = 0; axis = null }
  }
}
