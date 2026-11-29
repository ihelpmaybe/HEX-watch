/**
 * Opt-in PWA updates only — never silent auto-reload.
 * Shows a gentle banner; user taps Update when ready.
 */
import { registerSW } from 'virtual:pwa-register'

const BANNER_ID = 'hex-watch-update-banner'

function showUpdateBanner(applyUpdate: () => void) {
  if (document.getElementById(BANNER_ID)) return

  const bar = document.createElement('div')
  bar.id = BANNER_ID
  bar.setAttribute('role', 'status')
  bar.style.cssText = [
    'position:fixed',
    'top:0',
    'left:0',
    'right:0',
    'z-index:99999',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'gap:12px',
    'flex-wrap:wrap',
    'padding:10px 16px',
    'background:linear-gradient(30deg,#ffdb01,#ff851f,#ff0f6f)',
    'color:#111',
    'font:600 14px Poppins,system-ui,sans-serif',
    'box-shadow:0 2px 12px rgba(0,0,0,.35)',
  ].join(';')

  const label = document.createElement('span')
  label.textContent = 'Update available'

  const updateBtn = document.createElement('button')
  updateBtn.type = 'button'
  updateBtn.textContent = 'Update'
  updateBtn.style.cssText =
    'cursor:pointer;border:0;border-radius:8px;padding:6px 14px;font:700 13px Poppins,system-ui,sans-serif;background:#111;color:#fff'
  updateBtn.addEventListener('click', () => applyUpdate())

  const laterBtn = document.createElement('button')
  laterBtn.type = 'button'
  laterBtn.textContent = 'Later'
  laterBtn.style.cssText =
    'cursor:pointer;border:1px solid rgba(0,0,0,.35);border-radius:8px;padding:6px 14px;font:600 13px Poppins,system-ui,sans-serif;background:transparent;color:#111'
  laterBtn.addEventListener('click', () => bar.remove())

  bar.append(label, updateBtn, laterBtn)
  document.body.prepend(bar)
}

export function registerPromptedSw() {
  if (typeof window === 'undefined') return
  if (!('serviceWorker' in navigator)) return

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      showUpdateBanner(() => {
        void updateSW(true)
      })
    },
  })
}
