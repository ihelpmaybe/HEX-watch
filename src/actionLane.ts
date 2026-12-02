import type { FlatStake } from './ui/types'

/** Days-to-end (active) under this counts as “soon” on the clock. */
export const SOON_DAYS = 30

/** Mintable HDRN above this (token units) → nudge HSI Watch. */
export const HDRN_NUDGE = 1_000

export type ActionTone = 'go' | 'wait' | 'hold'

export function isActionStake(row: FlatStake): boolean {
  const s = row.stake.status
  return s === 'late' || s === 'mature'
}

export function isQuietStake(row: FlatStake): boolean {
  const s = row.stake.status
  return s === 'active' || s === 'scheduled'
}

export function actionStakes(rows: FlatStake[]): FlatStake[] {
  return rows.filter(isActionStake)
}

export function soonestOpen(rows: FlatStake[], limit = 5): FlatStake[] {
  return rows
    .filter((r) => r.stake.status === 'active' || r.stake.status === 'scheduled')
    .slice()
    .sort((a, b) => (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999) || a.endDay - b.endDay)
    .slice(0, limit)
}

export function actionTone(stats: {
  late: number
  mature: number
  nearest?: FlatStake
}): { tone: ActionTone; title: string; reason: string } {
  if (stats.late > 0) {
    const n = stats.nearest
    const detail =
      n && n.stake.status === 'late'
        ? `Worst late stake is ${n.daysLeft ?? '?'}d past grace.`
        : `${stats.late} stake${stats.late === 1 ? '' : 's'} past grace.`
    return {
      tone: 'go',
      title: `End ${stats.late} late stake${stats.late === 1 ? '' : 's'}`,
      reason: `${detail} Late penalty is bleeding — unstake on the cheaper chain when gas allows.`,
    }
  }
  if (stats.mature > 0) {
    const n = stats.nearest
    const detail =
      n && n.stake.status === 'mature'
        ? `Soonest grace ends in ${n.daysLeft ?? '?'}d.`
        : `${stats.mature} in the 14d grace window.`
    return {
      tone: 'go',
      title: `Claim ${stats.mature} mature stake${stats.mature === 1 ? '' : 's'}`,
      reason: `${detail} End day hit — finish before late penalty.`,
    }
  }
  const soon = stats.nearest
  if (soon && (soon.stake.status === 'active' || soon.stake.status === 'scheduled')) {
    const d = soon.daysLeft ?? 0
    if (d <= SOON_DAYS) {
      return {
        tone: 'wait',
        title: `Next end in ${d}d`,
        reason: 'Nothing in grace/late. Watch the clock and compare unstake gas ETH vs PLS.',
      }
    }
  }
  return {
    tone: 'hold',
    title: 'Nothing urgent',
    reason: 'No late or grace stakes. Bag is quiet — check Mining when you want the full ledger.',
  }
}

export function hdrnWorthNudge(hdrnTotal: number): boolean {
  return Number.isFinite(hdrnTotal) && hdrnTotal >= HDRN_NUDGE
}
