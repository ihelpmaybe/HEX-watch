import { useMemo, useState } from 'react'
import { watchlistHasDemos, type AddressSnapshot, type WatchedAddress } from '../data'
import { getCostBasis, type CostBasisMap } from '../costBasis'
import { money } from '../quotes'
import { fmtTshareHex, fmtTshareUsd, type TshareSnap } from '../tshare'
import type { MaturityBucket } from '../maturityCalendar'
import {
  actionStakes,
  actionTone,
  hdrnWorthNudge,
  isQuietStake,
  soonestOpen,
} from '../actionLane'
import type { FlatStake } from './types'
import { formatHdrn, formatHex, formatSignedUsd, formatTshareCount } from './format'
import { StakeCard } from './StakeCard'

export type OverviewStats = {
  liquid: number
  principal: number
  hdrn: number
  hdrnEth: number
  hdrnPls: number
  active: number
  mature: number
  late: number
  nearest: FlatStake | undefined
  tshares: number
  tshareOwnedUsd: number | null
  tshareEth: TshareSnap | null
  tsharePls: TshareSnap | null
  tshareActive: TshareSnap | null
  costTotal: number | null
  costCount: number
  markedYield: number | null
  pnl: number | null
  maturity: MaturityBucket[]
}

type Props = {
  watchlist: WatchedAddress[]
  scopedSnapshots: AddressSnapshot[]
  flatStakes: FlatStake[]
  chain: 'all' | 'ethereum' | 'pulsechain'
  chainLabel: string
  loading: boolean
  stats: OverviewStats
  gasCompare: {
    premiumLabel: string
    ethGwei: string
    plsGwei: string
    ethUsd: string
    plsUsd: string
    ratioLabel: string
  }
  costBasis: CostBasisMap
  onClearDemos: () => void
  onLoadDemos: () => void
  onGoAddresses: () => void
  onGoStakes: () => void
  onRefresh: () => void
  onOpenCalendar: () => void
  onOpenMaturityMonth: (key: string) => void
  onSetStakeCost: (chain: FlatStake['chain'], stakeId: number, usd: number | null) => void
}

function urgencyLine(row: FlatStake): string {
  if (row.stake.status === 'late') return `Late · ${row.daysLeft ?? '?'}d past grace`
  if (row.stake.status === 'mature') return `Grace · ${row.daysLeft ?? '?'}d left`
  if (row.stake.status === 'active' || row.stake.status === 'scheduled') {
    return `Ends in ${row.daysLeft ?? '?'}d`
  }
  return row.stake.status
}

export function OverviewView({
  watchlist,
  scopedSnapshots,
  flatStakes,
  chain,
  chainLabel,
  loading,
  stats,
  gasCompare,
  costBasis,
  onClearDemos,
  onLoadDemos,
  onGoAddresses,
  onGoStakes,
  onRefresh,
  onOpenCalendar,
  onOpenMaturityMonth,
  onSetStakeCost,
}: Props) {
  const [showQuiet, setShowQuiet] = useState(false)

  const urgent = useMemo(() => actionStakes(flatStakes), [flatStakes])
  const clock = useMemo(() => soonestOpen(flatStakes, 5), [flatStakes])
  const quietCount = useMemo(
    () => flatStakes.filter(isQuietStake).length,
    [flatStakes],
  )
  const move = useMemo(
    () =>
      actionTone({
        late: stats.late,
        mature: stats.mature,
        nearest: stats.nearest,
      }),
    [stats.late, stats.mature, stats.nearest],
  )
  const hdrnTotal = chain === 'all' ? stats.hdrnPls + stats.hdrnEth : stats.hdrn
  const showHdrnNudge = hdrnWorthNudge(hdrnTotal)
  const faceStakes = showQuiet ? flatStakes.slice(0, 8) : urgent.slice(0, 8)

  return (
    <section className="view overview-view">
      {watchlistHasDemos(watchlist) ? (
        <div className="banner demo-ask" role="status">
          <p>
            <strong className="demo-chip">Demo data</strong>
            Sample public wallets on the board — not yours. Numbers are real chain reads of those
            samples.
          </p>
          <div className="empty-actions">
            <button type="button" className="ghost" onClick={onClearDemos}>
              Clear demos
            </button>
            <button type="button" className="text-link" onClick={onGoAddresses}>
              Add yours →
            </button>
          </div>
        </div>
      ) : null}

      {scopedSnapshots.length > 0 ? (
        <>
          <article className={`action-move tone-${move.tone}`} aria-label="What to do">
            <div className="action-move-top">
              <span className={`move-pill ${move.tone}`}>
                {move.tone === 'go' ? 'Do' : move.tone === 'wait' ? 'Wait' : 'Hold'}
              </span>
              <span className="meta">
                {stats.late} late · {stats.mature} grace · {stats.active} active
              </span>
            </div>
            <h2 className="action-move-title">{move.title}</h2>
            <p className="action-move-reason">{move.reason}</p>
            <div className="action-move-cta">
              {(stats.late > 0 || stats.mature > 0) && (
                <button type="button" className="cta" onClick={onGoStakes}>
                  Open Mining
                </button>
              )}
              <button type="button" className="ghost" onClick={onOpenCalendar}>
                Calendar
              </button>
            </div>
          </article>

          <p className="capital-strip" aria-label="Capital picture">
            <span>
              Principal <strong>{formatHex(String(stats.principal))}</strong>
            </span>
            <span>
              T-Shares{' '}
              <strong>
                {formatTshareCount(stats.tshares)}
                {stats.tshareOwnedUsd != null ? ` · ${fmtTshareUsd(stats.tshareOwnedUsd)}` : ''}
              </strong>
            </span>
            <span>
              Mintable HDRN{' '}
              <strong>
                {chain === 'all' ? (
                  <>
                    PLS {formatHdrn(String(stats.hdrnPls))}
                    <em> / ETH {formatHdrn(String(stats.hdrnEth))}</em>
                  </>
                ) : (
                  formatHdrn(String(stats.hdrn))
                )}
              </strong>
            </span>
            <span title={stats.pnl == null ? 'Set cost basis on a Mining stake card' : undefined}>
              PnL{' '}
              <strong>
                {stats.pnl != null
                  ? formatSignedUsd(stats.pnl)
                  : '— · Set USD on Mining'}
              </strong>
            </span>
            <span>
              Liquid <strong>{formatHex(String(stats.liquid))}</strong>
            </span>
          </p>

          <div className="overview-side-row">
            <div className="endday-clock" aria-label="End-day clock">
              <div className="maturity-head">
                <h3>End-day clock</h3>
                <span className="meta">
                  Gas ~{gasCompare.ethUsd} ETH / {gasCompare.plsUsd} PLS
                </span>
              </div>
              {clock.length === 0 ? (
                <p className="analyst-sub">No open active stakes on {chainLabel}.</p>
              ) : (
                <ul className="endday-list">
                  {clock.map((row) => (
                    <li key={row.key}>
                      <button type="button" className="maturity-jump" onClick={onGoStakes}>
                        <span>
                          #{row.stake.stakeId} · {row.chain === 'ethereum' ? 'ETH' : 'PLS'} ·{' '}
                          {urgencyLine(row)}
                        </span>
                        <strong>
                          {formatHex(row.stake.currentHex)}
                          <em> HEX</em>
                        </strong>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="overview-gas-block">
              <h3>Unstake gas</h3>
              <p className="analyst-lead">
                <strong>
                  {gasCompare.ethUsd}
                  <em>
                    {' '}
                    / {gasCompare.plsUsd} · ETH {gasCompare.ratioLabel}× PLS
                  </em>
                </strong>
              </p>
              <p className="analyst-sub" title={gasCompare.premiumLabel}>
                Prefer the cheaper chain when ending stakes.
              </p>
              {showHdrnNudge ? (
                <p className="hdrn-nudge">
                  Mintable HDRN is material on this bag.{' '}
                  <a
                    href="https://ihelpmaybe.github.io/HSI-watch/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open HSI Watch
                  </a>{' '}
                  for Hedron / auction context.
                </p>
              ) : null}
            </div>
          </div>

          <details className="overview-more">
            <summary>More bag detail</summary>
            <div className="analyst-strip" aria-label="Analyst snapshot">
              <div className="analyst-block tshare-block">
                <h3>T-Shares</h3>
                <p className="analyst-lead">
                  <strong>{formatTshareCount(stats.tshares)}</strong>
                  <em>
                    {' '}
                    owned
                    {stats.tshareOwnedUsd != null ? ` · ${fmtTshareUsd(stats.tshareOwnedUsd)}` : ''}
                  </em>
                </p>
                {chain === 'all' ? (
                  <ul className="tshare-chain-list">
                    {(
                      [
                        ['pulsechain', 'PLS', stats.tsharePls],
                        ['ethereum', 'ETH', stats.tshareEth],
                      ] as const
                    ).map(([key, label, snap]) => (
                      <li key={key}>
                        <span>{label}</span>
                        <strong>
                          {fmtTshareUsd(snap?.usdPerTshare ?? null)}
                          <em>
                            {' '}
                            / T · day {fmtTshareHex(snap?.payoutHex ?? null)} HEX
                          </em>
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="analyst-sub">
                    1 T-Share {fmtTshareUsd(stats.tshareActive?.usdPerTshare ?? null)}
                    <em>
                      {' '}
                      · prior day {fmtTshareHex(stats.tshareActive?.payoutHex ?? null)} HEX
                      {stats.tshareActive?.payoutUsd != null
                        ? ` (${fmtTshareUsd(stats.tshareActive.payoutUsd)})`
                        : ''}
                    </em>
                  </p>
                )}
              </div>

              <div className="analyst-block pnl-block">
                <h3>Cost &amp; P&amp;L</h3>
                <p className="analyst-lead">
                  <strong>{stats.pnl != null ? formatSignedUsd(stats.pnl) : '—'}</strong>
                  <em>
                    {' '}
                    vs cost
                    {stats.costCount
                      ? ` · ${stats.costCount} stake${stats.costCount === 1 ? '' : 's'}`
                      : ' · set cost on a stake'}
                  </em>
                </p>
                <p className="analyst-sub">
                  Cost {stats.costTotal != null ? money(stats.costTotal) : '—'}
                  <em> · marked yield {formatSignedUsd(stats.markedYield)}</em>
                </p>
              </div>

              <div className="analyst-block maturity-block">
                <div className="maturity-head">
                  <h3>Maturity months</h3>
                  <button
                    type="button"
                    className="ghost maturity-ics"
                    disabled={stats.maturity.length === 0}
                    title="Export for Apple, Google, Outlook, and other calendars"
                    onClick={onOpenCalendar}
                  >
                    Calendar
                  </button>
                </div>
                <p className="analyst-sub maturity-bleed">
                  End day → 14d grace → late penalty.
                </p>
                {stats.maturity.length === 0 ? (
                  <p className="analyst-sub">No open stakes.</p>
                ) : (
                  <ul className="maturity-list">
                    {stats.maturity.map((bucket) => (
                      <li key={bucket.key}>
                        <button
                          type="button"
                          className="maturity-jump"
                          onClick={() => onOpenMaturityMonth(bucket.key)}
                        >
                          <span>{bucket.label}</span>
                          <strong>
                            {bucket.count}
                            <em>
                              {' '}
                              · {formatHex(String(bucket.hex))} HEX
                            </em>
                          </strong>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </details>
        </>
      ) : null}

      {watchlist.length === 0 ? (
        <div className="empty-state">
          <h2>No addresses yet</h2>
          <p>
            Add a public HEX address to track your stakes, or load <strong>demo data</strong> —
            sample public wallets so you can see how the board works.
          </p>
          <div className="empty-actions">
            <button type="button" className="cta" onClick={onGoAddresses}>
              Add addresses
            </button>
            <button type="button" className="ghost" onClick={onLoadDemos}>
              Load demo data
            </button>
          </div>
        </div>
      ) : loading && scopedSnapshots.length === 0 ? (
        <div className="empty-state">
          <h2>Reading chain…</h2>
          <p>
            Fetching stakes for {watchlist.length} watched address
            {watchlist.length === 1 ? '' : 'es'}.
          </p>
        </div>
      ) : scopedSnapshots.length === 0 ? (
        <div className="empty-state">
          <h2>No chain read yet</h2>
          <p>Addresses are saved locally. Update from chain when you want stake data.</p>
          <div className="empty-actions">
            <button className="cta" type="button" onClick={onRefresh} disabled={loading}>
              {loading ? 'Syncing…' : 'Update from chain'}
            </button>
          </div>
        </div>
      ) : flatStakes.length === 0 && !loading ? (
        <div className="empty-state">
          <h2>No stakes on {chainLabel}</h2>
          <p>
            {scopedSnapshots.length} watched address
            {scopedSnapshots.length === 1 ? '' : 'es'} · none have open HEX stakes on this
            chain. Try the other chain toggle, or add a different address.
          </p>
        </div>
      ) : flatStakes.length === 0 && loading ? (
        <div className="empty-state">
          <h2>Updating…</h2>
          <p>Refreshing stake data from chain.</p>
        </div>
      ) : (
        <>
          <div className="section-head">
            <h2>{showQuiet ? 'Stakes' : 'Needs action'}</h2>
            <div className="section-head-actions">
              {quietCount > 0 ? (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShowQuiet((v) => !v)}
                >
                  {showQuiet ? 'Hide quiet' : `Show quiet (${quietCount})`}
                </button>
              ) : null}
              <button type="button" className="text-link" onClick={onGoStakes}>
                Full ledger →
              </button>
            </div>
          </div>
          {!showQuiet && urgent.length === 0 ? (
            <p className="empty-inline">
              No late or grace stakes. End-day clock above covers what’s next — or show quiet
              stakes.
            </p>
          ) : (
            <div className="stake-stack">
              {faceStakes.map((row, i) => (
                <StakeCard
                  key={row.key}
                  row={row}
                  i={i}
                  costUsd={getCostBasis(costBasis, row.chain, row.stake.stakeId)}
                  onSetCost={(usd) => onSetStakeCost(row.chain, row.stake.stakeId, usd)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
