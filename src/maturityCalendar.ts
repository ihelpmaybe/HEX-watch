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

/** When to ping relative to the event day. */
export type AlarmLead = 'on-day' | '1d' | '3d' | '7d'

/** All-day = Apple/Outlook native; timed UTC = clearer alarms for Google import. */
export type IcsEventStyle = 'all-day' | 'timed-utc'

export type MaturityIcsOptions = {
  /** Include end-day (maturity) events. */
  includeMaturity: boolean
  /** Include grace-end (late penalty starts) events. */
  includeGrace: boolean
  alarms: AlarmLead[]
  style: IcsEventStyle
  /** Timed style only: hour UTC on that HEX day (0–23). Default 12. */
  timedHourUtc?: number
}

export const DEFAULT_ICS_OPTIONS: MaturityIcsOptions = {
  includeMaturity: true,
  includeGrace: true,
  alarms: ['1d', 'on-day'],
  style: 'all-day',
  timedHourUtc: 12,
}

export const ALARM_OPTIONS: { id: AlarmLead; label: string; hint: string }[] = [
  { id: '7d', label: '7 days before', hint: 'Plan ahead' },
  { id: '3d', label: '3 days before', hint: 'Still time' },
  { id: '1d', label: '1 day before', hint: 'Default' },
  { id: 'on-day', label: 'On the day', hint: 'Morning ping' },
]

export type CalendarPlatform = 'apple' | 'google' | 'outlook' | 'other'

export const PLATFORM_GUIDES: {
  id: CalendarPlatform
  name: string
  blurb: string
  steps: string[]
  preferredStyle: IcsEventStyle
  alarmNote: string
}[] = [
  {
    id: 'apple',
    name: 'Apple Calendar',
    blurb: 'iPhone, iPad, Mac',
    preferredStyle: 'all-day',
    alarmNote: 'Alarms in the file usually stick after you open it.',
    steps: [
      'Download the .ics file.',
      'Open it (tap/double-click) — Calendar asks which calendar.',
      'Confirm. Alerts should appear on each event.',
    ],
  },
  {
    id: 'google',
    name: 'Google Calendar',
    blurb: 'Web + Android',
    preferredStyle: 'timed-utc',
    alarmNote:
      'Google often drops file alarms on import — after import, open one event → Edit notifications, or set a default on that calendar.',
    steps: [
      'Download the .ics (timed UTC works best here).',
      'On calendar.google.com: Settings → Import & export → Import.',
      'Pick the file and a calendar → Import.',
      'Optional: use “Add next stakes in Google” below for one-click events (then set alerts in Google).',
    ],
  },
  {
    id: 'outlook',
    name: 'Outlook',
    blurb: 'Microsoft 365 / Outlook.com',
    preferredStyle: 'all-day',
    alarmNote: 'Outlook usually keeps reminders from the file.',
    steps: [
      'Download the .ics file.',
      'Outlook desktop: File → Open & Export → Open Calendar, or drag the file onto the calendar.',
      'Outlook.com: Add calendar → Upload from file.',
    ],
  },
  {
    id: 'other',
    name: 'Other (.ics)',
    blurb: 'Proton, Fastmail, Thunderbird…',
    preferredStyle: 'all-day',
    alarmNote: 'Any app that imports iCalendar (.ics) can use this file.',
    steps: [
      'Download the .ics file.',
      'In your calendar app, look for Import / Open / Subscribe from file.',
      'Point it at the downloaded file.',
    ],
  },
]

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

export function openMaturityStakes(rows: MaturityStake[]): MaturityStake[] {
  return rows
    .filter((r) => r.status !== 'ended')
    .slice()
    .sort((a, b) => a.endDay - b.endDay || a.stakeId - b.stakeId)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function icsDate(day: number): string {
  const d = hexDayToDate(day)
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`
}

/** All-day exclusive DTEND = next UTC calendar day. */
function icsDateEndExclusive(day: number): string {
  return icsDate(day + 1)
}

function icsDateTimeUtc(day: number, hourUtc: number): string {
  const d = hexDayToDate(day)
  const h = Math.max(0, Math.min(23, Math.floor(hourUtc)))
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(h)}0000Z`
  )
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

function alarmTrigger(lead: AlarmLead, style: IcsEventStyle): string {
  // Relative to DTSTART. On-day: morning-ish for timed; start-of-day for all-day.
  if (lead === 'on-day') return style === 'timed-utc' ? '-PT0M' : 'PT0S'
  if (lead === '1d') return '-P1D'
  if (lead === '3d') return '-P3D'
  return '-P7D'
}

function alarmLabel(lead: AlarmLead, kind: 'maturity' | 'grace'): string {
  const what =
    kind === 'maturity' ? 'HEX stake matures' : 'HEX late penalty window'
  if (lead === 'on-day') return `${what} today`
  if (lead === '1d') return `${what} tomorrow`
  if (lead === '3d') return `${what} in 3 days`
  return `${what} in 7 days`
}

function pushAlarms(
  lines: string[],
  alarms: AlarmLead[],
  style: IcsEventStyle,
  kind: 'maturity' | 'grace',
) {
  const unique = [...new Set(alarms)]
  for (const lead of unique) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      foldLine(`DESCRIPTION:${icsEscape(alarmLabel(lead, kind))}`),
      `TRIGGER:${alarmTrigger(lead, style)}`,
      'END:VALARM',
    )
  }
}

function pushEventTimes(
  lines: string[],
  day: number,
  opts: MaturityIcsOptions,
) {
  const hour = opts.timedHourUtc ?? 12
  if (opts.style === 'timed-utc') {
    const start = icsDateTimeUtc(day, hour)
    const end = icsDateTimeUtc(day, Math.min(23, hour + 1))
    lines.push(`DTSTART:${start}`, `DTEND:${end}`)
  } else {
    lines.push(
      `DTSTART;VALUE=DATE:${icsDate(day)}`,
      `DTEND;VALUE=DATE:${icsDateEndExclusive(day)}`,
    )
  }
}

function hexBit(row: MaturityStake): string {
  const hexAmt = Number(row.currentHex)
  return Number.isFinite(hexAmt)
    ? `${hexAmt.toLocaleString(undefined, { maximumFractionDigits: 2 })} HEX`
    : 'HEX'
}

function whereBit(row: MaturityStake): string {
  return `${chainLabel(row.chain)} · ${row.label || row.address.slice(0, 8)}`
}

/**
 * Universal iCalendar for open stakes.
 * Import into Apple / Google / Outlook / anything that takes .ics.
 */
export function buildMaturityIcs(
  rows: MaturityStake[],
  options: Partial<MaturityIcsOptions> = {},
): string {
  const opts: MaturityIcsOptions = { ...DEFAULT_ICS_OPTIONS, ...options }
  if (!opts.includeMaturity && !opts.includeGrace) {
    opts.includeMaturity = true
  }
  if (opts.alarms.length === 0) {
    opts.alarms = ['1d']
  }

  const open = openMaturityStakes(rows)
  const stamp = icsStamp()
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ihelpmaybe//HEX Watch//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:HEX Watch maturities',
    'X-WR-TIMEZONE:UTC',
  ]

  for (const row of open) {
    const graceDay = row.endDay + Number(LATE_PENALTY_GRACE_DAYS)
    const where = whereBit(row)
    const amount = hexBit(row)
    const uidBase = `hex-stake-${row.chain}-${row.stakeId}@ihelpmaybe.github.io`

    if (opts.includeMaturity) {
      const summary = `HEX #${row.stakeId} matures (${where})`
      const desc = icsEscape(
        [
          `${amount} · stake #${row.stakeId}`,
          `Wallet: ${row.address}`,
          `End day ${row.endDay} (${formatDayDate(row.endDay)} UTC).`,
          `14-day grace until ${formatDayDate(graceDay)} UTC — then late penalty.`,
          'Unofficial HEX Watch reminder. Not financial advice.',
        ].join('\n'),
      )
      lines.push('BEGIN:VEVENT')
      lines.push(foldLine(`UID:${uidBase}-end`))
      lines.push(`DTSTAMP:${stamp}`)
      pushEventTimes(lines, row.endDay, opts)
      lines.push(foldLine(`SUMMARY:${icsEscape(summary)}`))
      lines.push(foldLine(`DESCRIPTION:${desc}`))
      lines.push('TRANSP:TRANSPARENT')
      pushAlarms(lines, opts.alarms, opts.style, 'maturity')
      lines.push('END:VEVENT')
    }

    if (opts.includeGrace) {
      const summary = `HEX #${row.stakeId} late penalty starts (${where})`
      const desc = icsEscape(
        [
          `Grace ends ${formatDayDate(graceDay)} UTC (day ${graceDay}).`,
          'After this day, late end penalty grows — end the stake.',
          `${amount} · ${row.address}`,
          'Unofficial HEX Watch reminder. Not financial advice.',
        ].join('\n'),
      )
      lines.push('BEGIN:VEVENT')
      lines.push(foldLine(`UID:${uidBase}-grace`))
      lines.push(`DTSTAMP:${stamp}`)
      pushEventTimes(lines, graceDay, opts)
      lines.push(foldLine(`SUMMARY:${icsEscape(summary)}`))
      lines.push(foldLine(`DESCRIPTION:${desc}`))
      lines.push('TRANSP:TRANSPARENT')
      pushAlarms(lines, opts.alarms, opts.style, 'grace')
      lines.push('END:VEVENT')
    }
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function countIcsEvents(
  rows: MaturityStake[],
  options: Partial<MaturityIcsOptions> = {},
): { stakes: number; events: number } {
  const opts = { ...DEFAULT_ICS_OPTIONS, ...options }
  const stakes = openMaturityStakes(rows).length
  let per = 0
  if (opts.includeMaturity) per += 1
  if (opts.includeGrace) per += 1
  if (per === 0) per = 1
  return { stakes, events: stakes * per }
}

export function downloadMaturityIcs(
  rows: MaturityStake[],
  options: Partial<MaturityIcsOptions> = {},
  filename?: string,
): number {
  const open = openMaturityStakes(rows)
  if (open.length === 0) return 0
  const ics = buildMaturityIcs(open, options)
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

export async function copyMaturityIcs(
  rows: MaturityStake[],
  options: Partial<MaturityIcsOptions> = {},
): Promise<boolean> {
  const open = openMaturityStakes(rows)
  if (open.length === 0) return false
  const ics = buildMaturityIcs(open, options)
  try {
    await navigator.clipboard.writeText(ics)
    return true
  } catch {
    return false
  }
}

/** Google “Add event” URL (no alarms — set notifications in Google after). */
export function googleTemplateUrl(
  row: MaturityStake,
  kind: 'maturity' | 'grace',
  hourUtc = 12,
): string {
  const day =
    kind === 'maturity'
      ? row.endDay
      : row.endDay + Number(LATE_PENALTY_GRACE_DAYS)
  const start = icsDateTimeUtc(day, hourUtc)
  const end = icsDateTimeUtc(day, Math.min(23, hourUtc + 1))
  const where = whereBit(row)
  const text =
    kind === 'maturity'
      ? `HEX #${row.stakeId} matures (${where})`
      : `HEX #${row.stakeId} late penalty starts (${where})`
  const details = [
    `${hexBit(row)} · ${row.address}`,
    kind === 'maturity'
      ? `End day ${row.endDay} (${formatDayDate(row.endDay)} UTC). 14d grace then late penalty.`
      : `Grace end day ${day} (${formatDayDate(day)} UTC). End the stake.`,
    'From HEX Watch. Not financial advice.',
  ].join('\n')
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text,
    dates: `${start}/${end}`,
    details,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
