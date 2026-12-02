import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

/** Emits version.json and injects __APP_BUILD__ for polite update checks. */
export function appVersionPlugin(): Plugin {
  const build =
    (process.env.GITHUB_SHA && process.env.GITHUB_SHA.slice(0, 12)) ||
    (process.env.VITE_APP_BUILD && String(process.env.VITE_APP_BUILD)) ||
    `local-${new Date().toISOString().replace(/[:.]/g, '').slice(0, 15)}`

  const payload = JSON.stringify(
    { build, at: new Date().toISOString() },
    null,
    2,
  )

  return {
    name: 'app-version',
    config() {
      return {
        define: {
          __APP_BUILD__: JSON.stringify(build),
        },
      }
    },
    buildStart() {
      const pub = path.resolve(process.cwd(), 'public')
      fs.mkdirSync(pub, { recursive: true })
      fs.writeFileSync(path.join(pub, 'version.json'), `${payload}\n`)
    },
    writeBundle(output) {
      const dir = output.dir || path.resolve(process.cwd(), 'dist')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'version.json'), `${payload}\n`)
    },
  }
}
