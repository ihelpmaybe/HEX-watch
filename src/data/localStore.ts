import { getAddress, isAddress, type Address } from 'viem'
import type { ChainKey } from '../hex'
import type { StakeStatus } from '../hexMath'
export interface WatchedAddress {
  id: string
  address: Address
  label: string
  createdAt: string
}

export interface StakeRow {
  index: number
  stakeId: number
  stakedHearts: string
  stakedHex: string
  shares: string
  lockedDay: number
  stakedDays: number
  unlockedDay: number
  isAutoStake: boolean
  status: StakeStatus
  progressPct: number
  startDate: string
  endDate: string
  graceEndDate: string
  payoutHex: string
  currentHex: string
  startUsd: string
  currentUsd: string
  startEth: string
  currentEth: string
  currentPls: string
  apy: string
  penaltyHex: string
  ifEndedHex: string
  hsi: string | null
  hdrnClaimable: string
  hdrnClaimableUsd: string
  hdrnMintedDays: number
  hdrnLaunchBonus: number
  hdrnLoaned: boolean
  /** Communis start/end bonus still claimable (0 if none / already minted / ineligible). */
  comClaimable: string
  comClaimableUsd: string
  comClaimKind: 'start' | 'end' | null
  gasNative: string
  gasUsd: string
  gasNote: string
  gasEthUsd: string
  gasPlsUsd: string
  gasPremium: string
  /** True when reconstructed from StakeEnd/StakeStart logs (not live stakeLists). */
  historical?: boolean
}

export interface AddressSnapshot {
  chain: ChainKey
  address: Address
  currentDay: number
  liquidHex: string
  stakes: StakeRow[]
  hsiCount: number
  observedAt: string
  rpcUsed: string
  quoteSource: string
}

const STORAGE_KEY = 'hex-watch/watchlist/v1'
const SAMPLE_SEED_KEY = 'hex-watch/sample-seed/v6'

const SNAPSHOT_CACHE_KEY = 'hex-watch/snapshots/v5'
export const CACHE_STALE_MS = 12 * 60 * 60 * 1000
export const BOTH_CHAINS: ChainKey[] = ['ethereum', 'pulsechain']

interface SnapshotCacheFile {
  version: 1
  byChain: Partial<Record<ChainKey, { savedAt: string; snapshots: AddressSnapshot[] }>>
}

/**
 * Public sample wallets with live stakes.
 * ETH: native stake on Ac051… + 2 HSIs on 7Bc3…
 * Pulse: HSI / multi-stake wallets from recent StakeStart logs.
 */
const SAMPLE_STAKERS: { address: Address; label: string }[] = [
  { address: '0x7Bc305aDd61a819C139FC78852896e6871219750', label: 'Demo · HSI owner' },
  { address: '0xAc051F33b50Df8fEfB131312E1C3eC9682C0b60B', label: 'Demo · ETH native' },
  { address: '0x0aF25044F535566B1300235FC5c2368f21578D1f', label: 'Demo · Pulse A' },
  { address: '0x6Fc1081eF00c83dDD831BE1E81145c06C3DE942c', label: 'Demo · Pulse B' },
  { address: '0x9eF8D25059c130eDE89A17b15cc32D6057839425', label: 'Demo · Pulse multi' },
  { address: '0xB591aCcF75cF5eEF0a1B22859c2c827DdcF2BA93', label: 'Demo · Pulse C' },
]

/** Older seed that may still sit in localStorage. */
const LEGACY_SAMPLE_LABELS: Record<string, string> = {
  '0x0347b27ec362bd03d475155b696f9cd696b4aefa': 'Demo · Pulse D',
}

function shortWatchLabel(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function isPlaceholderWatchLabel(label: string, address: string) {
  const short = shortWatchLabel(address)
  const trimmed = label.trim()
  if (!trimmed) return true
  if (trimmed === short || trimmed.toLowerCase() === address.toLowerCase()) return true
  if (/^sample\b/i.test(trimmed)) return true
  return false
}

function sampleLabelFor(address: string): string | undefined {
  const key = address.toLowerCase()
  const hit = SAMPLE_STAKERS.find((s) => s.address.toLowerCase() === key)
  if (hit?.label) return hit.label
  return LEGACY_SAMPLE_LABELS[key]
}

export function loadWatchlist(): WatchedAddress[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as WatchedAddress[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item) => isAddress(item.address))
  } catch {
    return []
  }
}

/** Apply demo nicknames for known sample wallets (or placeholders). */
function withSampleNames(list: WatchedAddress[]): { list: WatchedAddress[]; dirty: boolean } {
  let dirty = false
  const next = list.map((entry) => {
    const want = sampleLabelFor(entry.address)
    if (!want) return entry
    // Always keep known demo wallets labeled as Demo · …
    if (isDemoWatchAddress(entry.address)) {
      if (entry.label === want) return entry
      dirty = true
      return { ...entry, label: want }
    }
    if (!isPlaceholderWatchLabel(entry.label, entry.address)) return entry
    if (want === entry.label) return entry
    dirty = true
    return { ...entry, label: want }
  })
  return { list: next, dirty }
}

const SAMPLE_ADDRS = new Set([
  ...SAMPLE_STAKERS.map((s) => s.address.toLowerCase()),
  ...Object.keys(LEGACY_SAMPLE_LABELS),
])

export function isDemoWatchAddress(address: string): boolean {
  return SAMPLE_ADDRS.has(address.toLowerCase())
}

export function watchlistHasDemos(list: WatchedAddress[]): boolean {
  return list.some((e) => isDemoWatchAddress(e.address))
}

/**
 * Load watchlist only — no silent sample inject.
 * Still refreshes demo nicknames when labels are placeholders.
 */
export function seedSampleWatchlist(): WatchedAddress[] {
  const existing = loadWatchlist()
  const named = withSampleNames(existing)
  if (named.dirty) saveWatchlist(named.list)
  return named.list
}

/** Opt-in: add public demo stakers (and mark seed so we can disclose them). */
export function installDemoWatchlist(existing: WatchedAddress[] = loadWatchlist()): WatchedAddress[] {
  const named = withSampleNames(existing)
  const known = new Set(named.list.map((e) => e.address.toLowerCase()))
  const added: WatchedAddress[] = []
  const now = new Date().toISOString()
  for (const sample of SAMPLE_STAKERS) {
    if (known.has(sample.address.toLowerCase())) continue
    added.push({
      id: crypto.randomUUID(),
      address: sample.address,
      label: sample.label || shortWatchLabel(sample.address),
      createdAt: now,
    })
  }
  const next = [...added, ...named.list]
  saveWatchlist(next)
  localStorage.setItem(SAMPLE_SEED_KEY, '1')
  return next
}

/** Remove demo wallets from the watchlist (keeps any real addresses). */
export function clearDemoWatchlist(existing: WatchedAddress[] = loadWatchlist()): WatchedAddress[] {
  const next = existing.filter((e) => !isDemoWatchAddress(e.address))
  saveWatchlist(next)
  localStorage.removeItem(SAMPLE_SEED_KEY)
  return next
}

export function loadCachedSnapshotsBoth(): {
  snapshots: AddressSnapshot[]
  savedAt: string | null
} {
  const snaps: AddressSnapshot[] = []
  let oldest: string | null = null
  for (const chain of BOTH_CHAINS) {
    const { snapshots, savedAt } = loadCachedSnapshots(chain)
    snaps.push(...snapshots)
    // Staleness must follow the older chain so one fresh side can't hide a stale one.
    if (savedAt && (!oldest || savedAt < oldest)) oldest = savedAt
  }
  return { snapshots: snaps, savedAt: oldest }
}

export function pruneCachedSnapshotsBoth(watchlist: WatchedAddress[]) {
  const snaps: AddressSnapshot[] = []
  let oldest: string | null = null
  for (const chain of BOTH_CHAINS) {
    const pruned = pruneCachedSnapshots(chain, watchlist)
    snaps.push(...pruned.snapshots)
    if (pruned.savedAt && (!oldest || pruned.savedAt < oldest)) oldest = pruned.savedAt
  }
  return { snapshots: snaps, savedAt: oldest }
}

export function missingWatchlistSnapshotsBoth(
  watchlist: WatchedAddress[],
  snapshots: AddressSnapshot[],
): WatchedAddress[] {
  return watchlist.filter((w) => {
    const addr = w.address.toLowerCase()
    const haveEth = snapshots.some((s) => s.chain === 'ethereum' && s.address.toLowerCase() === addr)
    const havePls = snapshots.some((s) => s.chain === 'pulsechain' && s.address.toLowerCase() === addr)
    return !haveEth || !havePls
  })
}

export function saveWatchlist(entries: WatchedAddress[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

function readSnapshotCache(): SnapshotCacheFile {
  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY)
    if (!raw) return { version: 1, byChain: {} }
    const parsed = JSON.parse(raw) as SnapshotCacheFile
    if (!parsed || parsed.version !== 1 || typeof parsed.byChain !== 'object') {
      return { version: 1, byChain: {} }
    }
    return parsed
  } catch {
    return { version: 1, byChain: {} }
  }
}

export function loadCachedSnapshots(chain: ChainKey): {
  snapshots: AddressSnapshot[]
  savedAt: string | null
} {
  const entry = readSnapshotCache().byChain[chain]
  if (!entry?.snapshots?.length) return { snapshots: [], savedAt: null }
  return {
    snapshots: entry.snapshots
      .filter((s) => isAddress(s.address))
      .map((s) => ({
        ...s,
        stakes: (s.stakes ?? []).map((st) => normalizeStakeRow(st)),
      })),
    savedAt: entry.savedAt ?? null,
  }
}

function normalizeStakeRow(st: StakeRow): StakeRow {
  return {
    ...st,
    hdrnClaimable: st.hdrnClaimable ?? '0',
    hdrnClaimableUsd: st.hdrnClaimableUsd ?? '—',
    hdrnMintedDays: st.hdrnMintedDays ?? 0,
    hdrnLaunchBonus: st.hdrnLaunchBonus ?? 0,
    hdrnLoaned: st.hdrnLoaned ?? false,
    comClaimable: st.comClaimable ?? '0',
    comClaimableUsd: st.comClaimableUsd ?? '—',
    comClaimKind: st.comClaimKind ?? null,
    currentPls: st.currentPls ?? '—',
    gasEthUsd: st.gasEthUsd ?? '—',
    gasPlsUsd: st.gasPlsUsd ?? '—',
    gasPremium: st.gasPremium ?? '',
  }
}

function writeSnapshotCache(file: SnapshotCacheFile) {
  try {
    localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(file))
  } catch (error) {
    const quota =
      (typeof DOMException !== 'undefined' &&
        error instanceof DOMException &&
        error.name === 'QuotaExceededError') ||
      (error instanceof Error && /quota/i.test(error.message))
    if (quota) {
      throw new Error('Browser storage full — clear demo data or export a backup, then retry.')
    }
    throw error
  }
}

export function saveCachedSnapshots(
  chain: ChainKey,
  snapshots: AddressSnapshot[],
  savedAt: string = new Date().toISOString(),
) {
  const file = readSnapshotCache()
  file.byChain[chain] = {
    savedAt,
    snapshots,
  }
  writeSnapshotCache(file)
}

/** Remove one chain’s snapshot cache entry. */
export function clearCachedSnapshots(chain: ChainKey) {
  const file = readSnapshotCache()
  if (!file.byChain[chain]) return
  delete file.byChain[chain]
  writeSnapshotCache(file)
}

/** Fresh RPC rows win; missing addresses fall back to the prior cache for that chain. */
export function mergeSnapshotsWithCache(
  chain: ChainKey,
  fresh: AddressSnapshot[],
  watchlist: WatchedAddress[],
): AddressSnapshot[] {
  const freshMap = new Map(fresh.map((s) => [s.address.toLowerCase(), s]))
  const { snapshots: prior } = loadCachedSnapshots(chain)
  const priorMap = new Map(prior.map((s) => [s.address.toLowerCase(), s]))
  const out: AddressSnapshot[] = []
  for (const entry of watchlist) {
    const key = entry.address.toLowerCase()
    const hit = freshMap.get(key) ?? priorMap.get(key)
    if (hit) out.push(hit)
  }
  return out
}

export function pruneCachedSnapshots(chain: ChainKey, watchlist: WatchedAddress[]) {
  const { snapshots, savedAt } = loadCachedSnapshots(chain)
  if (!snapshots.length) return { snapshots: [], savedAt }
  const keep = new Set(watchlist.map((w) => w.address.toLowerCase()))
  const next = snapshots.filter((s) => keep.has(s.address.toLowerCase()))
  if (next.length !== snapshots.length) {
    if (next.length === 0) {
      clearCachedSnapshots(chain)
      return { snapshots: [], savedAt: null }
    }
    // Keep original savedAt — pruning is not a chain refresh.
    saveCachedSnapshots(chain, next, savedAt ?? new Date().toISOString())
  }
  return { snapshots: next, savedAt }
}

export function cacheIsStale(savedAt: string | null, staleMs = CACHE_STALE_MS): boolean {
  if (!savedAt) return true
  const t = Date.parse(savedAt)
  if (!Number.isFinite(t)) return true
  return Date.now() - t >= staleMs
}

export function missingWatchlistSnapshots(
  watchlist: WatchedAddress[],
  snapshots: AddressSnapshot[],
): WatchedAddress[] {
  const have = new Set(snapshots.map((s) => s.address.toLowerCase()))
  return watchlist.filter((w) => !have.has(w.address.toLowerCase()))
}

export function normalizeAddress(input: string): Address {
  const trimmed = input.trim()
  if (!isAddress(trimmed)) throw new Error('Enter a valid 0x address.')
  return getAddress(trimmed)
}


