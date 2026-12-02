import { useMemo, useState } from 'react'
import { isActionStake } from '../actionLane'
import { getCostBasis, type CostBasisMap } from '../costBasis'
import type { StakeRow } from '../data'
import { assetUrl } from '../assetUrl'
import { EthChainIcon } from '../BrandLogo'
import type { MaturityBucket } from '../maturityCalendar'
import type { FlatStake, SortKey } from './types'
import { StakeCard } from './StakeCard'

type Filter = 'all' | StakeRow['status']

type Props = {
  chain: 'all' | 'ethereum' | 'pulsechain'
  filter: Filter
  addrFilter: 'all' | string
  sortBy: SortKey
  monthFilter: string | null
  chainLabel: string
  flatStakes: FlatStake[]
  filteredStakes: FlatStake[]
  addressOptions: { address: string; label: string }[]
  maturity: MaturityBucket[]
  costBasis: CostBasisMap
  historyLoading: boolean
  historyReady: boolean
  historyProgress: string | null
  historyError: string | null
  watchlistEmpty: boolean
  onSetChain: (id: 'all' | 'ethereum' | 'pulsechain') => void
  onSetFilter: (id: Filter) => void
  onSetAddrFilter: (v: 'all' | string) => void
  onSetSortBy: (v: SortKey) => void
  onClearMonthFilter: () => void
  onLoadHistory: (force: boolean) => void
  onSetStakeCost: (chain: FlatStake['chain'], stakeId: number, usd: number | null) => void
}

export function MiningView({
  chain,
  filter,
  addrFilter,
  sortBy,
  monthFilter,
  chainLabel,
  flatStakes,
  filteredStakes,
  addressOptions,
  maturity,
  costBasis,
  historyLoading,
  historyReady,
  historyProgress,
  historyError,
  watchlistEmpty,
  onSetChain,
  onSetFilter,
  onSetAddrFilter,
  onSetSortBy,
  onClearMonthFilter,
  onLoadHistory,
  onSetStakeCost,
}: Props) {
  const [actionOnly, setActionOnly] = useState(false)
  const actionCount = useMemo(
    () => flatStakes.filter(isActionStake).length,
    [flatStakes],
  )
  const shown = useMemo(() => {
    if (!actionOnly || filter !== 'all') return filteredStakes
    return filteredStakes.filter(isActionStake)
  }, [actionOnly, filter, filteredStakes])

  return (
    <section className="view mining-view">
      <div className="tab-bar" role="tablist" aria-label="Network">
        {(
          [
            ['all', 'All'],
            ['ethereum', 'ETH'],
            ['pulsechain', 'PLS'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={chain === id}
            className={chain === id ? 'active' : ''}
            onClick={() => onSetChain(id)}
          >
            {id === 'ethereum' ? <EthChainIcon className="chain-icon eth" /> : null}
            {id === 'pulsechain' ? (
              <img className="chain-icon pls" src={assetUrl('brand/pls.png')} alt="" />
            ) : null}
            {label}
          </button>
        ))}
      </div>
      <div className="tab-bar tab-bar-status" role="tablist" aria-label="Status">
        {(['all', 'active', 'mature', 'late', 'ended'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id && !actionOnly}
            className={filter === id && !actionOnly ? 'active' : ''}
            onClick={() => {
              setActionOnly(false)
              onSetFilter(id)
            }}
          >
            {id === 'all' ? 'All' : id}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={actionOnly}
          className={actionOnly ? 'active' : ''}
          onClick={() => {
            setActionOnly(true)
            onSetFilter('all')
          }}
        >
          Needs action{actionCount ? ` (${actionCount})` : ''}
        </button>
      </div>
      <div className="ledger-tools">
        <label>
          Wallet
          <select
            value={addrFilter}
            onChange={(e) => onSetAddrFilter(e.target.value as 'all' | string)}
          >
            <option value="all">All wallets</option>
            {addressOptions.map((opt) => (
              <option key={opt.address} value={opt.address.toLowerCase()}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select value={sortBy} onChange={(e) => onSetSortBy(e.target.value as SortKey)}>
            <option value="soonest">Soonest</option>
            <option value="size">Size</option>
            <option value="start">Start</option>
            <option value="end">End</option>
          </select>
        </label>
      </div>
      <p className="mining-tool-hint">
        Cost basis: tap <strong>Set USD</strong> on a stake card for PnL.
        {filter !== 'ended' && !historyReady ? (
          <>
            {' '}
            Past ends:{' '}
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setActionOnly(false)
                onSetFilter('ended')
              }}
            >
              Ended → Load history
            </button>
            .
          </>
        ) : null}
      </p>

      {monthFilter ? (
        <div className="filter-chip-row" role="status">
          <span>Maturity {maturity.find((b) => b.key === monthFilter)?.label ?? monthFilter}</span>
          <button type="button" className="text-link" onClick={onClearMonthFilter}>
            Clear
          </button>
        </div>
      ) : null}

      {filter === 'ended' ? (
        <div className="history-bar" role="status">
          <p>
            {historyLoading
              ? (historyProgress ?? 'Fetching ended stakes…')
              : historyReady
                ? `${filteredStakes.length} ended stake${
                    filteredStakes.length === 1 ? '' : 's'
                  } (from explorer logs + live)`
                : 'Ended stakes load from explorer StakeEnd logs (not stakeLists).'}
          </p>
          <div className="history-bar-actions">
            <button
              type="button"
              className="ghost"
              disabled={historyLoading || watchlistEmpty}
              onClick={() => onLoadHistory(true)}
            >
              {historyLoading ? 'Loading…' : historyReady ? 'Refresh history' : 'Load history'}
            </button>
          </div>
        </div>
      ) : null}

      {historyError && filter === 'ended' ? (
        <p className="banner error" role="alert">
          {historyError}
        </p>
      ) : null}

      {shown.length === 0 ? (
        <p className="empty-inline">
          {historyLoading
            ? 'Loading ended stakes…'
            : filter === 'ended' && !historyReady
              ? 'Load history to fetch StakeEnd logs for watched addresses.'
              : actionOnly && actionCount === 0
                ? 'Nothing in late or grace right now.'
                : flatStakes.length === 0
                  ? `No stakes on ${chainLabel}.`
                  : 'No stakes match these filters.'}
        </p>
      ) : (
        <div className="stake-stack">
          {shown.map((row, i) => (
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
    </section>
  )
}
