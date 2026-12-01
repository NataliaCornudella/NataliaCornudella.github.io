// Shared behaviour for every page: theme toggle and the Information panel.

const root = document.documentElement

// ---- Theme -----------------------------------------------------------------
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  try {
    localStorage.setItem('theme', next)
    localStorage.removeItem('darkMode') // key used by the old site
  } catch {
    /* private mode: theme just won't persist */
  }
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

export {}
