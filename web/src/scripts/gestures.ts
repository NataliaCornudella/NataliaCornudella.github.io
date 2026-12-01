// Click-left/right, arrow keys and swipe navigation for the sliders.

type Handlers = {next: () => void; prev: () => void}

const SWIPE_THRESHOLD = 50

const infoOpen = () => document.documentElement.classList.contains('info-open')

export function attachGestures(area: HTMLElement, {next, prev}: Handlers) {
  // Click halves + matching cursor
  const isLeft = (clientX: number) => {
    const r = area.getBoundingClientRect()
    return clientX - r.left < r.width / 2
  }
  area.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a, button')) return
    isLeft(e.clientX) ? prev() : next()
  })
  area.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    area.style.cursor = isLeft(e.clientX) ? 'w-resize' : 'e-resize'
  })

  // Arrow keys
  document.addEventListener('keydown', (e) => {
    if (infoOpen() || e.altKey || e.metaKey || e.ctrlKey) return
    const t = e.target as HTMLElement
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      next()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      prev()
    }
  })

  // Swipe: horizontal or vertical, whichever is stronger
  let x0 = 0
  let y0 = 0
  area.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
    },
    {passive: true},
  )
  area.addEventListener('touchend', (e) => {
    if (e.changedTouches.length !== 1 || e.touches.length > 0) return
    const dx = e.changedTouches[0].clientX - x0
    const dy = e.changedTouches[0].clientY - y0
    const main = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (Math.abs(main) < SWIPE_THRESHOLD) return
    main < 0 ? next() : prev()
  })
}

/** Start downloading the images of the given slides without showing them. */
export function warm(slides: (Element | undefined)[]) {
  for (const s of slides) {
    s?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
      img.loading = 'eager'
    })
  }
}
