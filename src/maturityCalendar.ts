import {
  LATE_PENALTY_GRACE_DAYS,
  formatDayDate,
  hexDayToDate,
  type StakeStatus,
} from './hexMath'
import type { ChainKey } from './hex'

/** Open stake slice needed for maturity buckets + .ics. */
export type MaturityStake = {
  stakeId: number
  chain: ChainKey
  label: string
  address: string
  endDay: number
  status: StakeStatus
  currentHex: string
}

export type MaturityBucket = {
  key: string
  label: string
  count: number
  hex: number
  sort: number
}

export function maturityMonthKey(endDay: number): string {
  const d = hexDayToDate(endDay)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  return `${y}-${String(m + 1).padStart(2, '0')}`
}

export function maturityMonthLabel(endDay: number): string {
  return hexDayToDate(endDay).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

/** Month buckets for open stakes (soonest first, capped). */
export function buildMaturityCalendar(
  rows: MaturityStake[],
  limit = 8,
): MaturityBucket[] {
  const map = new Map<string, MaturityBucket>()
  for (const row of rows) {
    if (row.status === 'ended') continue
    const key = maturityMonthKey(row.endDay)
    const existing = map.get(key)
    const hex = Number(row.currentHex) || 0
    if (existing) {
      existing.count += 1
      existing.hex += hex
    } else {
      const d = hexDayToDate(row.endDay)
      const y = d.getUTCFullYear()
      const m = d.getUTCMonth()
      map.set(key, {
        key,
        label: maturityMonthLabel(row.endDay),
        count: 1,
        hex,
        sort: y * 12 + m,
      })
    }
  }
  return [...map.values()].sort((a, b) => a.sort - b.sort).slice(0, limit)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** UTC YYYYMMDD for all-day ICS. */
function icsDate(day: number): string {
  const d = hexDayToDate(day)
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`
}

function icsStamp(ms = Date.now()): string {
  const d = new Date(ms)
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  )
}

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function foldLine(line: string): string {
  if (line.length <= 75) return line
  const parts: string[] = []
  let rest = line
  parts.push(rest.slice(0, 75))
  rest = rest.slice(75)
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`)
    rest = rest.slice(74)
  }
  return parts.join('\r\n')
}

function chainLabel(chain: ChainKey): string {
  return chain === 'ethereum' ? 'ETH' : 'Pulse'
}

/**
 * All-day calendar for open stakes:
 * - end day = maturity / claim window opens
 * - grace end = late penalty starts the next day
 */
export function buildMaturityIcs(rows: MaturityStake[]): string {
  const open = rows
    .filter((r) => r.status !== 'ended')
    .slice()
    .sort((a, b) => a.endDay - b.endDay || a.stakeId - b.stakeId)

  const stamp = icsStamp()
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ihelpmaybe//HEX Watch//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:HEX Watch maturities',
  ]

  for (const row of open) {
    const graceDay = row.endDay + Number(LATE_PENALTY_GRACE_DAYS)
    const hexAmt = Number(row.currentHex)
    const hexBit = Number.isFinite(hexAmt)
      ? `${hexAmt.toLocaleString(undefined, { maximumFractionDigits: 2 })} HEX`
      : 'HEX'
    const where = `${chainLabel(row.chain)} · ${row.label || row.address.slice(0, 8)}`
    const uidBase = `hex-stake-${row.chain}-${row.stakeId}@ihelpmaybe.github.io`

    const matureSummary = `HEX #${row.stakeId} matures (${where})`
    const matureDesc = icsEscape(
      [
        `${hexBit} · stake #${row.stakeId}`,
        `Wallet: ${row.address}`,
        `End day ${row.endDay} (${formatDayDate(row.endDay)} UTC).`,
        `14-day grace until ${formatDayDate(graceDay)} UTC — then late penalty.`,
        'Unofficial HEX Watch reminder. Not financial advice.',
      ].join('\n'),
    )

    lines.push(
      'BEGIN:VEVENT',
      foldLine(`UID:${uidBase}-end`),
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(row.endDay)}`,
      foldLine(`SUMMARY:${icsEscape(matureSummary)}`),
      foldLine(`DESCRIPTION:${matureDesc}`),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:HEX stake matures tomorrow',
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    )

    const lateSummary = `HEX #${row.stakeId} late penalty starts (${where})`
    const lateDesc = icsEscape(
      [
        `Grace ends ${formatDayDate(graceDay)} UTC (day ${graceDay}).`,
        'After this day, late end penalty grows — end the stake.',
        `${hexBit} · ${row.address}`,
        'Unofficial HEX Watch reminder. Not financial advice.',
      ].join('\n'),
    )

    lines.push(
      'BEGIN:VEVENT',
      foldLine(`UID:${uidBase}-grace`),
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(graceDay)}`,
      foldLine(`SUMMARY:${icsEscape(lateSummary)}`),
      foldLine(`DESCRIPTION:${lateDesc}`),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:HEX late penalty starts tomorrow',
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadMaturityIcs(rows: MaturityStake[], filename?: string): number {
  const open = rows.filter((r) => r.status !== 'ended')
  if (open.length === 0) return 0
  const ics = buildMaturityIcs(open)
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download =
    filename ?? `hex-watch-maturities-${new Date().toISOString().slice(0, 10)}.ics`
  a.click()
  URL.revokeObjectURL(url)
  return open.length
}
