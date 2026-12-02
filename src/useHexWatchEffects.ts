import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react'
import {
  BOTH_CHAINS,
  pruneCachedSnapshotsBoth,
  type AddressSnapshot,
  type StakeRow,
  type WatchedAddress,
} from './data'
import { loadQuotesBoth } from './quotes'
import { estimateHexDay } from './hexMath'
import { evaluateUpdateNeed } from './hexWatchSync'
import { type ChainKey } from './hex'
import { loadHistoryCache } from './stakeHistory'
import { loadTshareBoth, type TshareSnap } from './tshare'
import { hashForView, viewFromHash, type View } from './ui/types'

export function useHexWatchEffects(args: {
  drawerOpen: boolean
  setDrawerOpen: Dispatch<SetStateAction<boolean>>
  setHexDay: Dispatch<SetStateAction<number>>
  watchlist: WatchedAddress[]
  setSnapshots: Dispatch<SetStateAction<AddressSnapshot[]>>
  setCacheSavedAt: Dispatch<SetStateAction<string | null>>
  setAskUpdate: Dispatch<SetStateAction<boolean>>
  setUpdateReason: Dispatch<SetStateAction<string | null>>
  setTshareBoard: Dispatch<SetStateAction<Record<ChainKey, TshareSnap> | null>>
  setHistoryByKey: Dispatch<SetStateAction<Record<string, StakeRow[]>>>
  setHistoryReady: Dispatch<SetStateAction<boolean>>
  filter: 'all' | StakeRow['status']
  chain: ChainKey | 'all'
  historyReady: boolean
  historyLoadingRef: MutableRefObject<boolean>
  loadAll: (entries: WatchedAddress[]) => Promise<void>
  loadStakeHistory: (force?: boolean) => Promise<void>
  view: View
  setView: Dispatch<SetStateAction<View>>
}): void {
  const {
    drawerOpen,
    setDrawerOpen,
    setHexDay,
    watchlist,
    setSnapshots,
    setCacheSavedAt,
    setAskUpdate,
    setUpdateReason,
    setTshareBoard,
    setHistoryByKey,
    setHistoryReady,
    filter,
    chain,
    historyReady,
    historyLoadingRef,
    loadAll,
    loadStakeHistory,
    view,
    setView,
  } = args

  useEffect(() => {
    if (!drawerOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [drawerOpen, setDrawerOpen])

  useEffect(() => {
    function tick() {
      setHexDay(estimateHexDay())
    }
    tick()
    const id = window.setInterval(tick, 60_000)
    return () => window.clearInterval(id)
  }, [setHexDay])

  useEffect(() => {
    let cancelled = false
    const { snapshots: cached, savedAt } = pruneCachedSnapshotsBoth(watchlist)
    setSnapshots(cached)
    setCacheSavedAt(savedAt)
    const need = evaluateUpdateNeed(
      watchlist,
      cached,
      savedAt,
      setAskUpdate,
      setUpdateReason,
    )
    if (need === 'index' && watchlist.length > 0) {
      void (async () => {
        if (cancelled) return
        await loadAll(watchlist)
      })()
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const quotes = await loadQuotesBoth()
        if (cancelled) return
        const board = await loadTshareBoth({
          ethereum: quotes.ethereum.hexUsd,
          pulsechain: quotes.pulsechain.hexUsd,
        })
        if (!cancelled) setTshareBoard(board)
      } catch {
        /* keep prior board */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [setTshareBoard])

  useEffect(() => {
    const next: Record<string, StakeRow[]> = {}
    let any = false
    for (const entry of watchlist) {
      for (const key of BOTH_CHAINS) {
        const cached = loadHistoryCache(key, entry.address)
        if (cached) {
          next[`${key}:${entry.address.toLowerCase()}`] = cached.stakes
          any = true
        }
      }
    }
    if (any) {
      setHistoryByKey(next)
      setHistoryReady(true)
    }
  }, [watchlist, setHistoryByKey, setHistoryReady])

  useEffect(() => {
    if (filter !== 'ended' || watchlist.length === 0) return
    if (historyReady || historyLoadingRef.current) return
    void loadStakeHistory(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, watchlist, chain])

  useEffect(() => {
    function onHash() {
      setView(viewFromHash())
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onHash)
    if (!window.location.hash) {
      window.history.replaceState(null, '', hashForView(view))
    }
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onHash)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
