import fs from 'fs'

const path = 'src/App.tsx'
let s = fs.readFileSync(path, 'utf8')
const marker = "type View = 'overview'"
const start = s.indexOf(marker)
const app = s.indexOf('export function App()')
if (start < 0 || app < 0) {
  console.error('markers missing', start, app)
  process.exit(1)
}
const body = s.slice(app)

const imports = `import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  getCostBasis,
  loadCostBasis,
  replaceCostBasis,
  setCostBasisEntry,
  type CostBasisMap,
} from './costBasis'
import { buildLocalBackup, parseLocalBackup } from './backup'
import {
  BOTH_CHAINS,
  cacheIsStale,
  clearDemoWatchlist,
  installDemoWatchlist,
  loadSnapshot,
  missingWatchlistSnapshotsBoth,
  normalizeAddress,
  pruneCachedSnapshotsBoth,
  saveCachedSnapshots,
  saveWatchlist,
  seedSampleWatchlist,
  watchlistHasDemos,
  type AddressSnapshot,
  type StakeRow,
  type WatchedAddress,
} from './data'
import { formatGasCompare, loadGasBoard, loadGasHistory, type GasBoard } from './gasBoard'
import { loadQuotesBoth } from './quotes'
import { CHAINS, type ChainKey } from './hex'
import { deriveStatus, estimateHexDay, formatDayDate, servedDays } from './hexMath'
import {
  DEFAULT_HEX_CHART_ID,
  chartsByFamily,
  hexChartById,
  type ChartFamily,
} from './pairTrades'
import { DonateFoot } from './DonateFoot'
import {
  loadTshareBoth,
  sharesToTshares,
  type TshareSnap,
} from './tshare'
import { BrandLogo } from './BrandLogo'
import {
  loadEndedHistoryForWatchlist,
  loadHistoryCache,
  type HistoryProgress,
} from './stakeHistory'
import { usePullToRefresh } from './usePullToRefresh'
import {
  buildMaturityCalendar,
  maturityMonthKey,
} from './maturityCalendar'
import { MaturityExportPanel } from './MaturityExportPanel'
import { AddressesView } from './ui/AddressesView'
import { ChartView } from './ui/ChartView'
import { HexBackdrop, ThinkingEyebrow } from './ui/HexChrome'
import { MiningView } from './ui/MiningView'
import { OverviewView } from './ui/OverviewView'
import {
  hdrnWorthMinting,
  parseMoney,
  shortSyncError,
  toMaturityStake,
} from './ui/format'
import { addressColor, hasCustomLabel, walletDisplayName } from './ui/labels'
import { hashForView, viewFromHash, type FlatStake, type SortKey, type View } from './ui/types'
import './styles.css'

`

fs.writeFileSync(path, imports + body)
console.log('stripped helpers; bytes', (imports + body).length)
