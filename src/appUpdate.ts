declare const __APP_BUILD__: string

export type RemoteVersion = {
  build: string
  at?: string
}

export function localAppBuild(): string {
  try {
    return typeof __APP_BUILD__ === 'string' && __APP_BUILD__ ? __APP_BUILD__ : 'dev'
  } catch {
    return 'dev'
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

export function reloadForUpdate(): void {
  window.location.reload()
}
