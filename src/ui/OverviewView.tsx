import { watchlistHasDemos, type AddressSnapshot, type WatchedAddress } from '../data'
import { getCostBasis, type CostBasisMap } from '../costBasis'
import { money } from '../quotes'
import { fmtTshareHex, fmtTshareUsd, type TshareSnap } from '../tshare'
import type { MaturityBucket } from '../maturityCalendar'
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
          <div className="metric-row" aria-label="Snapshot">
            <div>
              <span>Liquid HEX</span>
              <strong>{formatHex(String(stats.liquid))}</strong>
            </div>
            <div>
              <span>Staked principal</span>
              <strong>{formatHex(String(stats.principal))}</strong>
            </div>
            <div>
              <span>HDRN mintable</span>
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
            </div>
            <div>
              <span>Active / mature / late</span>
              <strong>
                {stats.active}
                <em>
                  {' '}
                  / {stats.mature} / {stats.late}
                </em>
              </strong>
            </div>
            <div>
              <span>Needs action</span>
              <strong>
                {stats.nearest
                  ? stats.nearest.stake.status === 'late'
                    ? `late ${stats.nearest.daysLeft}d`
                    : `grace ${stats.nearest.daysLeft}d`
                  : '—'}
              </strong>
            </div>
            <div
              title={`${gasCompare.premiumLabel}\nETH ${gasCompare.ethGwei} · PLS ${gasCompare.plsGwei} · ~140k gas`}
            >
              <span>Unstake gas</span>
              <strong>
                {gasCompare.ethUsd}
                <em>
                  {' '}
                  / {gasCompare.plsUsd} · ETH {gasCompare.ratioLabel} PLS
                </em>
              </strong>
            </div>
          </div>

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
                <h3>Maturity</h3>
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
                End day → 14d grace → late penalty. Don’t miss end day.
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
            {scopedSnapshots.length === 1 ? '' : 'es'} returned stakeCount 0.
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
            <h2>Stakes</h2>
            <button type="button" className="text-link" onClick={onGoStakes}>
              Full ledger →
            </button>
          </div>
          <div className="stake-stack">
            {flatStakes.slice(0, 6).map((row, i) => (
              <StakeCard
                key={row.key}
                row={row}
                i={i}
                costUsd={getCostBasis(costBasis, row.chain, row.stake.stakeId)}
                onSetCost={(usd) => onSetStakeCost(row.chain, row.stake.stakeId, usd)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
