import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  getCostBasis,
  loadCostBasis,
  replaceCostBasis,
  setCostBasisEntry,
  type CostBasisMap,
} from './costBasis'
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
import { deriveStatus, estimateHexDay, formatDayDate, servedDays } from './hexMath'
import {
  DEFAULT_HEX_CHART_ID,
  chartsByFamily,
  hexChartById,
  type ChartFamily,
} from './pairTrades'
import { DonateFoot } from './DonateFoot'
import {
  loadTshareBoth,
  sharesToTshares,
  type TshareSnap,
} from './tshare'
import { BrandLogo } from './BrandLogo'
import {
  loadEndedHistoryForWatchlist,
  loadHistoryCache,
  type HistoryProgress,
} from './stakeHistory'
import { usePullToRefresh } from './usePullToRefresh'
import {
  buildMaturityCalendar,
  maturityMonthKey,
} from './maturityCalendar'
import { MaturityExportPanel } from './MaturityExportPanel'
import { AddressesView } from './ui/AddressesView'
import { HexBackdrop, ThinkingEyebrow } from './ui/HexChrome'
import { MiningView } from './ui/MiningView'
import { OverviewView } from './ui/OverviewView'

const ChartView = lazy(async () => {
  const mod = await import('./ui/ChartView')
  return { default: mod.ChartView }
})
import {
  hdrnWorthMinting,
  parseMoney,
  shortSyncError,
  toMaturityStake,
} from './ui/format'
import { addressColor, hasCustomLabel, walletDisplayName } from './ui/labels'
import { HelpView } from './ui/HelpView'
import { hashForView, viewFromHash, type FlatStake, type SortKey, type View } from './ui/types'
import './styles.css'

export function App() {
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
    () => (chain === 'all' ? snapshots : snapshots.filter((s) => s.chain === chain)),
    [snapshots, chain],
  )

  const liveDay = useMemo(() => {
    const cached = scopedSnapshots.reduce((max, s) => Math.max(max, s.currentDay || 0), 0)
    return Math.max(hexDay, cached)
  }, [hexDay, scopedSnapshots])

  const flatStakes = useMemo(() => {
    const rows: FlatStake[] = []
    for (const snap of scopedSnapshots) {
      const day = Math.max(hexDay, snap.currentDay || 0)
      const label =
        watchlist.find((w) => w.address.toLowerCase() === snap.address.toLowerCase())?.label ??
        snap.address
      for (const stake of snap.stakes) {
        const locked = BigInt(stake.lockedDay)
        const days = BigInt(stake.stakedDays)
        const unlocked = BigInt(stake.unlockedDay)
        const status = deriveStatus(BigInt(day), locked, days, unlocked)
        const endDay = stake.lockedDay + stake.stakedDays
        const graceEnd = endDay + 14
        const served = servedDays(BigInt(day), locked, days)
        const progressPct =
          days === 0n ? 0 : Math.min(100, Math.round((Number(served) / Number(days)) * 100))
        let daysLeft: number | null = null
        if (status === 'active' || status === 'scheduled') {
          daysLeft = Math.max(0, endDay - day)
        } else if (status === 'mature') {
          daysLeft = Math.max(0, graceEnd - day)
        } else if (status === 'late') {
          daysLeft = Math.max(0, day - graceEnd)
        }
        rows.push({
          key: `${snap.chain}-${snap.address}-${stake.stakeId}`,
          label,
          address: snap.address,
          chain: snap.chain,
          currentDay: day,
          stake: { ...stake, status, progressPct },
          endDay,
          daysLeft,
        })
      }
    }
    return rows.sort((a, b) => {
      if (a.stake.status !== b.stake.status) {
        const order: Record<StakeRow['status'], number> = {
          late: 0,
          mature: 1,
          active: 2,
          scheduled: 3,
          ended: 4,
        }
        return order[a.stake.status] - order[b.stake.status]
      }
      // Late: higher late-days first; others: soonest first.
      if (a.stake.status === 'late') {
        return (b.daysLeft ?? 0) - (a.daysLeft ?? 0)
      }
      return (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999)
    })
  }, [scopedSnapshots, watchlist, hexDay])

  const historicalFlat = useMemo(() => {
    const rows: FlatStake[] = []
    for (const [key, stakes] of Object.entries(historyByKey)) {
      const colon = key.indexOf(':')
      if (colon < 0) continue
      const chainKey = key.slice(0, colon) as ChainKey
      const address = key.slice(colon + 1)
      if (chain !== 'all' && chain !== chainKey) continue
      const label =
        watchlist.find((w) => w.address.toLowerCase() === address)?.label ?? address
      for (const stake of stakes) {
        const endDay = stake.lockedDay + stake.stakedDays
        rows.push({
          key: `hist-${chainKey}-${address}-${stake.stakeId}`,
          label,
          address,
          chain: chainKey,
          currentDay: liveDay,
          stake: { ...stake, status: 'ended', progressPct: 100 },
          endDay,
          daysLeft: null,
        })
      }
    }
    return rows
  }, [historyByKey, chain, watchlist, liveDay])

  const addressOptions = useMemo(() => {
    const seen = new Map<
      string,
      { address: string; label: string; named: boolean; color: string }
    >()
    const push = (address: string, label: string) => {
      const key = address.toLowerCase()
      if (seen.has(key)) return
      seen.set(key, {
        address,
        label: walletDisplayName(label, address),
        named: hasCustomLabel(label, address),
        color: addressColor(address),
      })
    }
    for (const row of flatStakes) push(row.address, row.label)
    for (const entry of watchlist) push(entry.address, entry.label)
    return [...seen.values()]
  }, [flatStakes, watchlist])

  const filteredStakes = useMemo(() => {
    let rows: FlatStake[]
    if (filter === 'ended') {
      const liveEnded = flatStakes.filter((r) => r.stake.status === 'ended' && !r.stake.historical)
      const histIds = new Set(historicalFlat.map((r) => `${r.chain}:${r.stake.stakeId}`))
      const liveOnly = liveEnded.filter(
        (r) => !histIds.has(`${r.chain}:${r.stake.stakeId}`),
      )
      rows = [...historicalFlat, ...liveOnly]
    } else if (filter === 'all') {
      rows = [...flatStakes]
    } else {
      rows = flatStakes.filter((r) => r.stake.status === filter)
    }
    if (addrFilter !== 'all') {
      rows = rows.filter((r) => r.address.toLowerCase() === addrFilter)
    }
    if (monthFilter) {
      rows = rows.filter(
        (r) => r.stake.status !== 'ended' && maturityMonthKey(r.endDay) === monthFilter,
      )
    }
    rows.sort((a, b) => {
      if (sortBy === 'size') {
        return Number(b.stake.currentHex) - Number(a.stake.currentHex)
      }
      if (sortBy === 'start') {
        return a.stake.lockedDay - b.stake.lockedDay || a.endDay - b.endDay
      }
      if (sortBy === 'end') {
        return a.endDay - b.endDay || a.stake.lockedDay - b.stake.lockedDay
      }
      const order: Record<StakeRow['status'], number> = {
        late: 0,
        mature: 1,
        active: 2,
        scheduled: 3,
        ended: 4,
      }
      if (a.stake.status !== b.stake.status) {
        return order[a.stake.status] - order[b.stake.status]
      }
      if (a.stake.status === 'late') {
        return (b.daysLeft ?? 0) - (a.daysLeft ?? 0)
      }
      if (a.stake.status === 'ended') {
        return (b.stake.unlockedDay ?? 0) - (a.stake.unlockedDay ?? 0)
      }
      return (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999)
    })
    return rows
  }, [flatStakes, historicalFlat, filter, addrFilter, monthFilter, sortBy])

  const stats = useMemo(() => {
    const liquid = scopedSnapshots.reduce((sum, s) => sum + Number(s.liquidHex || 0), 0)
    const principal = flatStakes
      .filter((r) => r.stake.status !== 'ended')
      .reduce((sum, r) => sum + Number(r.stake.stakedHex || 0), 0)
    const hdrnSum = (chainKey: 'ethereum' | 'pulsechain') =>
      flatStakes
        .filter((r) => r.chain === chainKey && hdrnWorthMinting(r.stake, r.chain))
        .reduce((sum, r) => {
          if (r.stake.hdrnLoaned) return sum
          const n = Number(r.stake.hdrnClaimable)
          return sum + (Number.isFinite(n) ? n : 0)
        }, 0)
    const hdrnEth = hdrnSum('ethereum')
    const hdrnPls = hdrnSum('pulsechain')
    const hdrn = chain === 'ethereum' ? hdrnEth : chain === 'pulsechain' ? hdrnPls : hdrnEth + hdrnPls
    const active = flatStakes.filter((r) => r.stake.status === 'active').length
    const mature = flatStakes.filter((r) => r.stake.status === 'mature').length
    const late = flatStakes.filter((r) => r.stake.status === 'late').length
    // Prefer stakes that need action (late → mature). Active "Xd left" is not action.
    const nearest =
      flatStakes.find((r) => r.stake.status === 'late') ??
      flatStakes.find((r) => r.stake.status === 'mature')
    const observedAt = cacheSavedAt ?? scopedSnapshots[0]?.observedAt ?? null

    const open = flatStakes.filter((r) => r.stake.status !== 'ended')
    let tshares = 0
    let costTotal = 0
    let costCount = 0
    let markedTotal = 0
    let markedCount = 0
    let pnlTotal = 0
    let pnlCount = 0
    for (const r of open) {
      tshares += sharesToTshares(r.stake.shares)
      const now = parseMoney(r.stake.currentUsd)
      const start = parseMoney(r.stake.startUsd)
      if (now != null && start != null) {
        markedTotal += now - start
        markedCount += 1
      }
      const cost = getCostBasis(costBasis, r.chain, r.stake.stakeId)
      if (cost != null) {
        costTotal += cost
        costCount += 1
        if (now != null) {
          pnlTotal += now - cost
          pnlCount += 1
        }
      }
    }

    const tshareSnapFor = (key: ChainKey): TshareSnap | null => tshareBoard?.[key] ?? null
    const tshareEth = tshareSnapFor('ethereum')
    const tsharePls = tshareSnapFor('pulsechain')
    const tshareActive =
      chain === 'ethereum' ? tshareEth : chain === 'pulsechain' ? tsharePls : null
    const tshareOwnedUsd =
      chain === 'all'
        ? (() => {
            let sum = 0
            let any = false
            for (const r of open) {
              const snap = tshareSnapFor(r.chain)
              const ts = sharesToTshares(r.stake.shares)
              if (snap?.usdPerTshare != null && ts > 0) {
                sum += ts * snap.usdPerTshare
                any = true
              }
            }
            return any ? sum : null
          })()
        : tshareActive?.usdPerTshare != null
          ? tshares * tshareActive.usdPerTshare
          : null

    return {
      liquid,
      principal,
      hdrn,
      hdrnEth,
      hdrnPls,
      active,
      mature,
      late,
      nearest,
      day: liveDay,
      observedAt,
      tshares,
      tshareOwnedUsd,
      tshareEth,
      tsharePls,
      tshareActive,
      costTotal: costCount ? costTotal : null,
      costCount,
      markedYield: markedCount ? markedTotal : null,
      pnl: pnlCount ? pnlTotal : null,
      pnlCount,
      maturity: buildMaturityCalendar(flatStakes.map(toMaturityStake)),
    }
  }, [scopedSnapshots, flatStakes, liveDay, cacheSavedAt, chain, costBasis, tshareBoard])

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

  return (
    <div className="app">
      <HexBackdrop />

      <header className="topbar">
        <button
          type="button"
          className={`menu-btn${drawerOpen ? ' is-open' : ''}`}
          aria-label="Menu"
          aria-expanded={drawerOpen}
          aria-controls="app-drawer"
          onClick={() => setDrawerOpen(true)}
        >
          <svg className="menu-btn-hex" viewBox="0 0 44 38" aria-hidden="true">
            <defs>
              <linearGradient id="menu-hex-grad" x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#FE01FA" />
                <stop offset="32%" stopColor="#FF0F6F" />
                <stop offset="52%" stopColor="#FF3D3D" />
                <stop offset="71%" stopColor="#FF851F" />
                <stop offset="100%" stopColor="#FFDB01" />
              </linearGradient>
            </defs>
            {/* Regular flat-top hexagon */}
            <polygon
              className="menu-btn-face"
              points="13,3.5 31,3.5 40,19 31,34.5 13,34.5 4,19"
            />
            <g className="menu-btn-lines">
              <rect className="menu-btn-line top" x="15" y="13.5" width="14" height="2" rx="1" />
              <rect className="menu-btn-line mid" x="15" y="18" width="14" height="2" rx="1" />
              <rect className="menu-btn-line bot" x="15" y="22.5" width="14" height="2" rx="1" />
            </g>
          </svg>
        </button>

        <div className="brand-block">
          <button type="button" className="brand" onClick={() => go('overview')}>
            <BrandLogo className="brand-logo" />
            <span className="brand-title">HEX Watch</span>
          </button>
          <ThinkingEyebrow
            text={`${watchlistHasDemos(watchlist) ? 'Demo data · ' : ''}${chainMeta.label}${loading ? ' · reading…' : cacheSavedAt ? ' · local cache' : ''}`}
            thinking={loading}
          />
        </div>

        <p
          className="hex-day"
          title={
            stats.day === hexDay
              ? `Calendar HEX day ${hexDay} · ${formatDayDate(hexDay)} UTC (no RPC)`
              : `Showing chain day ${stats.day} · ${formatDayDate(stats.day)} UTC (last sync). Calendar day ${hexDay} · ${formatDayDate(hexDay)} UTC.`
          }
        >
          <span>Day</span>
          <strong>{stats.day}</strong>
        </p>
      </header>

      <div
        className={`ptr${ptr.refreshing || ptr.pull > 8 ? ' is-on' : ''}${ptr.armed ? ' is-armed' : ''}`}
        style={{ height: ptr.refreshing ? 44 : ptr.pull }}
        aria-hidden="true"
      >
        <span>{ptr.refreshing ? 'Syncing…' : ptr.armed ? 'Release to update' : 'Pull to update'}</span>
      </div>

      <div
        className={`drawer-root${drawerOpen ? ' is-open' : ''}`}
        aria-hidden={!drawerOpen}
      >
        <button
          type="button"
          className="drawer-scrim"
          tabIndex={drawerOpen ? 0 : -1}
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
        />
        <aside id="app-drawer" className="drawer" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="drawer-head">
            <p className="drawer-brand">
              <BrandLogo className="brand-logo" />
              <span className="brand-title">HEX Watch</span>
            </p>
            <button type="button" className="ghost drawer-close" onClick={() => setDrawerOpen(false)}>
              Close
            </button>
          </div>

          <nav className="drawer-nav" aria-label="Primary">
            {(
              [
                ['overview', 'Overview'],
                ['stakes', 'Mining'],
                ['chart', 'Chart'],
                ['addresses', 'Addresses'],
                ['help', 'Help'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={view === id ? 'active' : ''}
                onClick={() => go(id)}
              >
                {label}
              </button>
            ))}
          </nav>

          <nav className="drawer-links" aria-label="HEX, PulseX, and Richard Heart">
            <p className="eyebrow">Stake / swap</p>
            <a href="https://go.hex.com/" target="_blank" rel="noreferrer">
              go.HEX
            </a>
            <a href="https://hex.com/" target="_blank" rel="noreferrer">
              HEX.COM
            </a>
            <a href="https://pulsex.com/" target="_blank" rel="noreferrer">
              PulseX
            </a>
            <p className="eyebrow">Richard Heart</p>
            <a href="https://x.com/RichardHeartWin" target="_blank" rel="noreferrer">
              X · @RichardHeartWin
            </a>
            <a
              href="https://www.youtube.com/channel/UCta3TYFhzfpPvOtKBDifYJA/videos"
              target="_blank"
              rel="noreferrer"
            >
              YouTube · Videos
            </a>
            <a
              href="https://www.youtube.com/channel/UCta3TYFhzfpPvOtKBDifYJA/streams"
              target="_blank"
              rel="noreferrer"
            >
              YouTube · Live
            </a>
          </nav>
        </aside>
      </div>

      <main className="main">
        {loadError && (
          <p className="banner error" role="alert">
            {loadError}
          </p>
        )}

        {askUpdate && updateReason && !loading && (
          <div className="banner update-ask" role="status">
            <p>{updateReason}</p>
            <div className="empty-actions">
              <button className="cta" type="button" onClick={() => void refresh()} disabled={loading}>
                Update from chain
              </button>
              <button type="button" className="text-link" onClick={dismissUpdate}>
                Not now
              </button>
            </div>
          </div>
        )}

        {view === 'overview' && (
          <OverviewView
            watchlist={watchlist}
            scopedSnapshots={scopedSnapshots}
            flatStakes={flatStakes}
            chain={chain}
            chainLabel={chainMeta.label}
            loading={loading}
            stats={stats}
            gasCompare={gasCompare}
            costBasis={costBasis}
            onClearDemos={clearDemos}
            onLoadDemos={loadDemos}
            onGoAddresses={() => go('addresses')}
            onGoStakes={() => go('stakes')}
            onRefresh={() => void refresh()}
            onOpenCalendar={() => setCalExportOpen(true)}
            onOpenMaturityMonth={openMaturityMonth}
            onSetStakeCost={setStakeCost}
          />
        )}
        {view === 'stakes' && (
          <MiningView
            chain={chain}
            filter={filter}
            addrFilter={addrFilter}
            sortBy={sortBy}
            monthFilter={monthFilter}
            chainLabel={chainMeta.label}
            flatStakes={flatStakes}
            filteredStakes={filteredStakes}
            addressOptions={addressOptions}
            maturity={stats.maturity}
            costBasis={costBasis}
            historyLoading={historyLoading}
            historyReady={historyReady}
            historyProgress={historyProgress}
            historyError={historyError}
            watchlistEmpty={watchlist.length === 0}
            onSetChain={setChain}
            onSetFilter={setFilter}
            onSetAddrFilter={setAddrFilter}
            onSetSortBy={setSortBy}
            onClearMonthFilter={() => setMonthFilter(null)}
            onLoadHistory={(force) => void loadStakeHistory(force)}
            onSetStakeCost={setStakeCost}
          />
        )}
        {view === 'chart' && (
          <Suspense fallback={<p className="empty-inline">Loading chart…</p>}>
            <ChartView
              chartFamily={chartFamily}
              chartTab={chartTab}
              familyPairTabs={familyPairTabs}
              activeChart={activeChart}
              onSelectFamily={selectChartFamily}
              onSelectChart={setChartTab}
            />
          </Suspense>
        )}
        {view === 'addresses' && (
          <AddressesView
            watchlist={watchlist}
            costBasis={costBasis}
            addressInput={addressInput}
            labelInput={labelInput}
            formError={formError}
            importFileRef={importFileRef}
            onAddressInput={setAddressInput}
            onLabelInput={setLabelInput}
            onAddAddress={addAddress}
            onRemoveAddress={removeAddress}
            onLoadDemos={loadDemos}
            onClearDemos={clearDemos}
            onExport={exportLocalBackup}
            onImportFile={(file) => void importLocalBackup(file)}
          />
        )}
        {view === 'help' && <HelpView />}
      </main>
      <MaturityExportPanel
        open={calExportOpen}
        stakes={flatStakes.map(toMaturityStake)}
        onClose={() => setCalExportOpen(false)}
      />
      <DonateFoot />
    </div>
  )
}
