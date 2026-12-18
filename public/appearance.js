// Intentionally synchronous. Set the palette before the first stylesheet paints.
;(() => {
  const key = 'guava.appearance'
  const media = window.matchMedia('(prefers-color-scheme: light)')
  const root = document.documentElement
  function apply(value) {
    const mode = ['dark', 'light', 'system'].includes(value) ? value : 'dark'
    root.dataset.appearance = mode
    root.dataset.theme = mode === 'system' ? (media.matches ? 'light' : 'dark') : mode
    window.dispatchEvent(new Event('guava:appearance-changed'))
  }
  let saved
  try { saved = localStorage.getItem(key) } catch { /* Private storage may be blocked. */ }
  apply(saved)
  media.addEventListener('change', () => apply(root.dataset.appearance))
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue)
  })
  window.addEventListener('guava:appearance', event => {
    apply(event.detail)
    try { localStorage.setItem(key, root.dataset.appearance) } catch { /* Keep the session choice. */ }
  })
})()
