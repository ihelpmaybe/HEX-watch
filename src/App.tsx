import { lazy, Suspense } from 'react'
import { BrandLogo } from './BrandLogo'
import { DonateFoot } from './DonateFoot'
import { MaturityExportPanel } from './MaturityExportPanel'
import { AddressesView } from './ui/AddressesView'
import { AppDrawer } from './ui/AppDrawer'
import { HexBackdrop, ThinkingEyebrow } from './ui/HexChrome'
import { HelpView } from './ui/HelpView'
import { MiningView } from './ui/MiningView'
import { OverviewView } from './ui/OverviewView'
import { useHexWatch } from './useHexWatch'
import './styles.css'

const ChartView = lazy(async () => {
  const mod = await import('./ui/ChartView')
  return { default: mod.ChartView }
})

export function App() {
  const {
    view,
    chain,
    setChain,
    watchlist,
    addressInput,
    setAddressInput,
    labelInput,
    setLabelInput,
    formError,
    loading,
    loadError,
    cacheSavedAt,
    filter,
    setFilter,
    addrFilter,
    setAddrFilter,
    monthFilter,
    setMonthFilter,
    calExportOpen,
    setCalExportOpen,
    sortBy,
    setSortBy,
    hexDay,
    askUpdate,
    updateReason,
    drawerOpen,
    setDrawerOpen,
    chartTab,
    setChartTab,
    chartFamily,
    importFileRef,
    costBasis,
    historyLoading,
    historyProgress,
    historyError,
    historyReady,
    chainMeta,
    gasCompare,
    activeChart,
    familyPairTabs,
    selectChartFamily,
    scopedSnapshots,
    flatStakes,
    addressOptions,
    filteredStakes,
    stats,
    setStakeCost,
    loadStakeHistory,
    openMaturityMonth,
    exportLocalBackup,
    importLocalBackup,
    addAddress,
    removeAddress,
    loadDemos,
    clearDemos,
    refresh,
    ptr,
    go,
    dismissUpdate,
    watchlistHasDemos,
    formatDayDate,
    toMaturityStake,
  } = useHexWatch()

  return (
    <div className="app">
      <HexBackdrop />

      <header className="topbar">
        <button
          type="button"
          className={`menu-btn${drawerOpen ? ' is-open' : ''}`}
          aria-label="Menu"
          aria-expanded={drawerOpen}
          aria-controls="app-drawer"
          onClick={() => setDrawerOpen(true)}
        >
          <svg className="menu-btn-hex" viewBox="0 0 44 38" aria-hidden="true">
            <defs>
              <linearGradient id="menu-hex-grad" x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#FE01FA" />
                <stop offset="32%" stopColor="#FF0F6F" />
                <stop offset="52%" stopColor="#FF3D3D" />
                <stop offset="71%" stopColor="#FF851F" />
                <stop offset="100%" stopColor="#FFDB01" />
              </linearGradient>
            </defs>
            <polygon
              className="menu-btn-face"
              points="13,3.5 31,3.5 40,19 31,34.5 13,34.5 4,19"
            />
            <g className="menu-btn-lines">
              <rect className="menu-btn-line top" x="15" y="13.5" width="14" height="2" rx="1" />
              <rect className="menu-btn-line mid" x="15" y="18" width="14" height="2" rx="1" />
              <rect className="menu-btn-line bot" x="15" y="22.5" width="14" height="2" rx="1" />
            </g>
          </svg>
        </button>

        <div className="brand-block">
          <button type="button" className="brand" onClick={() => go('overview')}>
            <BrandLogo className="brand-logo" />
            <span className="brand-title">HEX Watch</span>
          </button>
          <ThinkingEyebrow
            text={`${watchlistHasDemos(watchlist) ? 'Demo data · ' : ''}${chainMeta.label}${loading ? ' · reading…' : cacheSavedAt ? ' · local cache' : ''}`}
            thinking={loading}
          />
        </div>

        <p
          className="hex-day"
          title={
            stats.day === hexDay
              ? `Calendar HEX day ${hexDay} · ${formatDayDate(hexDay)} UTC (no RPC)`
              : `Showing chain day ${stats.day} · ${formatDayDate(stats.day)} UTC (last sync). Calendar day ${hexDay} · ${formatDayDate(hexDay)} UTC.`
          }
        >
          <span>Day</span>
          <strong>{stats.day}</strong>
        </p>
      </header>

      <div
        className={`ptr${ptr.refreshing || ptr.pull > 8 ? ' is-on' : ''}${ptr.armed ? ' is-armed' : ''}`}
        style={{ height: ptr.refreshing ? 44 : ptr.pull }}
        aria-hidden="true"
      >
        <span>{ptr.refreshing ? 'Syncing…' : ptr.armed ? 'Release to update' : 'Pull to update'}</span>
      </div>

      <AppDrawer
        open={drawerOpen}
        view={view}
        onClose={() => setDrawerOpen(false)}
        onGo={go}
      />

      <main className="main">
        {loadError && (
          <p
            className={`banner ${loadError.startsWith('Partial sync') ? 'warn' : 'error'}`}
            role={loadError.startsWith('Partial sync') ? 'status' : 'alert'}
          >
            {loadError}
          </p>
        )}

        {askUpdate && updateReason && !loading && (
          <div className="banner update-ask" role="status">
            <p>{updateReason}</p>
            <div className="empty-actions">
              <button className="cta" type="button" onClick={() => void refresh()} disabled={loading}>
                Update from chain
              </button>
              <button type="button" className="text-link" onClick={dismissUpdate}>
                Not now
              </button>
            </div>
          </div>
        )}

        {view === 'overview' && (
          <OverviewView
            watchlist={watchlist}
            scopedSnapshots={scopedSnapshots}
            flatStakes={flatStakes}
            chain={chain}
            chainLabel={chainMeta.label}
            loading={loading}
            stats={stats}
            gasCompare={gasCompare}
            costBasis={costBasis}
            onClearDemos={clearDemos}
            onLoadDemos={loadDemos}
            onGoAddresses={() => go('addresses')}
            onGoStakes={() => go('stakes')}
            onRefresh={() => void refresh()}
            onOpenCalendar={() => setCalExportOpen(true)}
            onOpenMaturityMonth={openMaturityMonth}
            onSetStakeCost={setStakeCost}
          />
        )}
        {view === 'stakes' && (
          <MiningView
            chain={chain}
            filter={filter}
            addrFilter={addrFilter}
            sortBy={sortBy}
            monthFilter={monthFilter}
            chainLabel={chainMeta.label}
            flatStakes={flatStakes}
            filteredStakes={filteredStakes}
            addressOptions={addressOptions}
            maturity={stats.maturity}
            costBasis={costBasis}
            historyLoading={historyLoading}
            historyReady={historyReady}
            historyProgress={historyProgress}
            historyError={historyError}
            watchlistEmpty={watchlist.length === 0}
            onSetChain={setChain}
            onSetFilter={setFilter}
            onSetAddrFilter={setAddrFilter}
            onSetSortBy={setSortBy}
            onClearMonthFilter={() => setMonthFilter(null)}
            onLoadHistory={(force) => void loadStakeHistory(force)}
            onSetStakeCost={setStakeCost}
          />
        )}
        {view === 'chart' && (
          <Suspense fallback={<p className="empty-inline">Loading chart…</p>}>
            <ChartView
              chartFamily={chartFamily}
              chartTab={chartTab}
              familyPairTabs={familyPairTabs}
              activeChart={activeChart}
              onSelectFamily={selectChartFamily}
              onSelectChart={setChartTab}
            />
          </Suspense>
        )}
        {view === 'addresses' && (
          <AddressesView
            watchlist={watchlist}
            costBasis={costBasis}
            addressInput={addressInput}
            labelInput={labelInput}
            formError={formError}
            importFileRef={importFileRef}
            onAddressInput={setAddressInput}
            onLabelInput={setLabelInput}
            onAddAddress={addAddress}
            onRemoveAddress={removeAddress}
            onLoadDemos={loadDemos}
            onClearDemos={clearDemos}
            onExport={exportLocalBackup}
            onImportFile={(file) => void importLocalBackup(file)}
          />
        )}
        {view === 'help' && <HelpView />}
      </main>
      <MaturityExportPanel
        open={calExportOpen}
        stakes={flatStakes.map(toMaturityStake)}
        onClose={() => setCalExportOpen(false)}
      />
      <DonateFoot />
    </div>
  )
}
