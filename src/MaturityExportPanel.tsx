import { useEffect, useMemo, useState } from 'react'
import {
  ALARM_OPTIONS,
  DEFAULT_ICS_OPTIONS,
  PLATFORM_GUIDES,
  copyMaturityIcs,
  countIcsEvents,
  downloadMaturityIcs,
  googleTemplateUrl,
  openMaturityStakes,
  type AlarmLead,
  type CalendarPlatform,
  type IcsEventStyle,
  type MaturityIcsOptions,
  type MaturityStake,
} from './maturityCalendar'

type Props = {
  open: boolean
  stakes: MaturityStake[]
  onClose: () => void
}

export function MaturityExportPanel({ open, stakes, onClose }: Props) {
  const [platform, setPlatform] = useState<CalendarPlatform>('apple')
  const [style, setStyle] = useState<IcsEventStyle>(DEFAULT_ICS_OPTIONS.style)
  const [includeMaturity, setIncludeMaturity] = useState(true)
  const [includeGrace, setIncludeGrace] = useState(true)
  const [alarms, setAlarms] = useState<AlarmLead[]>([...DEFAULT_ICS_OPTIONS.alarms])
  const [copied, setCopied] = useState(false)
  const [status, setStatus] = useState('')

  const guide = PLATFORM_GUIDES.find((g) => g.id === platform) ?? PLATFORM_GUIDES[0]
  const openRows = useMemo(() => openMaturityStakes(stakes), [stakes])

  const opts: MaturityIcsOptions = useMemo(
    () => ({
      includeMaturity,
      includeGrace,
      alarms: alarms.length ? alarms : ['1d'],
      style,
      timedHourUtc: 12,
    }),
    [includeMaturity, includeGrace, alarms, style],
  )

  const counts = useMemo(() => countIcsEvents(openRows, opts), [openRows, opts])

  const googleSoon = useMemo(() => openRows.slice(0, 6), [openRows])

  useEffect(() => {
    if (!open) return
    setPlatform('apple')
    setStyle('all-day')
    setIncludeMaturity(true)
    setIncludeGrace(true)
    setAlarms([...DEFAULT_ICS_OPTIONS.alarms])
    setCopied(false)
    setStatus('')
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  function pickPlatform(id: CalendarPlatform) {
    setPlatform(id)
    const g = PLATFORM_GUIDES.find((p) => p.id === id)
    if (g) setStyle(g.preferredStyle)
    setStatus('')
    setCopied(false)
  }

  function toggleAlarm(id: AlarmLead) {
    setAlarms((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id],
    )
  }

  function doDownload() {
    const n = downloadMaturityIcs(openRows, opts)
    setStatus(
      n
        ? `Downloaded ${counts.events} event${counts.events === 1 ? '' : 's'} for ${n} stake${n === 1 ? '' : 's'}.`
        : 'No open stakes to export.',
    )
  }

  async function doCopy() {
    const ok = await copyMaturityIcs(openRows, opts)
    setCopied(ok)
    setStatus(ok ? 'Copied .ics text — paste into an import box if your app asks.' : 'Copy failed.')
    if (ok) window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="cal-export-root is-open">
      <button
        type="button"
        className="cal-export-scrim"
        aria-label="Close calendar export"
        onClick={onClose}
      />
      <div
        className="cal-export-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-export-title"
      >
        <header className="cal-export-head">
          <div>
            <p className="eyebrow">Calendar</p>
            <h2 id="cal-export-title">Export maturities</h2>
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <p className="cal-export-lede">
          One .ics file for Apple, Google, Outlook, or anything that imports iCalendar.
          Bags stay on this device — nothing is uploaded.
        </p>

        <div className="cal-export-platforms" role="tablist" aria-label="Calendar app">
          {PLATFORM_GUIDES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={platform === p.id}
              className={platform === p.id ? 'active' : ''}
              onClick={() => pickPlatform(p.id)}
            >
              <strong>{p.name}</strong>
              <span>{p.blurb}</span>
            </button>
          ))}
        </div>

        <ol className="cal-export-steps">
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="cal-export-note">{guide.alarmNote}</p>

        <div className="cal-export-grid">
          <fieldset className="cal-export-fieldset">
            <legend>Include</legend>
            <label className="cal-check">
              <input
                type="checkbox"
                checked={includeMaturity}
                onChange={(e) => setIncludeMaturity(e.target.checked)}
              />
              Maturity (end day)
            </label>
            <label className="cal-check">
              <input
                type="checkbox"
                checked={includeGrace}
                onChange={(e) => setIncludeGrace(e.target.checked)}
              />
              Late penalty starts (grace end)
            </label>
          </fieldset>

          <fieldset className="cal-export-fieldset">
            <legend>Alarms</legend>
            <div className="cal-alarm-grid">
              {ALARM_OPTIONS.map((a) => (
                <label key={a.id} className="cal-check">
                  <input
                    type="checkbox"
                    checked={alarms.includes(a.id)}
                    onChange={() => toggleAlarm(a.id)}
                  />
                  <span>
                    {a.label}
                    <em>{a.hint}</em>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="cal-export-fieldset">
            <legend>Event shape</legend>
            <label className="cal-check">
              <input
                type="radio"
                name="ics-style"
                checked={style === 'all-day'}
                onChange={() => setStyle('all-day')}
              />
              All-day (best for Apple / Outlook)
            </label>
            <label className="cal-check">
              <input
                type="radio"
                name="ics-style"
                checked={style === 'timed-utc'}
                onChange={() => setStyle('timed-utc')}
              />
              Timed 12:00 UTC (friendlier Google import)
            </label>
          </fieldset>
        </div>

        <p className="cal-export-count" role="status">
          {counts.stakes === 0
            ? 'No open stakes.'
            : `${counts.stakes} open stake${counts.stakes === 1 ? '' : 's'} → ${counts.events} calendar event${counts.events === 1 ? '' : 's'}`}
        </p>

        <div className="cal-export-actions">
          <button
            type="button"
            className="primary"
            disabled={counts.stakes === 0}
            onClick={doDownload}
          >
            Download .ics
          </button>
          <button
            type="button"
            className="ghost"
            disabled={counts.stakes === 0}
            onClick={() => void doCopy()}
          >
            {copied ? 'Copied' : 'Copy .ics'}
          </button>
        </div>
        {status ? (
          <p className="cal-export-status" role="status">
            {status}
          </p>
        ) : null}

        {platform === 'google' && googleSoon.length > 0 ? (
          <div className="cal-google-add">
            <h3>Add next stakes in Google</h3>
            <p className="analyst-sub">
              Opens Google’s event form (set notifications there — templates don’t carry file alarms).
            </p>
            <ul className="cal-google-list">
              {googleSoon.map((row) => (
                <li key={`${row.chain}-${row.stakeId}`}>
                  <span>
                    #{row.stakeId} · {whereShort(row)}
                  </span>
                  <span className="cal-google-links">
                    <a
                      href={googleTemplateUrl(row, 'maturity')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Maturity
                    </a>
                    <a
                      href={googleTemplateUrl(row, 'grace')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Grace end
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function whereShort(row: MaturityStake): string {
  const chain = row.chain === 'ethereum' ? 'ETH' : 'PLS'
  return `${chain} · ${row.label || `${row.address.slice(0, 6)}…`}`
}
