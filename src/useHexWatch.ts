import { useCallback, useMemo, useRef, type FormEvent } from 'react'
import { setCostBasisEntry } from './costBasis'
import {
  buildAddressOptions,
  buildFlatStakes,
  buildHistoricalFlat,
  buildStats,
  computeLiveDay,
  filterAndSortStakes,
  scopeSnapshots,
} from './hexBoard'
import {
  clearDemoWatchlist,
  installDemoWatchlist,
  normalizeAddress,
  watchlistHasDemos,
  type WatchedAddress,
} from './data'
import { formatGasCompare } from './gasBoard'
import { CHAINS, type ChainKey } from './hex'
import { formatDayDate } from './hexMath'
import {
  exportLocalBackupFile,
  importLocalBackupFile,
  loadAllSnapshots,
  loadStakeHistoryScan,
  persistWatchlist,
} from './hexWatchSync'
import {
  DEFAULT_HEX_CHART_ID,
  chartsByFamily,
  hexChartById,
  type ChartFamily,
} from './pairTrades'
import { usePullToRefresh } from './usePullToRefresh'
import { toMaturityStake } from './ui/format'
import { hashForView, type View } from './ui/types'
import { useHexWatchEffects } from './useHexWatchEffects'
import { useHexWatchState } from './useHexWatchState'

export function useHexWatch() {
  const s = useHexWatchState()
  const {
    view,
    setView,
    chain,
    setChain,
    watchlist,
    setWatchlist,
    addressInput,
    setAddressInput,
    labelInput,
    setLabelInput,
    formError,
    setFormError,
    loading,
    setLoading,
    loadError,
    setLoadError,
    snapshots,
    setSnapshots,
    cacheSavedAt,
    setCacheSavedAt,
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
    setHexDay,
    askUpdate,
    setAskUpdate,
    updateReason,
    setUpdateReason,
    drawerOpen,
    setDrawerOpen,
    chartTab,
    setChartTab,
    chartFamily,
    setChartFamily,
    syncingRef,
    importFileRef,
    gasBoard,
    setGasBoard,
    tshareBoard,
    setTshareBoard,
    costBasis,
    setCostBasis,
    historyByKey,
    setHistoryByKey,
    historyLoading,
    setHistoryLoading,
    historyProgress,
    setHistoryProgress,
    historyError,
    setHistoryError,
    historyReady,
    setHistoryReady,
    historyLoadingRef,
  } = s

  const snapshotsRef = useRef(snapshots)
  snapshotsRef.current = snapshots
  const cacheSavedAtRef = useRef(cacheSavedAt)
  cacheSavedAtRef.current = cacheSavedAt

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

  const go = useCallback((next: View) => {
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
  }, [setView, setChain, setMonthFilter, setDrawerOpen])

  const loadAll = useCallback(async (entries: WatchedAddress[]) => {
    await loadAllSnapshots({
      entries,
      syncingRef,
      snapshots: snapshotsRef.current,
      cacheSavedAt: cacheSavedAtRef.current,
      setSnapshots,
      setCacheSavedAt,
      setAskUpdate,
      setUpdateReason,
      setLoading,
      setLoadError,
      setGasBoard,
      setTshareBoard,
    })
  }, [
    syncingRef,
    setSnapshots,
    setCacheSavedAt,
    setAskUpdate,
    setUpdateReason,
    setLoading,
    setLoadError,
    setGasBoard,
    setTshareBoard,
  ])

  const loadStakeHistory = useCallback(
    async (force = false) => {
      await loadStakeHistoryScan({
        force,
        watchlist,
        chain,
        historyLoadingRef,
        setHistoryByKey,
        setHistoryReady,
        setHistoryLoading,
        setHistoryError,
        setHistoryProgress,
      })
    },
    [
      watchlist,
      chain,
      historyLoadingRef,
      setHistoryByKey,
      setHistoryReady,
      setHistoryLoading,
      setHistoryError,
      setHistoryProgress,
    ],
  )

  useHexWatchEffects({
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
  })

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
    return persistWatchlist(
      next,
      setWatchlist,
      setSnapshots,
      setCacheSavedAt,
      setAskUpdate,
      setUpdateReason,
    )
  }

  function setStakeCost(chainKey: ChainKey, stakeId: number, usd: number | null) {
    setCostBasis((prev) => setCostBasisEntry(prev, chainKey, stakeId, usd))
  }

  function openMaturityMonth(key: string) {
    setMonthFilter(key)
    setFilter('all')
    setSortBy('end')
    go('stakes')
  }

  function exportLocalBackup() {
    exportLocalBackupFile(watchlist, costBasis)
  }

  async function importLocalBackup(file: File) {
    await importLocalBackupFile({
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
    })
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
