import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { assetUrl } from './assetUrl'
import { registerPromptedSw } from './pwaUpdate'
import './styles.css'

document.documentElement.style.setProperty(
  '--hex-bg-pattern',
  `url('${assetUrl('brand/blackBackgroundPattern.jpg')}')`,
)

registerPromptedSw()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
