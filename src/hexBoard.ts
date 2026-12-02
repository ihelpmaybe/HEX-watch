import { getCostBasis, type CostBasisMap } from './costBasis'
import type { AddressSnapshot, StakeRow, WatchedAddress } from './data'
import type { ChainKey } from './hex'
import { deriveStatus, servedDays } from './hexMath'
import { buildMaturityCalendar, maturityMonthKey } from './maturityCalendar'
import { sharesToTshares, type TshareSnap } from './tshare'
import { hdrnWorthMinting, parseMoney, toMaturityStake } from './ui/format'
import { addressColor, hasCustomLabel, walletDisplayName } from './ui/labels'
import type { FlatStake, SortKey } from './ui/types'

export function scopeSnapshots(
  snapshots: AddressSnapshot[],
  chain: ChainKey | 'all',
): AddressSnapshot[] {
  return chain === 'all' ? snapshots : snapshots.filter((s) => s.chain === chain)
}

export function computeLiveDay(hexDay: number, scopedSnapshots: AddressSnapshot[]): number {
  const cached = scopedSnapshots.reduce((max, s) => Math.max(max, s.currentDay || 0), 0)
  return Math.max(hexDay, cached)
}

export function buildFlatStakes(
  scopedSnapshots: AddressSnapshot[],
  watchlist: WatchedAddress[],
  hexDay: number,
): FlatStake[] {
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
    if (a.stake.status === 'late') {
      return (b.daysLeft ?? 0) - (a.daysLeft ?? 0)
    }
    return (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999)
  })
}

export function buildHistoricalFlat(
  historyByKey: Record<string, StakeRow[]>,
  chain: ChainKey | 'all',
  watchlist: WatchedAddress[],
  liveDay: number,
): FlatStake[] {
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
}

export function buildAddressOptions(
  flatStakes: FlatStake[],
  watchlist: WatchedAddress[],
): { address: string; label: string; named: boolean; color: string }[] {
  const seen = new Map<string, { address: string; label: string; named: boolean; color: string }>()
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
}

export function filterAndSortStakes(args: {
  flatStakes: FlatStake[]
  historicalFlat: FlatStake[]
  filter: 'all' | StakeRow['status']
  addrFilter: 'all' | string
  monthFilter: string | null
  sortBy: SortKey
}): FlatStake[] {
  const { flatStakes, historicalFlat, filter, addrFilter, monthFilter, sortBy } = args
  let rows: FlatStake[]
  if (filter === 'ended') {
    const liveEnded = flatStakes.filter((r) => r.stake.status === 'ended' && !r.stake.historical)
    const histIds = new Set(historicalFlat.map((r) => `${r.chain}:${r.stake.stakeId}`))
    const liveOnly = liveEnded.filter((r) => !histIds.has(`${r.chain}:${r.stake.stakeId}`))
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
}

export function buildStats(args: {
  scopedSnapshots: AddressSnapshot[]
  flatStakes: FlatStake[]
  liveDay: number
  cacheSavedAt: string | null
  chain: ChainKey | 'all'
  costBasis: CostBasisMap
  tshareBoard: Record<ChainKey, TshareSnap> | null
}) {
  const { scopedSnapshots, flatStakes, liveDay, cacheSavedAt, chain, costBasis, tshareBoard } = args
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
}
