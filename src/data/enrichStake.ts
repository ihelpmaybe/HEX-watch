import {
  encodeFunctionData,
  formatEther,
  formatUnits,
  type Address,
  type PublicClient,
} from 'viem'
import { COM_DECIMALS, HEX_ADDRESS, HEX_READ_ABI, type ChainKey } from '../hex'
import {
  annualizedPct,
  deriveStatus,
  estimateEarlyPenalty,
  estimateLatePenalty,
  formatDayDate,
  servedDays,
  type StakeStatus,
} from '../hexMath'
import type { QuoteSet } from '../quotes'
import { formatGasCompare, type GasBoard } from '../gasBoard'
import type { StakeRow } from './localStore'
import { accruedPayout, fmtHex, money } from './rpcHelpers'
import {
  calcHdrnPayout,
  fmtCom,
  fmtHdrn,
  loadComClaimable,
  loadHdrnShareState,
} from './stakeReads'

async function enrichStakeRow(
  client: PublicClient,
  day: bigint,
  quotes: QuoteSet,
  chain: ChainKey,
  gasOwner: Address,
  raw: {
    stakeId: number
    stakedHearts: bigint
    stakeShares: bigint
    lockedDay: bigint
    stakedDays: bigint
    unlockedDay: bigint
    isAutoStake: boolean
    index: number
  },
  hsi: Address | null,
  gasBoard: GasBoard | null,
  amrMultiplier = 0,
  globalShareRate = 0n,
): Promise<StakeRow> {
  const { lockedDay: locked, stakedDays: days, unlockedDay: unlocked, stakedHearts, stakeShares } = raw
  const status = deriveStatus(day, locked, days, unlocked)
  const endDay = locked + days
  const served = servedDays(day, locked, days)
  const progressPct = days === 0n ? 0 : Math.min(100, Math.round((Number(served) / Number(days)) * 100))
  const payout = await accruedPayout(client, stakeShares, locked, days, day)
  const currentHearts = stakedHearts + payout
  const pen = penaltyCopy(status, day, locked, days, payout, stakedHearts)
  const apy = annualizedPct(stakedHearts, payout, served)
  const hexUsd = quotes.hexUsd
  const hexEth = quotes.hexEth
  const hexPls =
    quotes.hexPls ??
    (quotes.hexUsd != null && quotes.plsUsd != null && quotes.plsUsd > 0
      ? quotes.hexUsd / quotes.plsUsd
      : null)
  const startHex = Number(formatUnits(stakedHearts, 8))
  const nowHex = Number(formatUnits(currentHearts, 8))
  const compare = formatGasCompare(gasBoard)
  const gas = hsi
    ? {
        gasNative: '—',
        gasUsd: '—',
        gasNote: 'HSI · end through Hedron HSIM',
      }
    : await estimateEndGas(client, gasOwner, raw.index, raw.stakeId, quotes, chain, gasBoard)

  const shareState = await loadHdrnShareState(client, raw.stakeId, hsi)
  const mintDays = Math.max(0, Number(served) - shareState.mintedDays)
  const amr = shareState.isLoaned ? 0 : amrMultiplier
  const hdrnRaw = shareState.isLoaned
    ? 0n
    : calcHdrnPayout(stakeShares, mintDays, shareState.launchBonus, amr)
  const hdrnNum = Number(formatUnits(hdrnRaw, 9))

  const com = await loadComClaimable(client, day, globalShareRate, raw, hsi)
  const comNum = Number(formatUnits(com.amount, COM_DECIMALS))

  return {
    index: raw.index,
    stakeId: raw.stakeId,
    stakedHearts: stakedHearts.toString(),
    stakedHex: fmtHex(stakedHearts),
    shares: stakeShares.toString(),
    lockedDay: Number(locked),
    stakedDays: Number(days),
    unlockedDay: Number(unlocked),
    isAutoStake: raw.isAutoStake,
    status,
    progressPct,
    startDate: formatDayDate(Number(locked)),
    endDate: formatDayDate(Number(endDay)),
    graceEndDate: formatDayDate(Number(endDay + 14n)),
    payoutHex: fmtHex(payout),
    currentHex: fmtHex(currentHearts),
    startUsd: money(hexUsd != null ? startHex * hexUsd : null),
    currentUsd: money(hexUsd != null ? nowHex * hexUsd : null),
    startEth:
      hexEth != null
        ? `${(startHex * hexEth).toLocaleString(undefined, { maximumFractionDigits: 6 })} ETH`
        : '—',
    currentEth:
      chain === 'ethereum' && hexEth != null
        ? `${(nowHex * hexEth).toLocaleString(undefined, { maximumFractionDigits: 6 })} ETH`
        : '—',
    currentPls:
      chain === 'pulsechain' && hexPls != null
        ? `${(nowHex * hexPls).toLocaleString(undefined, { maximumFractionDigits: 0 })} PLS`
        : '—',
    apy: apy == null ? '—' : `${apy.toFixed(1)}%`,
    penaltyHex: fmtHex(pen.penalty),
    ifEndedHex: fmtHex(pen.ifEnded),
    hsi,
    hdrnClaimable: shareState.isLoaned ? '0' : fmtHdrn(hdrnRaw),
    hdrnClaimableUsd: money(
      !shareState.isLoaned && quotes.hdrnUsd != null && Number.isFinite(hdrnNum)
        ? hdrnNum * quotes.hdrnUsd
        : null,
    ),
    hdrnMintedDays: shareState.mintedDays,
    hdrnLaunchBonus: shareState.launchBonus,
    hdrnLoaned: shareState.isLoaned,
    comClaimable: fmtCom(com.amount),
    comClaimableUsd: money(
      com.amount > 0n && quotes.comUsd != null && Number.isFinite(comNum)
        ? comNum * quotes.comUsd
        : null,
    ),
    comClaimKind: com.kind,
    gasNative: gas.gasNative,
    gasUsd: gas.gasUsd,
    gasNote: gas.gasNote,
    gasEthUsd: compare.ethUsd,
    gasPlsUsd: compare.plsUsd,
    gasPremium: compare.premiumLabel,
  }
}

async function estimateEndGas(
  client: PublicClient,
  owner: Address,
  index: number,
  stakeId: number,
  quotes: QuoteSet,
  chain: ChainKey,
  gasBoard: GasBoard | null,
): Promise<{ gasNative: string; gasUsd: string; gasNote: string }> {
  const data = encodeFunctionData({
    abi: HEX_READ_ABI,
    functionName: 'stakeEnd',
    args: [BigInt(index), stakeId],
  })
  let gas = 140_000n
  try {
    gas = await client.estimateGas({
      account: owner,
      to: HEX_ADDRESS,
      data,
    })
  } catch {
    /* typical stakeEnd weight */
  }

  let gasPrice: bigint | null = null
  try {
    gasPrice = await client.getGasPrice()
  } catch {
    const gwei = chain === 'ethereum' ? gasBoard?.ethGwei : gasBoard?.plsGwei
    if (gwei != null && Number.isFinite(gwei) && gwei > 0) {
      gasPrice = BigInt(Math.round(gwei * 1e9))
    }
  }
  if (gasPrice == null) {
    return {
      gasNative: '—',
      gasUsd: '—',
      gasNote: 'gas price unavailable · try refresh',
    }
  }

  const wei = gas * gasPrice
  const native = Number(formatEther(wei))
  if (chain === 'ethereum') {
    return {
      gasNative: `${native.toLocaleString(undefined, { maximumFractionDigits: 5 })} ETH`,
      gasUsd: money(quotes.ethUsd != null ? native * quotes.ethUsd : null),
      gasNote: `est. ${gas.toString()} gas · if you end today`,
    }
  }
  return {
    gasNative: `${native.toLocaleString(undefined, { maximumFractionDigits: 2 })} PLS`,
    gasUsd: money(quotes.plsUsd != null ? native * quotes.plsUsd : null),
    gasNote: `est. ${gas.toString()} gas · if you end today`,
  }
}

function penaltyCopy(
  status: StakeStatus,
  currentDay: bigint,
  lockedDay: bigint,
  stakedDays: bigint,
  payout: bigint,
  principal: bigint,
): { penalty: bigint; ifEnded: bigint } {
  const served = servedDays(currentDay, lockedDay, stakedDays)
  const raw = principal + payout
  if (status === 'active' || status === 'scheduled') {
    const penalty = estimateEarlyPenalty(principal, payout, stakedDays, served)
    const capped = penalty > raw ? raw : penalty
    return {
      penalty: capped,
      ifEnded: raw - capped,
    }
  }
  if (status === 'mature') {
    return {
      penalty: 0n,
      ifEnded: raw,
    }
  }
  if (status === 'late') {
    const penalty = estimateLatePenalty(raw, currentDay, lockedDay, stakedDays)
    return {
      penalty,
      ifEnded: raw - penalty,
    }
  }
  return { penalty: 0n, ifEnded: raw }
}

export { enrichStakeRow, estimateEndGas, penaltyCopy }
