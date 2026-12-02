import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { appVersionPlugin } from './vite-app-version'

// GitHub project pages need /<repo>/ ; set BASE_PATH in CI.
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [react(), appVersionPlugin()],
})
