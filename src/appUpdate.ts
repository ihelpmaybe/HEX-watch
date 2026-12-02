declare const __APP_BUILD__: string

export type RemoteVersion = {
  build: string
  at?: string
}

const DISMISS_KEY = 'hex-watch/app-update-ask/v1'

export function localAppBuild(): string {
  try {
    return typeof __APP_BUILD__ === 'string' && __APP_BUILD__ ? __APP_BUILD__ : 'dev'
  } catch {
    return 'dev'
  }
}

export function wasAskDismissedToday(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    const day = new Date().toISOString().slice(0, 10)
    return raw === day
  } catch {
    return false
  }
}

export function dismissAskForToday(): void {
  try {
    localStorage.setItem(DISMISS_KEY, new Date().toISOString().slice(0, 10))
  } catch {
    /* ignore */
  }
}

export async function fetchRemoteVersion(): Promise<RemoteVersion> {
  const base = import.meta.env.BASE_URL || '/'
  const url = `${base}version.json?t=${Date.now()}`
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Could not reach version file (${res.status})`)
  const data = (await res.json()) as Partial<RemoteVersion>
  if (!data || typeof data.build !== 'string' || !data.build) {
    throw new Error('Version file looks empty.')
  }
  return { build: data.build, at: typeof data.at === 'string' ? data.at : undefined }
}

export function isNewerBuild(remote: string, local: string): boolean {
  if (!remote || !local) return false
  if (local.startsWith('dev')) return remote !== local
  return remote !== local
}

/** User-chosen reload only — never call this without a click. */
export function reloadForUpdate(): void {
  window.location.reload()
}
