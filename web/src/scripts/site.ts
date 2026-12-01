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
    document.startViewTransition({update: apply, types: ['theme']})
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
  if (!/^\/projects\/[^/]+\/?$/.test(to.pathname)) return
  let img: HTMLElement | null = null
  if (lastLink && new URL(lastLink.href).pathname === to.pathname) {
    // A card: its own photo. A title in the home list: the cover currently on screen.
    img = lastLink.querySelector('img') ?? document.querySelector('.home-slide.is-current img')
  }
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
