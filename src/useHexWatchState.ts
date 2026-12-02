import { useRef, useState } from 'react'
import { loadCostBasis, type CostBasisMap } from './costBasis'
import {
  pruneCachedSnapshotsBoth,
  seedSampleWatchlist,
  type AddressSnapshot,
  type StakeRow,
  type WatchedAddress,
} from './data'
import { formatGasCompare, loadGasHistory, type GasBoard } from './gasBoard'
import { type ChainKey } from './hex'
import { estimateHexDay } from './hexMath'
import { DEFAULT_HEX_CHART_ID, type ChartFamily } from './pairTrades'
import { type TshareSnap } from './tshare'
import { type SortKey, type View, viewFromHash } from './ui/types'

export function useHexWatchState() {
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

  return {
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
  }
}
