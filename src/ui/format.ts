import { money } from '../quotes'
import type { StakeRow } from '../data'
import type { ChainKey } from '../hex'
import type { MaturityStake } from '../maturityCalendar'
import type { FlatStake } from './types'

export function formatHex(value: string) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

/** Format HDRN without rounding a small nonzero balance to 0. */
export function formatHdrn(value: string) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  const digits = n >= 1 ? 2 : n >= 0.01 ? 4 : 6
  return n.toLocaleString(undefined, { maximumFractionDigits: digits })
}

export function formatCom(value: string) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  if (n >= 1e12) return `${(n / 1e12).toLocaleString(undefined, { maximumFractionDigits: 2 })}T`
  if (n >= 1e9) return `${(n / 1e9).toLocaleString(undefined, { maximumFractionDigits: 2 })}B`
  if (n >= 1e6) return `${(n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })}M`
  if (n >= 1e3) return `${(n / 1e3).toLocaleString(undefined, { maximumFractionDigits: 1 })}k`
  const digits = n >= 1 ? 2 : 4
  return n.toLocaleString(undefined, { maximumFractionDigits: digits })
}

export function parseMoney(value: string | undefined): number | null {
  if (!value || value === '—') return null
  const n = Number(value.replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : null
}

export function comWorthClaiming(s: StakeRow): boolean {
  const amount = Number(s.comClaimable)
  if (!Number.isFinite(amount) || amount <= 0) return false
  const value = parseMoney(s.comClaimableUsd)
  return value != null && value > 0
}

export function compactChainQuote(raw: string): string {
  const m = raw.trim().match(/^([\d,.]+)\s+(PLS|ETH)$/i)
  if (!m) return raw
  const n = Number(m[1].replace(/,/g, ''))
  if (!Number.isFinite(n)) return raw
  const unit = m[2].toUpperCase()
  if (unit === 'ETH') {
    return `${n.toLocaleString(undefined, { maximumFractionDigits: n >= 1 ? 3 : 4 })} ETH`
  }
  if (n >= 1e9) {
    return `${(n / 1e9).toLocaleString(undefined, { maximumFractionDigits: 2 })}B PLS`
  }
  if (n >= 1e6) {
    return `${(n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 1 })}M PLS`
  }
  if (n >= 1e4) {
    return `${(n / 1e3).toLocaleString(undefined, { maximumFractionDigits: 0 })}k PLS`
  }
  return `${n.toLocaleString(undefined, { maximumFractionDigits: 0 })} PLS`
}

export function shortSyncError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  if (/took too long|timeout|timed out/i.test(raw)) {
    return 'RPC timed out (will retry other endpoints next sync)'
  }
  if (/failed to fetch|http request failed|network|unreachable/i.test(raw)) {
    return 'RPC unreachable'
  }
  const first = raw.split(/[\n.]/)[0]?.trim() || 'sync failed'
  return first.length > 72 ? `${first.slice(0, 69)}…` : first
}

export function formatSignedUsd(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const abs = money(Math.abs(n))
  if (n > 0) return `+${abs}`
  if (n < 0) return `−${abs}`
  return abs
}

export function formatTshareCount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 1 })
  if (n >= 1) return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  return n.toLocaleString(undefined, { maximumFractionDigits: 4 })
}

export function toMaturityStake(row: FlatStake): MaturityStake {
  return {
    stakeId: row.stake.stakeId,
    chain: row.chain,
    label: row.label,
    address: row.address,
    endDay: row.endDay,
    status: row.stake.status,
    currentHex: row.stake.currentHex,
  }
}

/** Hedron mintNative is a bit lighter than HEX stakeEnd (~140k). */
const MINT_GAS_VS_END = 110 / 140

export function hdrnWorthMinting(s: StakeRow, chain: ChainKey): boolean {
  if (s.hdrnLoaned) return true
  const amount = Number(s.hdrnClaimable)
  if (!Number.isFinite(amount) || amount <= 0) return false
  const value = parseMoney(s.hdrnClaimableUsd)
  if (value == null) return true
  if (value <= 0) return false
  const endGasUsd =
    parseMoney(s.gasUsd) ?? parseMoney(chain === 'ethereum' ? s.gasEthUsd : s.gasPlsUsd)
  if (endGasUsd == null || endGasUsd <= 0) return true
  return value > endGasUsd * MINT_GAS_VS_END
}
