import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  loadCostBasis,
  replaceCostBasis,
  setCostBasisEntry,
  type CostBasisMap,
} from './costBasis'
import {
  buildAddressOptions,
  buildFlatStakes,
  buildHistoricalFlat,
  buildStats,
  computeLiveDay,
  filterAndSortStakes,
  scopeSnapshots,
} from './hexBoard'
import { buildLocalBackup, parseLocalBackup } from './backup'
import {
  BOTH_CHAINS,
  cacheIsStale,
  clearDemoWatchlist,
  installDemoWatchlist,
  loadSnapshot,
  missingWatchlistSnapshotsBoth,
  normalizeAddress,
  clearCachedSnapshots,
  mergeSnapshotsWithCache,
  pruneCachedSnapshotsBoth,
  saveCachedSnapshots,
  saveWatchlist,
  seedSampleWatchlist,
  watchlistHasDemos,
  type AddressSnapshot,
  type StakeRow,
  type WatchedAddress,
} from './data'
import { formatGasCompare, loadGasBoard, loadGasHistory, type GasBoard } from './gasBoard'
import { loadQuotesBoth } from './quotes'
import { CHAINS, type ChainKey } from './hex'
import { estimateHexDay, formatDayDate } from './hexMath'
import {
  DEFAULT_HEX_CHART_ID,
  chartsByFamily,
  hexChartById,
  type ChartFamily,
} from './pairTrades'
import {
  loadTshareBoth,
  type TshareSnap,
} from './tshare'
import {
  loadEndedHistoryForWatchlist,
  loadHistoryCache,
  type HistoryProgress,
} from './stakeHistory'
import { usePullToRefresh } from './usePullToRefresh'
import {
  shortSyncError,
  toMaturityStake,
} from './ui/format'
import { hashForView, viewFromHash, type SortKey, type View } from './ui/types'

export function useHexWatch() {
  const [view, setView] = useState<View>(() =>
    typeof window !== 'undefined' ? viewFromHash() : 'overview',
  )
  const [chain, setChain] = useState<ChainKey | 'all'>('all')
  const [watchlist, setWatchlist] = useState<WatchedAddress[]>(() => seedSampleWatchlist())
  const [addressInput, setAddressInput] = useState('')
  const [labelInput, setLabelInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [snapshots, setSnapshots] = useState<AddressSnapshot[]>(() => {
    const seeded = seedSampleWatchlist()
    return pruneCachedSnapshotsBoth(seeded).snapshots
  })
  const [cacheSavedAt, setCacheSavedAt] = useState<string | null>(() => {
    const seeded = seedSampleWatchlist()
    return pruneCachedSnapshotsBoth(seeded).savedAt
  })
  const [filter, setFilter] = useState<'all' | StakeRow['status']>('all')
  const [addrFilter, setAddrFilter] = useState<'all' | string>('all')
  const [monthFilter, setMonthFilter] = useState<string | null>(null)
  const [calExportOpen, setCalExportOpen] = useState(false)
  const [sortBy, setSortBy] = useState<SortKey>('soonest')
  const [hexDay, setHexDay] = useState(() => estimateHexDay())
  const [askUpdate, setAskUpdate] = useState(false)
  const [updateReason, setUpdateReason] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [chartTab, setChartTab] = useState(DEFAULT_HEX_CHART_ID)
  const [chartFamily, setChartFamily] = useState<ChartFamily>('hex')
  const syncingRef = useRef(false)
  const importFileRef = useRef<HTMLInputElement>(null)
  const [gasBoard, setGasBoard] = useState<GasBoard | null>(() => {
    const history = loadGasHistory()
    const last = history[history.length - 1]
    if (!last) return null
    return {
      ethGwei: last.ethGwei,
      plsGwei: last.plsGwei,
      ethUsd: last.ethUsd,
      plsUsd: last.plsUsd,
      premium: last.premium,
      premiumLabel: formatGasCompare({
        ethGwei: last.ethGwei,
        plsGwei: last.plsGwei,
        ethUsd: last.ethUsd,
        plsUsd: last.plsUsd,
        premium: last.premium,
        premiumLabel: '',
        history,
        sampledAt: last.at,
      }).premiumLabel,
      history,
      sampledAt: last.at,
    }
  })
  const [tshareBoard, setTshareBoard] = useState<Record<ChainKey, TshareSnap> | null>(null)
  const [costBasis, setCostBasis] = useState<CostBasisMap>(() => loadCostBasis())
  const [historyByKey, setHistoryByKey] = useState<Record<string, StakeRow[]>>({})
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyProgress, setHistoryProgress] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyReady, setHistoryReady] = useState(false)
  const historyLoadingRef = useRef(false)

  const chainMeta =
    chain === 'all'
      ? { key: 'all' as const, label: 'ETH + Pulse' }
      : CHAINS[chain]
  const gasCompare = useMemo(() => formatGasCompare(gasBoard), [gasBoard])
  const activeChart = useMemo(() => hexChartById(chartTab), [chartTab])
  const familyPairTabs = useMemo(() => chartsByFamily(chartFamily), [chartFamily])

  function selectChartFamily(family: ChartFamily) {
    setChartFamily(family)
    const tabs = chartsByFamily(family)
    if (!tabs.some((c) => c.id === chartTab)) {
      setChartTab(tabs[0]?.id ?? DEFAULT_HEX_CHART_ID)
    }
  }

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
  }, [drawerOpen])

  // Calendar HEX day — no RPC. Tick every minute so day rolls over locally.
  useEffect(() => {
    function tick() {
      setHexDay(estimateHexDay())
    }
    tick()
    const id = window.setInterval(tick, 60_000)
    return () => window.clearInterval(id)
  }, [])

  function evaluateUpdateNeed(
    nextWatch: WatchedAddress[],
    nextSnaps: AddressSnapshot[],
    savedAt: string | null,
  ) {
    if (nextWatch.length === 0) {
      setAskUpdate(false)
      setUpdateReason(null)
      return 'idle' as const
    }
    const missing = missingWatchlistSnapshotsBoth(nextWatch, nextSnaps)
    if (missing.length > 0) {
      setAskUpdate(false)
      setUpdateReason(null)
      return 'index' as const
    }
    if (cacheIsStale(savedAt)) {
      setAskUpdate(true)
      setUpdateReason(
        savedAt
          ? `Local data from ${new Date(savedAt).toLocaleString()}. Update from chain?`
          : 'Local cache is stale. Update from chain?',
      )
      return 'stale' as const
    }
    setAskUpdate(false)
    setUpdateReason(null)
    return 'fresh' as const
  }

  // Restore local cache once. Auto-index only when nothing is cached yet.
  useEffect(() => {
    let cancelled = false
    const { snapshots: cached, savedAt } = pruneCachedSnapshotsBoth(watchlist)
    setSnapshots(cached)
    setCacheSavedAt(savedAt)
    const need = evaluateUpdateNeed(watchlist, cached, savedAt)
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

  // T-share board can refresh without a full stake reindex.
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
  }, [])

  // Prefill ended-history from local cache (no RPC).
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
  }, [watchlist])

  // Lazy-load ended history when the Ended tab is opened.
  useEffect(() => {
    if (filter !== 'ended' || watchlist.length === 0) return
    if (historyReady || historyLoadingRef.current) return
    void loadStakeHistory(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, watchlist, chain])

  const scopedSnapshots = useMemo(
    () => scopeSnapshots(snapshots, chain),
    [snapshots, chain],
  )

  const liveDay = useMemo(
    () => computeLiveDay(hexDay, scopedSnapshots),
    [hexDay, scopedSnapshots],
  )

  const flatStakes = useMemo(
    () => buildFlatStakes(scopedSnapshots, watchlist, hexDay),
    [scopedSnapshots, watchlist, hexDay],
  )

  const historicalFlat = useMemo(
    () => buildHistoricalFlat(historyByKey, chain, watchlist, liveDay),
    [historyByKey, chain, watchlist, liveDay],
  )

  const addressOptions = useMemo(
    () => buildAddressOptions(flatStakes, watchlist),
    [flatStakes, watchlist],
  )

  const filteredStakes = useMemo(
    () =>
      filterAndSortStakes({
        flatStakes,
        historicalFlat,
        filter,
        addrFilter,
        monthFilter,
        sortBy,
      }),
    [flatStakes, historicalFlat, filter, addrFilter, monthFilter, sortBy],
  )

  const stats = useMemo(
    () =>
      buildStats({
        scopedSnapshots,
        flatStakes,
        liveDay,
        cacheSavedAt,
        chain,
        costBasis,
        tshareBoard,
      }),
    [scopedSnapshots, flatStakes, liveDay, cacheSavedAt, chain, costBasis, tshareBoard],
  )
  function persist(next: WatchedAddress[]) {
    setWatchlist(next)
    saveWatchlist(next)
    const pruned = pruneCachedSnapshotsBoth(next)
    setSnapshots(pruned.snapshots)
    setCacheSavedAt(pruned.savedAt)
    return evaluateUpdateNeed(next, pruned.snapshots, pruned.savedAt)
  }

  function setStakeCost(chainKey: ChainKey, stakeId: number, usd: number | null) {
    setCostBasis((prev) => setCostBasisEntry(prev, chainKey, stakeId, usd))
  }

  async function loadStakeHistory(force = false) {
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
      const chains: ChainKey[] =
        chain === 'all' ? [...BOTH_CHAINS] : [chain]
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
        // Drop keys for chains/addresses no longer in scope when force-refreshing scoped chain
        if (force && chain !== 'all') {
          for (const k of Object.keys(next)) {
            if (!k.startsWith(`${chain}:`)) continue
            if (!result.byKey[k]) delete next[k]
          }
        }
        return next
      })
      if (result.errors.length) {
        setHistoryError(
          `Partial history · ${result.errors.slice(0, 2).join(' · ')}`,
        )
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

  function openMaturityMonth(key: string) {
    setMonthFilter(key)
    setFilter('all')
    setSortBy('end')
    go('stakes')
  }

  function exportLocalBackup() {
    const payload = buildLocalBackup(watchlist, costBasis)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hex-watch-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importLocalBackup(file: File) {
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
        const need = persist(backup.watchlist)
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

  async function loadAll(entries: WatchedAddress[]) {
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
      for (const key of BOTH_CHAINS) {
        for (const entry of entries) {
          try {
            freshByChain[key].push(
              await loadSnapshot(key, entry.address, board, quotesByChain[key]),
            )
          } catch (error) {
            errors.push(
              `${CHAINS[key].label} ${entry.address.slice(0, 6)}…: ${shortSyncError(error)}`,
            )
          }
        }
      }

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
        setLoadError(`Partial sync · ${errors.slice(0, 2).join(' · ')}`)
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Refresh failed.')
      evaluateUpdateNeed(entries, snapshots, cacheSavedAt)
    } finally {
      syncingRef.current = false
      setLoading(false)
    }
  }

  async function addAddress(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    try {
      const address = normalizeAddress(addressInput)
      if (watchlist.some((entry) => entry.address.toLowerCase() === address.toLowerCase())) {
        throw new Error('That address is already on your list.')
      }
      const entry: WatchedAddress = {
        id: crypto.randomUUID(),
        address,
        label: labelInput.trim() || `${address.slice(0, 6)}…${address.slice(-4)}`,
        createdAt: new Date().toISOString(),
      }
      const next = [entry, ...watchlist]
      const need = persist(next)
      setAddressInput('')
      setLabelInput('')
      go('overview')
      if (need === 'index') await loadAll(next)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not add address.')
    }
  }

  function removeAddress(id: string) {
    const doomed = watchlist.find((entry) => entry.id === id)
    const next = watchlist.filter((entry) => entry.id !== id)
    persist(next)
    if (doomed && addrFilter === doomed.address.toLowerCase()) setAddrFilter('all')
  }

  function loadDemos() {
    const next = installDemoWatchlist(watchlist)
    const need = persist(next)
    if (need === 'index') void loadAll(next)
    else setAskUpdate(true)
  }

  function clearDemos() {
    const next = clearDemoWatchlist(watchlist)
    persist(next)
    if (addrFilter !== 'all' && next.every((e) => e.address.toLowerCase() !== addrFilter)) {
      setAddrFilter('all')
    }
  }

  async function refresh() {
    if (watchlist.length === 0) {
      setSnapshots([])
      setLoadError('Add at least one public address first.')
      go('addresses')
      return
    }
    await loadAll(watchlist)
    setDrawerOpen(false)
  }

  async function pullRefresh() {
    if (watchlist.length === 0) return
    await loadAll(watchlist)
  }

  const ptr = usePullToRefresh(pullRefresh, drawerOpen || loading)

  function go(next: View) {
    setView(next)
    if (next !== 'stakes') {
      setChain('all')
      setMonthFilter(null)
    }
    setDrawerOpen(false)
    const nextHash = hashForView(next)
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash)
    }
  }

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
  }, [])

  function dismissUpdate() {
    setAskUpdate(false)
  }

  return {
    view,
    setView,
    chain,
    setChain,
    watchlist,
    addressInput,
    setAddressInput,
    labelInput,
    setLabelInput,
    formError,
    loading,
    loadError,
    snapshots,
    cacheSavedAt,
    filter,
    setFilter,
    addrFilter,
    setAddrFilter,
    monthFilter,
    setMonthFilter,
    calExportOpen,
    setCalExportOpen,
    sortBy,
    setSortBy,
    hexDay,
    askUpdate,
    updateReason,
    drawerOpen,
    setDrawerOpen,
    chartTab,
    setChartTab,
    chartFamily,
    importFileRef,
    gasBoard,
    tshareBoard,
    costBasis,
    historyByKey,
    historyLoading,
    historyProgress,
    historyError,
    historyReady,
    chainMeta,
    gasCompare,
    activeChart,
    familyPairTabs,
    selectChartFamily,
    scopedSnapshots,
    liveDay,
    flatStakes,
    historicalFlat,
    addressOptions,
    filteredStakes,
    stats,
    persist,
    setStakeCost,
    loadStakeHistory,
    openMaturityMonth,
    exportLocalBackup,
    importLocalBackup,
    loadAll,
    addAddress,
    removeAddress,
    loadDemos,
    clearDemos,
    refresh,
    ptr,
    go,
    dismissUpdate,
    watchlistHasDemos,
    formatDayDate,
    toMaturityStake,
  }
}
