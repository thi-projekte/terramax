import type { Map as MapboxMap } from 'mapbox-gl'

const configured = new WeakSet<HTMLElement>()

export function enablePopupScrolling(
  container: HTMLElement
) {
  if (configured.has(container)) return
  configured.add(container)

  container.style.overflowY = 'scroll'
  container.style.overflowX = 'hidden'
  container.style.overscrollBehavior = 'contain'
  container.style.touchAction = 'pan-y'
  container.style.userSelect = 'none'
  container.style.webkitUserSelect = 'none'
  container.style.pointerEvents = 'auto'

  container.addEventListener('wheel', event => {
    event.stopPropagation()

    if (event.ctrlKey) return

    if (event.cancelable) {
      event.preventDefault()
    }

    const multiplier = event.deltaMode === 1
      ? 16
      : event.deltaMode === 2
        ? container.clientHeight
        : 1

    container.scrollTop += event.deltaY * multiplier

  }, { passive: false })

  let dragging = false
  let moved = false
  let startY = 0
  let startScroll = 0
  let pointerId: number | null = null

  container.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') return
    if (event.button !== 0) return

    const target = event.target as HTMLElement

    if (target.closest(
      'button, select, input, textarea, a, summary, label'
    )) return

    if (container.scrollHeight <= container.clientHeight) {
      return
    }

    dragging = true
    moved = false
    pointerId = event.pointerId
    startY = event.clientY
    startScroll = container.scrollTop

    event.stopPropagation()
  })

  container.addEventListener('pointermove', event => {
    if (!dragging || pointerId !== event.pointerId) return

    if (event.buttons !== 1) {
      dragging = false
      return
    }

    const distance = event.clientY - startY

    if (!moved && Math.abs(distance) < 5) return

    if (!moved) {
      moved = true
      container.setPointerCapture(event.pointerId)
    }

    container.scrollTop = startScroll - distance
    event.preventDefault()
    event.stopPropagation()
  })

  function stopDrag() {
    if (
      pointerId !== null &&
      container.hasPointerCapture(pointerId)
    ) {
      container.releasePointerCapture(pointerId)
    }

    dragging = false
    pointerId = null
  }

  container.addEventListener('pointerup', stopDrag)
  container.addEventListener('pointercancel', stopDrag)

  container.addEventListener('click', event => {
    if (moved) {
      moved = false
      event.preventDefault()
      event.stopPropagation()
    }
  }, true)
}

export function fitPopupIntoMap(
  container: HTMLElement,
  map: MapboxMap
) {
  const mapElement = map.getContainer()

  let frame = 0
  let popup: HTMLElement | null = null

  function fit() {
    if (!popup || !popup.isConnected) return

    const bounds = mapElement.getBoundingClientRect()
    const rect = popup.getBoundingClientRect()
    const padding = 20

    let dx = 0
    let dy = 0

    if (rect.left < bounds.left + padding) {
      dx = rect.left - bounds.left - padding
    } else if (rect.right > bounds.right - padding) {
      dx = rect.right - bounds.right + padding
    }

    if (rect.top < bounds.top + padding) {
      dy = rect.top - bounds.top - padding
    } else if (rect.bottom > bounds.bottom - padding) {
      dy = rect.bottom - bounds.bottom + padding
    }

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      map.panBy([dx, dy], {
        animate: false
      })
    }
  }

  function scheduleFit() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }

  function updateHeight() {
    container.style.maxHeight =
      Math.min(
        560,
        Math.max(100, mapElement.clientHeight - 100)
      ) + 'px'

    scheduleFit()
  }

  const resizeObserver = new ResizeObserver(updateHeight)

  const observer = new MutationObserver(() => {
    if (!popup) {
      attach()
    } else if (!popup.isConnected) {
      resizeObserver.disconnect()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  })

  function attach() {
    const element = container.closest<HTMLElement>(
      '.mapboxgl-popup'
    )

    if (!element || !element.isConnected) return

    popup = element

    resizeObserver.observe(container)
    resizeObserver.observe(popup)
    resizeObserver.observe(mapElement)

    updateHeight()
  }

  observer.observe(mapElement, {
    childList: true,
    subtree: true
  })

  attach()
}
