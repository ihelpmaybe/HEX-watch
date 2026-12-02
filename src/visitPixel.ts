/** Anonymous hub visit pixel (one hit per browser session). No Google/Meta. */
export function loadVisitPixel(site: 'hex-watch' | 'hsi-watch'): void {
  if (typeof document === 'undefined') return
  const sel = `script[src*="visit-pixel.js"][data-site="${site}"]`
  if (document.querySelector(sel)) return

  const cfg = document.createElement('script')
  cfg.src = 'https://ihelpmaybe.github.io/js/visits-config.js'
  cfg.onload = () => {
    const s = document.createElement('script')
    s.src = 'https://ihelpmaybe.github.io/js/visit-pixel.js'
    s.defer = true
    s.setAttribute('data-site', site)
    document.head.appendChild(s)
  }
  document.head.appendChild(cfg)
}
