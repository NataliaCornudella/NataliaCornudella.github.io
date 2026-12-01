// Click-left/right, arrow keys and swipe navigation for the sliders, plus slide crossfades.

type Handlers = {next: () => void; prev: () => void}

const SWIPE_THRESHOLD = 50

const infoOpen = () => document.documentElement.classList.contains('info-open')
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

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

/**
 * Crossfade between slides, both starting at the same time. The new photo fades in on top
 * with a quick ease-out; the old one underneath fades out a bit faster (OUT_SHARE), so it
 * clears quickly without leaving a white gap. Only the slides involved are displayed; the rest stay
 * `hidden`, so lazy images elsewhere don't load.
 */
const running = new WeakMap<HTMLElement, Animation[]>()
const IN_EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const OUT_EASE = 'cubic-bezier(0.4, 0, 0.6, 1)'
const OUT_SHARE = 0.75 // old photo fades out in 3/4 of the time (0.24s of the 0.32s slide change)

export function crossfade(from: HTMLElement | undefined, to: HTMLElement, {duration = 320} = {}) {
  if (from === to) return
  const parent = to.parentElement!
  const fromVisible = !!from && !from.hidden
  // Fast clicking: end whatever is still fading and hide everything but the target
  running.get(parent)?.forEach((a) => a.cancel())
  parent.querySelectorAll<HTMLElement>(':scope > *').forEach((el) => {
    if (el !== to) el.hidden = true
    el.classList.toggle('is-current', el === to)
  })
  to.hidden = false
  if (!from || !fromVisible || reducedMotion() || !to.animate) return

  from.hidden = false // keep it on screen while it fades out
  to.style.zIndex = '1' // new photo on top
  const a = from.animate({opacity: 0}, {duration: duration * OUT_SHARE, easing: OUT_EASE, fill: 'forwards'})
  const b = to.animate([{opacity: 0}, {opacity: 1}], {duration, easing: IN_EASE})
  running.set(parent, [a, b])
  a.finished
    .then(() => {
      from.hidden = true
      a.cancel()
      to.style.zIndex = ''
    })
    .catch(() => (to.style.zIndex = ''))
}
