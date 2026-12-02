import fs from 'fs'

const path = 'src/App.tsx'
let s = fs.readFileSync(path, 'utf8')

const overview = `        {view === 'overview' && (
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
`

const mining = `        {view === 'stakes' && (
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
`

const chart = `        {view === 'chart' && (
          <ChartView
            chartFamily={chartFamily}
            chartTab={chartTab}
            familyPairTabs={familyPairTabs}
            activeChart={activeChart}
            onSelectFamily={selectChartFamily}
            onSelectChart={setChartTab}
          />
        )}
`

const addresses = `        {view === 'addresses' && (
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
`

function replaceBlock(src, startMarker, endMarker, replacement) {
  const a = src.indexOf(startMarker)
  if (a < 0) throw new Error('missing start ' + startMarker.slice(0, 40))
  const b = src.indexOf(endMarker, a)
  if (b < 0) throw new Error('missing end after ' + startMarker.slice(0, 40))
  // endMarker is the start of the NEXT block; keep it
  return src.slice(0, a) + replacement + src.slice(b)
}

s = replaceBlock(s, "        {view === 'overview' && (", "        {view === 'stakes' && (", overview)
s = replaceBlock(s, "        {view === 'stakes' && (", "        {view === 'chart' && (", mining)
s = replaceBlock(s, "        {view === 'chart' && (", "        {view === 'addresses' && (", chart)
s = replaceBlock(s, "        {view === 'addresses' && (", '      </main>', addresses)

fs.writeFileSync(path, s)
console.log('wired views; bytes', s.length)
