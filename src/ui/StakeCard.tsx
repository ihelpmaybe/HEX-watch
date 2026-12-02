import { useState } from 'react'
import { isDemoWatchAddress } from '../data'
import { money } from '../quotes'
import { CHAINS } from '../hex'
import { ChainIcon } from './ChainIcon'
import {
  compactChainQuote,
  comWorthClaiming,
  formatCom,
  formatHdrn,
  formatHex,
  formatSignedUsd,
  hdrnWorthMinting,
  parseMoney,
} from './format'
import { addressColor, hasCustomLabel, shortAddr, walletDisplayName } from './labels'
import type { FlatStake } from './types'

export function StakeCard({
  row,
  i,
  costUsd,
  onSetCost,
}: {
  row: FlatStake
  i: number
  costUsd: number | null
  onSetCost: (usd: number | null) => void
}) {
  const s = row.stake
  const addr = shortAddr(row.address)
  const demo = isDemoWatchAddress(row.address)
  const name = demo
    ? row.label.replace(/^demo\s*[·.•\-–—]?\s*/i, '') || 'Demo'
    : walletDisplayName(row.label, row.address)
  const named = demo || hasCustomLabel(row.label, row.address)
  const color = addressColor(row.address)
  const chainLabel = CHAINS[row.chain].label
  const explorer = CHAINS[row.chain].explorerStake?.(row.address)
  const [lateOpen, setLateOpen] = useState(false)
  const [editingCost, setEditingCost] = useState(false)
  const [costDraft, setCostDraft] = useState('')
  const thin = s.status === 'late' && !lateOpen
  const nowUsd = parseMoney(s.currentUsd)
  const markedYield =
    parseMoney(s.startUsd) != null && nowUsd != null ? nowUsd - (parseMoney(s.startUsd) ?? 0) : null
  const interestUsd = formatSignedUsd(markedYield)
  const pnlUsd = costUsd != null && nowUsd != null ? nowUsd - costUsd : null

  function startCostEdit() {
    setCostDraft(costUsd != null ? costUsd.toFixed(2).replace(/\.00$/, '') : '')
    setEditingCost(true)
  }

  function commitCost() {
    const trimmed = costDraft.trim().replace(/[$,\s]/g, '')
    if (!trimmed) {
      onSetCost(null)
      setEditingCost(false)
      return
    }
    const n = Number(trimmed)
    if (!Number.isFinite(n) || n < 0) return
    onSetCost(n)
    setEditingCost(false)
  }

  function clearCost() {
    onSetCost(null)
    setCostDraft('')
    setEditingCost(false)
  }

  const draftUsd = (() => {
    const trimmed = costDraft.trim().replace(/[$,\s]/g, '')
    if (!trimmed) return null
    const n = Number(trimmed)
    return Number.isFinite(n) && n >= 0 ? n : null
  })()
  const draftPnl = draftUsd != null && nowUsd != null ? nowUsd - draftUsd : null
  const countdown =
    s.status === 'active' && row.daysLeft != null
      ? `${row.daysLeft}d left`
      : s.status === 'mature' && row.daysLeft != null
        ? `${row.daysLeft}d grace`
        : s.status === 'late' && row.daysLeft != null
          ? `${row.daysLeft}d`
          : s.status === 'scheduled'
            ? 'not locked yet'
            : null
  const hdrnMeta = s.hdrnLoaned
    ? 'locked'
    : [
        s.hdrnClaimableUsd ?? '—',
        s.hdrnLaunchBonus ? `LPB ${(s.hdrnLaunchBonus / 10).toFixed(0)}×` : null,
        s.hdrnMintedDays ? `minted ${s.hdrnMintedDays}d` : null,
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <article
      className={`stake-card status-${s.status}${thin ? ' is-thin' : ''}`}
      style={{ animationDelay: `${i * 28}ms`, ['--addr-color' as string]: color }}
    >
      {thin ? (
        <button type="button" className="late-thin" onClick={() => setLateOpen(true)}>
          <ChainIcon chain={row.chain} />
          <strong>
            {formatHex(s.currentHex)}
            <em> HEX</em>
          </strong>
          <span className={`status ${s.status}`}>
            late
            {countdown ? <em>{countdown}</em> : null}
          </span>
          <small>
            {addr} · keep {formatHex(s.ifEndedHex)}
          </small>
        </button>
      ) : (
        <>
          <header className="stake-card-head">
            <div className="stake-card-id">
              <p className="wallet-addr-top" title={row.address}>
                {demo ? (
                  <span className="demo-chip" title="Sample public wallet — not yours">
                    Demo
                  </span>
                ) : null}
                {named ? `${name} · ` : ''}
                {addr}
              </p>
              <div className="stake-card-top">
                <div className="stake-card-title">
                  {explorer ? (
                    <a
                      className={`chain-badge chain-${row.chain}`}
                      href={explorer}
                      target="_blank"
                      rel="noreferrer"
                      title={`${chainLabel} explorer`}
                      aria-label={`${chainLabel} explorer`}
                    >
                      <ChainIcon chain={row.chain} />
                    </a>
                  ) : (
                    <span
                      className={`chain-badge chain-${row.chain}`}
                      title={chainLabel}
                      aria-label={chainLabel}
                    >
                      <ChainIcon chain={row.chain} />
                    </span>
                  )}
                  <h3>
                    {formatHex(s.currentHex)}
                    <em> HEX</em>
                    {s.hsi ? <span className="hsi-tag">HSI</span> : null}
                  </h3>
                </div>
                <span
                  className={`status ${s.status}`}
                  {...(s.status === 'late'
                    ? {
                        role: 'button' as const,
                        tabIndex: 0,
                        title: 'Minimize late stake',
                        onClick: () => setLateOpen(false),
                        onKeyDown: (e: { key: string }) => {
                          if (e.key === 'Enter' || e.key === ' ') setLateOpen(false)
                        },
                      }
                    : {})}
                >
                  {s.status}
                  {countdown ? <em>{countdown}</em> : null}
                  {s.historical ? <em> · log</em> : null}
                </span>
              </div>
            </div>
          </header>

          <div className="stake-timeline">
            <div className="timeline-row">
              <time className="timeline-start" dateTime={s.startDate}>
                {s.startDate}
              </time>
              <div className="timeline-track">
                <div
                  className="progress-cell"
                  role="progressbar"
                  aria-valuenow={s.progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${s.progressPct}% of ${s.stakedDays}d term`}
                >
                  <i style={{ width: `${s.progressPct}%` }} />
                </div>
                <p className="timeline-meta">
                  <span>
                    {s.stakedDays}d · grace {s.graceEndDate}
                  </span>
                  <em>{s.progressPct}%</em>
                </p>
              </div>
              <time className="timeline-end" dateTime={s.endDate}>
                {s.endDate}
              </time>
            </div>
          </div>

          <div className="stake-ledger" role="table" aria-label="Stake values">
            <div className="ledger-line head" role="row">
              <span className="metric" />
              <span>HEX</span>
              <span>USD</span>
            </div>
            <div className="ledger-line" role="row">
              <span className="metric">Principal</span>
              <strong>{formatHex(s.stakedHex)}</strong>
              <span className="usd">{s.startUsd}</span>
            </div>
            <div className="ledger-line" role="row">
              <span className="metric">Now</span>
              <strong>{formatHex(s.currentHex)}</strong>
              <span
                className="usd"
                title={
                  row.chain === 'pulsechain' && s.currentPls && s.currentPls !== '—'
                    ? `${s.currentUsd} · ${s.currentPls}`
                    : row.chain === 'ethereum' && s.currentEth && s.currentEth !== '—'
                      ? `${s.currentUsd} · ${s.currentEth}`
                      : undefined
                }
              >
                {s.currentUsd}
                {row.chain === 'pulsechain' && s.currentPls && s.currentPls !== '—' ? (
                  <em className="eth-tag"> · {compactChainQuote(s.currentPls)}</em>
                ) : row.chain === 'ethereum' && s.currentEth && s.currentEth !== '—' ? (
                  <em className="eth-tag"> · {compactChainQuote(s.currentEth)}</em>
                ) : null}
              </span>
            </div>
            <div className="ledger-line" role="row">
              <span className="metric">Interest</span>
              <strong>{formatHex(s.payoutHex)}</strong>
              <span className="usd">
                {interestUsd}
                <em className="apy-tag"> · APY {s.apy}</em>
              </span>
            </div>
            {editingCost ? (
              <div className="ledger-line cost is-editing" role="row">
                <span className="metric">Cost basis</span>
                <form
                  className="cost-edit-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    commitCost()
                  }}
                >
                  <label className="cost-input">
                    <span aria-hidden="true">$</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={costDraft}
                      onChange={(e) => setCostDraft(e.target.value)}
                      placeholder="0.00"
                      aria-label="Cost basis USD"
                      autoFocus
                    />
                  </label>
                  <button type="submit" className="ghost cost-btn">
                    Save
                  </button>
                  <button type="button" className="text-link" onClick={() => setEditingCost(false)}>
                    Cancel
                  </button>
                  {costUsd != null ? (
                    <button type="button" className="text-link" onClick={clearCost}>
                      Clear
                    </button>
                  ) : null}
                  {draftPnl != null ? (
                    <em className={`cost-draft-pnl ${draftPnl >= 0 ? 'up' : 'down'}`}>
                      P&L {formatSignedUsd(draftPnl)}
                    </em>
                  ) : null}
                </form>
              </div>
            ) : (
              <div className="ledger-line cost" role="row">
                <span className="metric">Cost basis</span>
                <strong>{costUsd != null ? money(costUsd) : '—'}</strong>
                <span className="usd">
                  <button type="button" className="text-link cost-edit" onClick={startCostEdit}>
                    {costUsd != null ? 'Edit' : 'Set USD'}
                  </button>
                  {pnlUsd != null ? (
                    <em className={`apy-tag pnl ${pnlUsd >= 0 ? 'up' : 'down'}`}>
                      {' '}
                      · P&L {formatSignedUsd(pnlUsd)}
                    </em>
                  ) : null}
                </span>
              </div>
            )}
            <div className="ledger-line" role="row">
              <span className="metric">If ended</span>
              <strong>{formatHex(s.ifEndedHex)}</strong>
              <span className="usd">Penalty {formatHex(s.penaltyHex)}</span>
            </div>
            {hdrnWorthMinting(s, row.chain) && !s.historical ? (
              <div className="ledger-line hdrn" role="row">
                <span className="metric">HDRN mint</span>
                <strong>{s.hdrnLoaned ? 'loaned' : formatHdrn(s.hdrnClaimable ?? '0')}</strong>
                <span className="usd">{hdrnMeta}</span>
              </div>
            ) : null}
            {comWorthClaiming(s) && !s.historical ? (
              <div className="ledger-line com" role="row">
                <span className="metric">COM claim</span>
                <strong>{formatCom(s.comClaimable ?? '0')}</strong>
                <span className="usd">
                  {s.comClaimableUsd}
                  {s.comClaimKind ? <em className="apy-tag"> · {s.comClaimKind}</em> : null}
                </span>
              </div>
            ) : null}
            <div className="ledger-line gas" role="row" title={s.gasNote}>
              <span className="metric">{s.historical ? 'Source' : 'Unstake gas'}</span>
              <strong>{s.historical ? 'StakeEnd' : s.gasNative}</strong>
              <span className="usd">{s.historical ? s.gasNote : s.gasUsd}</span>
            </div>
          </div>

          {s.hsi ? (
            <footer className="stake-foot">
              <p>
                <span>HSI</span>
                {shortAddr(s.hsi)}
              </p>
            </footer>
          ) : null}
        </>
      )}
    </article>
  )
}
