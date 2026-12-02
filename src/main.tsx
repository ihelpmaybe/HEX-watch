import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { assetUrl } from './assetUrl'
import { clearServiceWorkers } from './clearServiceWorkers'
import { loadVisitPixel } from './visitPixel'
import './styles.css'

document.documentElement.style.setProperty(
  '--hex-bg-pattern',
  `url('${assetUrl('brand/blackBackgroundPattern.jpg')}')`,
)

void clearServiceWorkers()
loadVisitPixel('hex-watch')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
