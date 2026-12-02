import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import { buildLocalBackup, parseLocalBackup } from './backup'
import {
  replaceCostBasis,
  type CostBasisMap,
} from './costBasis'
import {
  BOTH_CHAINS,
  cacheIsStale,
  clearCachedSnapshots,
  loadSnapshot,
  mergeSnapshotsWithCache,
  missingWatchlistSnapshotsBoth,
  pruneCachedSnapshotsBoth,
  saveCachedSnapshots,
  saveWatchlist,
  type AddressSnapshot,
  type StakeRow,
  type WatchedAddress,
} from './data'
import { loadGasBoard, type GasBoard } from './gasBoard'
import { CHAINS, type ChainKey } from './hex'
import { loadQuotesBoth } from './quotes'
import {
  loadEndedHistoryForWatchlist,
  type HistoryProgress,
} from './stakeHistory'
import { loadTshareBoth, type TshareSnap } from './tshare'
import { shortSyncError } from './ui/format'
import type { View } from './ui/types'

export type UpdateNeed = 'idle' | 'index' | 'stale' | 'fresh'

export function evaluateUpdateNeed(
  nextWatch: WatchedAddress[],
  nextSnaps: AddressSnapshot[],
  savedAt: string | null,
  setAskUpdate: Dispatch<SetStateAction<boolean>>,
  setUpdateReason: Dispatch<SetStateAction<string | null>>,
): UpdateNeed {
  if (nextWatch.length === 0) {
    setAskUpdate(false)
    setUpdateReason(null)
    return 'idle'
  }
  const missing = missingWatchlistSnapshotsBoth(nextWatch, nextSnaps)
  if (missing.length > 0) {
    setAskUpdate(false)
    setUpdateReason(null)
    return 'index'
  }
  if (cacheIsStale(savedAt)) {
    setAskUpdate(true)
    setUpdateReason(
      savedAt
        ? `Local data from ${new Date(savedAt).toLocaleString()}. Update from chain?`
        : 'Local cache is stale. Update from chain?',
    )
    return 'stale'
  }
  setAskUpdate(false)
  setUpdateReason(null)
  return 'fresh'
}

export function persistWatchlist(
  next: WatchedAddress[],
  setWatchlist: Dispatch<SetStateAction<WatchedAddress[]>>,
  setSnapshots: Dispatch<SetStateAction<AddressSnapshot[]>>,
  setCacheSavedAt: Dispatch<SetStateAction<string | null>>,
  setAskUpdate: Dispatch<SetStateAction<boolean>>,
  setUpdateReason: Dispatch<SetStateAction<string | null>>,
): UpdateNeed {
  setWatchlist(next)
  saveWatchlist(next)
  const pruned = pruneCachedSnapshotsBoth(next)
  setSnapshots(pruned.snapshots)
  setCacheSavedAt(pruned.savedAt)
  return evaluateUpdateNeed(
    next,
    pruned.snapshots,
    pruned.savedAt,
    setAskUpdate,
    setUpdateReason,
  )
}

export async function loadAllSnapshots(args: {
  entries: WatchedAddress[]
  syncingRef: MutableRefObject<boolean>
  snapshots: AddressSnapshot[]
  cacheSavedAt: string | null
  setSnapshots: Dispatch<SetStateAction<AddressSnapshot[]>>
  setCacheSavedAt: Dispatch<SetStateAction<string | null>>
  setAskUpdate: Dispatch<SetStateAction<boolean>>
  setUpdateReason: Dispatch<SetStateAction<string | null>>
  setLoading: Dispatch<SetStateAction<boolean>>
  setLoadError: Dispatch<SetStateAction<string | null>>
  setGasBoard: Dispatch<SetStateAction<GasBoard | null>>
  setTshareBoard: Dispatch<SetStateAction<Record<ChainKey, TshareSnap> | null>>
}): Promise<void> {
  const {
    entries,
    syncingRef,
    snapshots,
    cacheSavedAt,
    setSnapshots,
    setCacheSavedAt,
    setAskUpdate,
    setUpdateReason,
    setLoading,
    setLoadError,
    setGasBoard,
    setTshareBoard,
  } = args

  if (syncingRef.current) return
  if (entries.length === 0) {
    setSnapshots([])
    for (const key of BOTH_CHAINS) saveCachedSnapshots(key, [])
    setCacheSavedAt(new Date().toISOString())
    setAskUpdate(false)
    setUpdateReason(null)
    return
  }
  syncingRef.current = true
  setLoading(true)
  setLoadError(null)
  setAskUpdate(false)
  setUpdateReason(null)
  try {
    const quotesByChain = await loadQuotesBoth()
    const board = await loadGasBoard({
      ...quotesByChain.ethereum,
      plsUsd: quotesByChain.pulsechain.plsUsd,
      source: `${quotesByChain.ethereum.source} + ${quotesByChain.pulsechain.source}`,
    })
    setGasBoard(board)

    try {
      const tshare = await loadTshareBoth({
        ethereum: quotesByChain.ethereum.hexUsd,
        pulsechain: quotesByChain.pulsechain.hexUsd,
      })
      setTshareBoard(tshare)
    } catch {
      /* keep prior */
    }

    const freshByChain: Record<ChainKey, AddressSnapshot[]> = {
      ethereum: [],
      pulsechain: [],
    }
    const errors: string[] = []
    const jobs = BOTH_CHAINS.flatMap((key) =>
      entries.map((entry) => ({ key, entry })),
    )
    const settled = await Promise.allSettled(
      jobs.map(({ key, entry }) =>
        loadSnapshot(key, entry.address, board, quotesByChain[key]).then((snap) => ({
          key,
          snap,
        })),
      ),
    )
    settled.forEach((result, i) => {
      const { key, entry } = jobs[i]
      if (result.status === 'fulfilled') {
        freshByChain[result.value.key].push(result.value.snap)
        return
      }
      errors.push(
        `${CHAINS[key].label} ${entry.address.slice(0, 6)}…: ${shortSyncError(result.reason)}`,
      )
    })

    if (freshByChain.ethereum.length === 0 && freshByChain.pulsechain.length === 0) {
      throw new Error(errors[0] ?? 'Refresh failed on both chains.')
    }

    const savedAt = new Date().toISOString()
    const byChain: Record<ChainKey, AddressSnapshot[]> = {
      ethereum: [],
      pulsechain: [],
    }
    for (const key of BOTH_CHAINS) {
      const merged = mergeSnapshotsWithCache(key, freshByChain[key], entries)
      byChain[key] = merged
      if (merged.length === 0) {
        clearCachedSnapshots(key)
      } else {
        saveCachedSnapshots(key, merged, savedAt)
      }
    }
    const next = [...byChain.ethereum, ...byChain.pulsechain]
    setSnapshots(next)
    setCacheSavedAt(savedAt)
    setAskUpdate(false)
    setUpdateReason(null)
    if (errors.length) {
      setLoadError(
        `Partial sync · kept last good read where RPC failed · ${errors.slice(0, 2).join(' · ')}`,
      )
    } else {
      setLoadError(null)
    }
  } catch (error) {
    setLoadError(error instanceof Error ? error.message : 'Refresh failed.')
    evaluateUpdateNeed(entries, snapshots, cacheSavedAt, setAskUpdate, setUpdateReason)
  } finally {
    syncingRef.current = false
    setLoading(false)
  }
}

export async function loadStakeHistoryScan(args: {
  force: boolean
  watchlist: WatchedAddress[]
  chain: ChainKey | 'all'
  historyLoadingRef: MutableRefObject<boolean>
  setHistoryByKey: Dispatch<SetStateAction<Record<string, StakeRow[]>>>
  setHistoryReady: Dispatch<SetStateAction<boolean>>
  setHistoryLoading: Dispatch<SetStateAction<boolean>>
  setHistoryError: Dispatch<SetStateAction<string | null>>
  setHistoryProgress: Dispatch<SetStateAction<string | null>>
}): Promise<void> {
  const {
    force,
    watchlist,
    chain,
    historyLoadingRef,
    setHistoryByKey,
    setHistoryReady,
    setHistoryLoading,
    setHistoryError,
    setHistoryProgress,
  } = args

  if (historyLoadingRef.current) return
  if (watchlist.length === 0) {
    setHistoryByKey({})
    setHistoryReady(true)
    return
  }
  historyLoadingRef.current = true
  setHistoryLoading(true)
  setHistoryError(null)
  setHistoryProgress('Reading quotes…')
  try {
    const quotes = await loadQuotesBoth()
    const addrs = watchlist.map((w) => w.address)
    const chains: ChainKey[] = chain === 'all' ? [...BOTH_CHAINS] : [chain]
    const result = await loadEndedHistoryForWatchlist(
      addrs,
      {
        ethereum: quotes.ethereum.hexUsd,
        pulsechain: quotes.pulsechain.hexUsd,
      },
      {
        force,
        chains,
        onProgress: (p: HistoryProgress) => setHistoryProgress(p.label),
        onPartial: (key, stakes) => {
          setHistoryByKey((prev) => ({ ...prev, [key]: stakes }))
          setHistoryReady(true)
        },
      },
    )
    setHistoryByKey((prev) => {
      const next = { ...prev }
      for (const [k, stakes] of Object.entries(result.byKey)) {
        next[k] = stakes
      }
      if (force && chain !== 'all') {
        for (const k of Object.keys(next)) {
          if (!k.startsWith(`${chain}:`)) continue
          if (!result.byKey[k]) delete next[k]
        }
      }
      return next
    })
    if (result.errors.length) {
      setHistoryError(`Partial history · ${result.errors.slice(0, 2).join(' · ')}`)
    } else if (result.partial) {
      setHistoryError('Partial history · some RPC ranges failed')
    }
    setHistoryReady(true)
  } catch (error) {
    setHistoryError(error instanceof Error ? error.message : 'History scan failed.')
  } finally {
    setHistoryProgress(null)
    setHistoryLoading(false)
    historyLoadingRef.current = false
  }
}

export function exportLocalBackupFile(
  watchlist: WatchedAddress[],
  costBasis: CostBasisMap,
): void {
  const payload = buildLocalBackup(watchlist, costBasis)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `hex-watch-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export async function importLocalBackupFile(args: {
  file: File
  setFormError: Dispatch<SetStateAction<string | null>>
  setCostBasis: Dispatch<SetStateAction<CostBasisMap>>
  setAddrFilter: Dispatch<SetStateAction<'all' | string>>
  setAskUpdate: Dispatch<SetStateAction<boolean>>
  setWatchlist: Dispatch<SetStateAction<WatchedAddress[]>>
  setSnapshots: Dispatch<SetStateAction<AddressSnapshot[]>>
  setCacheSavedAt: Dispatch<SetStateAction<string | null>>
  setUpdateReason: Dispatch<SetStateAction<string | null>>
  go: (view: View) => void
  loadAll: (entries: WatchedAddress[]) => Promise<void>
}): Promise<void> {
  const {
    file,
    setFormError,
    setCostBasis,
    setAddrFilter,
    setAskUpdate,
    setWatchlist,
    setSnapshots,
    setCacheSavedAt,
    setUpdateReason,
    go,
    loadAll,
  } = args

  setFormError(null)
  try {
    const text = await file.text()
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      throw new Error('Could not read that JSON file.')
    }
    const backup = parseLocalBackup(raw)
    const hasWatch = backup.watchlist.length > 0
    const hasCost = Object.keys(backup.costBasis).length > 0
    if (!hasWatch && !hasCost) {
      throw new Error('Backup is empty.')
    }
    const ok = window.confirm(
      hasWatch
        ? `Replace local watchlist (${backup.watchlist.length} address${
            backup.watchlist.length === 1 ? '' : 'es'
          }) and cost basis?`
        : 'Replace local cost basis from this file?',
    )
    if (!ok) return

    if (hasWatch) {
      const need = persistWatchlist(
        backup.watchlist,
        setWatchlist,
        setSnapshots,
        setCacheSavedAt,
        setAskUpdate,
        setUpdateReason,
      )
      setCostBasis(replaceCostBasis(backup.costBasis))
      setAddrFilter('all')
      go('overview')
      if (need === 'index') await loadAll(backup.watchlist)
      else setAskUpdate(true)
    } else {
      setCostBasis(replaceCostBasis(backup.costBasis))
    }
  } catch (error) {
    setFormError(error instanceof Error ? error.message : 'Import failed.')
  }
}
