import {
  formatUnits,
  getAddress,
  type Address,
  type PublicClient,
} from 'viem'
import {
  COM_ADDRESS,
  COM_DECIMALS,
  COM_READ_ABI,
  HDRN_ADDRESS,
  HDRN_READ_ABI,
  HEX_ADDRESS,
  HEX_READ_ABI,
  HSI_ABI,
  HSIM_ABI,
  HSIM_ADDRESS,
} from '../hex'

async function loadHsiAddresses(client: PublicClient, owner: Address): Promise<Address[]> {
  const found = new Set<string>()
  try {
    const count = await client.readContract({
      address: HSIM_ADDRESS,
      abi: HSIM_ABI,
      functionName: 'hsiCount',
      args: [owner],
    })
    for (let i = 0; i < Number(count); i += 1) {
      const hsi = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'hsiLists',
        args: [owner, BigInt(i)],
      })
      found.add(getAddress(hsi))
    }
  } catch {
    /* HSIM unavailable on this RPC */
  }
  try {
    const nftBal = await client.readContract({
      address: HSIM_ADDRESS,
      abi: HSIM_ABI,
      functionName: 'balanceOf',
      args: [owner],
    })
    for (let i = 0; i < Number(nftBal); i += 1) {
      const tokenId = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'tokenOfOwnerByIndex',
        args: [owner, BigInt(i)],
      })
      const hsi = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'hsiToken',
        args: [tokenId],
      })
      found.add(getAddress(hsi))
    }
  } catch {
    /* tokenized enumeration optional */
  }
  return [...found] as Address[]
}

async function readHexStakeAt(
  client: PublicClient,
  staker: Address,
  index: number,
): Promise<{
  stakeId: number
  stakedHearts: bigint
  stakeShares: bigint
  lockedDay: bigint
  stakedDays: bigint
  unlockedDay: bigint
  isAutoStake: boolean
  index: number
} | null> {
  try {
    const row = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'stakeLists',
      args: [staker, BigInt(index)],
    })
    const [stakeIdRaw, stakedHearts, stakeShares, lockedDayRaw, stakedDaysRaw, unlockedDayRaw, isAutoStake] =
      row
    return {
      stakeId: Number(stakeIdRaw),
      stakedHearts,
      stakeShares,
      lockedDay: BigInt(lockedDayRaw),
      stakedDays: BigInt(stakedDaysRaw),
      unlockedDay: BigInt(unlockedDayRaw),
      isAutoStake,
      index,
    }
  } catch {
    return null
  }
}

/** Hedron mintable HDRN ≈ shares × (served − minted), plus recorded LPB / AMR bonuses. */
function calcHdrnPayout(
  stakeShares: bigint,
  mintDays: number,
  launchBonus: number,
  dayMintMultiplier: number,
): bigint {
  if (mintDays <= 0 || stakeShares === 0n) return 0n
  let payout = stakeShares * BigInt(mintDays)
  if (launchBonus > 0) {
    payout += (payout * BigInt(launchBonus)) / 10n
  }
  if (dayMintMultiplier > 0) {
    payout += (payout * BigInt(dayMintMultiplier)) / 10n
  }
  return payout
}

async function loadHdrnShareState(
  client: PublicClient,
  stakeId: number,
  hsi: Address | null,
): Promise<{ mintedDays: number; launchBonus: number; isLoaned: boolean }> {
  if (hsi) {
    try {
      const share = await client.readContract({
        address: hsi,
        abi: HSI_ABI,
        functionName: 'share',
      })
      return {
        mintedDays: Number(share[1]),
        launchBonus: Number(share[2]),
        isLoaned: Boolean(share[7]),
      }
    } catch {
      /* fall through to Hedron shareList */
    }
  }
  try {
    const row = await client.readContract({
      address: HDRN_ADDRESS,
      abi: HDRN_READ_ABI,
      functionName: 'shareList',
      args: [BigInt(stakeId)],
    })
    if (Number(row[0].stakeId) === stakeId) {
      return {
        mintedDays: Number(row[1]),
        launchBonus: Number(row[2]),
        isLoaned: Boolean(row[7]),
      }
    }
  } catch {
    /* Hedron unavailable */
  }
  return { mintedDays: 0, launchBonus: 0, isLoaned: false }
}

async function loadDayMintMultiplier(client: PublicClient): Promise<number> {
  try {
    const hdrnDay = await client.readContract({
      address: HDRN_ADDRESS,
      abi: HDRN_READ_ABI,
      functionName: 'currentDay',
    })
    const daily = await client.readContract({
      address: HDRN_ADDRESS,
      abi: HDRN_READ_ABI,
      functionName: 'dailyDataList',
      args: [hdrnDay],
    })
    return Number(daily[4])
  } catch {
    return 0
  }
}

function fmtHdrn(raw: bigint): string {
  return formatUnits(raw, 9)
}

function fmtCom(raw: bigint): string {
  return formatUnits(raw, COM_DECIMALS)
}

async function loadHexShareRate(client: PublicClient): Promise<bigint> {
  try {
    const g = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'globals',
    })
    return BigInt(g[2])
  } catch {
    return 0n
  }
}

/** Communis start/end bonus still mintable for a native HEX stake (not HSI). */
async function loadComClaimable(
  client: PublicClient,
  currentDay: bigint,
  globalShareRate: bigint,
  raw: {
    stakeId: number
    stakedHearts: bigint
    stakeShares: bigint
    lockedDay: bigint
    stakedDays: bigint
    unlockedDay: bigint
  },
  hsi: Address | null,
): Promise<{ amount: bigint; kind: 'start' | 'end' | null }> {
  if (hsi || globalShareRate === 0n) return { amount: 0n, kind: null }
  const stakedDays = Number(raw.stakedDays)
  const shares = raw.stakeShares
  if (stakedDays <= 179 || shares <= 9999n) return { amount: 0n, kind: null }

  try {
    const [startMinted, endMinted] = await Promise.all([
      client.readContract({
        address: COM_ADDRESS,
        abi: COM_READ_ABI,
        functionName: 'stakeIdStartBonusPayout',
        args: [BigInt(raw.stakeId)],
      }),
      client.readContract({
        address: COM_ADDRESS,
        abi: COM_READ_ABI,
        functionName: 'stakeIdEndBonusPayout',
        args: [BigInt(raw.stakeId)],
      }),
    ])

    const day = Number(currentDay)
    const locked = Number(raw.lockedDay)
    const due = locked + stakedDays
    const eligibleStart =
      startMinted === 0n && endMinted === 0n && day >= locked
    const eligibleEnd =
      endMinted === 0n && stakedDays > 364 && day >= due && day <= due + 37

    if (!eligibleStart && !eligibleEnd) return { amount: 0n, kind: null }

    const pr = await client.readContract({
      address: COM_ADDRESS,
      abi: COM_READ_ABI,
      functionName: 'getPayout',
      args: [
        {
          stakeID: BigInt(raw.stakeId),
          stakedHearts: raw.stakedHearts,
          stakeShares: raw.stakeShares,
          lockedDay: raw.lockedDay,
          stakedDays: raw.stakedDays,
          unlockedDay: raw.unlockedDay,
        },
      ],
    })

    if (eligibleStart) {
      const payout = await client.readContract({
        address: COM_ADDRESS,
        abi: COM_READ_ABI,
        functionName: 'getStartBonusPayout',
        args: [
          raw.stakedDays,
          raw.lockedDay,
          pr.maxPayout,
          pr.stakesOriginalShareRate,
          currentDay,
          globalShareRate,
          false,
        ],
      })
      return { amount: payout > 0n ? payout : 0n, kind: payout > 0n ? 'start' : null }
    }

    const endPayout = pr.maxPayout > startMinted ? pr.maxPayout - startMinted : 0n
    return { amount: endPayout, kind: endPayout > 0n ? 'end' : null }
  } catch {
    return { amount: 0n, kind: null }
  }
}

export {
  loadHsiAddresses,
  readHexStakeAt,
  calcHdrnPayout,
  loadHdrnShareState,
  loadDayMintMultiplier,
  fmtHdrn,
  fmtCom,
  loadHexShareRate,
  loadComClaimable,
}
