import type { ChainKey } from '../hex'
import type { StakeRow } from '../data'

export type View = 'overview' | 'stakes' | 'addresses' | 'chart' | 'help'

export const VIEWS: View[] = ['overview', 'stakes', 'addresses', 'chart', 'help']

export type SortKey = 'soonest' | 'size' | 'start' | 'end'

export interface FlatStake {
  key: string
  label: string
  address: string
  chain: ChainKey
  currentDay: number
  stake: StakeRow
  endDay: number
  daysLeft: number | null
}

export function viewFromHash(): View {
  const raw = window.location.hash.replace(/^#\/?/, '').split('/')[0]
  return VIEWS.includes(raw as View) ? (raw as View) : 'overview'
}

export function hashForView(view: View): string {
  return view === 'overview' ? '#/' : `#/${view}`
}
