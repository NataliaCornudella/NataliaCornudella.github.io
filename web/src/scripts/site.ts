// Shared behaviour for every page: theme toggle, Information panel, page-transition morphs.

const root = document.documentElement
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- Blurred placeholders ------------------------------------------------------
// Each photo has a blurred preview painted behind it until it loads (see Photo.astro).
// Once the real photo is there the preview is removed: photos are letterboxed inside their
// box, and a leftover preview shows as a coloured fringe around the photo's own border.
const clearPlaceholder = (img: HTMLImageElement) => {
  img.style.backgroundImage = 'none'
  img.removeAttribute('data-lqip')
}
document.querySelectorAll<HTMLImageElement>('img[data-lqip]').forEach((img) => {
  if (img.complete && img.naturalWidth) clearPlaceholder(img)
  else {
    img.addEventListener('load', () => clearPlaceholder(img), {once: true})
    img.addEventListener('error', () => clearPlaceholder(img), {once: true})
  }
})

// ---- Theme -----------------------------------------------------------------
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  const apply = () => {
    root.dataset.theme = next
    try {
      localStorage.setItem('theme', next)
      localStorage.removeItem('darkMode') // key used by the old site
    } catch {
      /* private mode: theme just won't persist */
    }
  }
  // Soft crossfade between themes where supported
  if (document.startViewTransition && !reduced()) {
    const t = document.startViewTransition({update: apply, types: ['theme']})
    root.classList.add('vt-running')
    t.finished.finally(() => root.classList.remove('vt-running'))
  } else apply()
})

// ---- Information panel -----------------------------------------------------
const panel = document.querySelector<HTMLElement>('[data-info-panel]')
const toggles = document.querySelectorAll<HTMLAnchorElement>('[data-info-toggle]')

if (panel?.dataset.infoPanel === 'overlay') {
  const pushed = document.querySelectorAll<HTMLElement>('[data-info-push]')

  const setOpen = (open: boolean) => {
    root.classList.toggle('info-open', open)
    toggles.forEach((t) => t.setAttribute('aria-expanded', String(open)))
    const distance = open ? Math.min(panel.offsetHeight, window.innerHeight * 0.9) : 0
    pushed.forEach((el) => (el.style.transform = distance ? `translateY(-${distance}px)` : ''))
    if (open) panel.focus({preventScroll: true})
  }
  const isOpen = () => root.classList.contains('info-open')

  toggles.forEach((t) =>
    t.addEventListener('click', (e) => {
      e.preventDefault()
      setOpen(!isOpen())
    }),
  )
  panel.querySelector('[data-info-close]')?.addEventListener('click', () => setOpen(false))

  // Click anywhere outside the panel closes it (and doesn't also move the slider)
  document.addEventListener(
    'click',
    (e) => {
      if (!isOpen()) return
      const target = e.target as Node
      if (panel.contains(target) || [...toggles].some((t) => t.contains(target))) return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    },
    {capture: true},
  )
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) setOpen(false)
  })
  window.addEventListener('resize', () => isOpen() && setOpen(true))
}

// ---- Page transitions --------------------------------------------------------
// Cross-document view transitions are switched on in CSS (@view-transition). Here we pick
// which photo on the outgoing page morphs into the first photo of the project being opened
// (that photo carries `view-transition-name: hero`, see .vt-hero).
// While any transition runs, `html.vt-running` switches off the slide counter's blur: Chrome cancels
// a transition if a layer it captures has a backdrop blur, and the counter needs its own layer so
// it stays above the photo layer instead of hiding behind it.
const whileRunning = (vt: ViewTransition | null | undefined) => {
  if (!vt) return
  root.classList.add('vt-running')
  vt.finished.finally(() => root.classList.remove('vt-running'))
}
window.addEventListener('pageswap', (e) => whileRunning((e as Event & {viewTransition: ViewTransition | null}).viewTransition))
window.addEventListener('pagereveal', (e) => whileRunning((e as Event & {viewTransition: ViewTransition | null}).viewTransition))

let lastLink: HTMLAnchorElement | null = null
document.addEventListener('pointerdown', (e) => (lastLink = (e.target as Element).closest('a')), {capture: true})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') lastLink = (e.target as Element).closest?.('a') ?? null
})

type PageSwapEvent = Event & {viewTransition: ViewTransition | null; activation: {entry: {url: string}} | null}

window.addEventListener('pageswap', (event) => {
  const e = event as PageSwapEvent
  if (!e.viewTransition || !e.activation) return
  // This page's own hero (project pages) must not take part unless it's the one we choose
  document.querySelectorAll<HTMLElement>('.vt-hero').forEach((el) => (el.style.viewTransitionName = 'none'))

  const to = new URL(e.activation.entry.url)
  // Back to the home page: the photo on screen crossfades into the home slide (same full-screen box)
  if (to.pathname === '/') {
    const shown = document.querySelector<HTMLElement>('.project-slider .slide:not([hidden])')
    if (shown) shown.style.viewTransitionName = 'hero'
    return
  }
  if (!/^\/projects\/[^/]+\/?$/.test(to.pathname)) return
  let img: HTMLElement | null = null
  // A card on the index: its own photo, which grows into the project's first slide.
  if (lastLink && new URL(lastLink.href).pathname === to.pathname) img = lastLink.querySelector('img')
  // From the home page (a title in the list, the slider's centre zone, or Enter): the whole
  // full-screen home slide, so it crossfades with the project's first slide (same full-screen
  // box, so the two crops simply fade into each other).
  img ??= document.querySelector('.home-slide.is-current')
  if (img) img.style.viewTransitionName = 'hero'
})

// Back/forward restores pages from the bfcache: undo the names we set on the way out
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return
  document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]').forEach((el) => {
    el.style.viewTransitionName = ''
  })
})

export {}
