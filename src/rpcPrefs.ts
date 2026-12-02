import { CHAINS, type ChainKey } from './hex'

const STORAGE_KEY = 'hex-watch/custom-rpc/v1'
const MAX_PER_CHAIN = 8

type Store = Record<ChainKey, string[]>

function empty(): Store {
  return { ethereum: [], pulsechain: [] }
}

function isDeadHost(url: string): boolean {
  return /g4mm4\.io/i.test(url)
}

export function normalizeRpcUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Paste an RPC URL.')
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    throw new Error('That is not a valid URL.')
  }
  if (url.username || url.password) throw new Error('Put the key in the path or query, not user:pass.')
  const host = url.hostname.toLowerCase()
  const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  if (!local && !host.includes('.')) throw new Error('That is not a valid URL.')
  if (/\s|%20/i.test(host)) throw new Error('That is not a valid URL.')
  if (url.protocol === 'http:' && !local) throw new Error('Use https, except for localhost.')
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Use an http(s) RPC URL.')
  if (isDeadHost(url.href)) throw new Error('That host is offline. Use another RPC.')
  url.hash = ''
  return url.toString().replace(/\/$/, '')
}

function readStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<Store>
    const next = empty()
    let dirty = false
    for (const chain of ['ethereum', 'pulsechain'] as const) {
      const list = parsed[chain]
      if (!Array.isArray(list)) {
        if (list != null) dirty = true
        continue
      }
      for (const item of list) {
        if (typeof item !== 'string' || isDeadHost(item)) {
          dirty = true
          continue
        }
        try {
          const url = normalizeRpcUrl(item)
          if (!next[chain].includes(url)) next[chain].push(url)
          if (url !== item) dirty = true
        } catch {
          dirty = true
        }
      }
    }
    if (dirty) writeStore(next)
    return next
  } catch {
    return empty()
  }
}

function writeStore(store: Store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

export function customRpcUrls(chain: ChainKey): string[] {
  return readStore()[chain]
}

/** Saved URLs first, then the built-in list. */
export function rpcUrlsFor(chain: ChainKey): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const url of [...customRpcUrls(chain), ...CHAINS[chain].rpcUrls]) {
    if (isDeadHost(url) || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }
  return out
}

export function addCustomRpc(chain: ChainKey, raw: string): string {
  const url = normalizeRpcUrl(raw)
  const store = readStore()
  if (store[chain].includes(url)) return url
  if (store[chain].length >= MAX_PER_CHAIN) {
    throw new Error(`Keep it to ${MAX_PER_CHAIN} extra RPCs on this chain.`)
  }
  store[chain].unshift(url)
  writeStore(store)
  return url
}

export function removeCustomRpc(chain: ChainKey, url: string) {
  const store = readStore()
  store[chain] = store[chain].filter((item) => item !== url)
  writeStore(store)
}
