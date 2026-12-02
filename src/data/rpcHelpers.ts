import {
  createPublicClient,
  formatUnits,
  http,
  type PublicClient,
} from 'viem'
import { mainnet } from 'viem/chains'
import {
  CHAINS,
  HEX_ADDRESS,
  HEX_READ_ABI,
  type ChainKey,
} from '../hex'
import { decodeDailyPayout } from '../hexMath'

const pulsechain = {
  id: 369,
  name: 'PulseChain',
  nativeCurrency: { name: 'Pulse', symbol: 'PLS', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.pulsechain.com'] } },
} as const

const DAILY_BATCH = 180n

function viemChain(chain: ChainKey) {
  return chain === 'ethereum' ? mainnet : pulsechain
}

async function clientFor(chain: ChainKey) {
  const config = CHAINS[chain]
  let lastError: unknown
  for (const url of config.rpcUrls) {
    try {
      const client = createPublicClient({
        chain: viemChain(chain),
        transport: http(url, { timeout: 18_000, retryCount: 0 }),
      })
      const id = await client.getChainId()
      if (id !== config.chainId) throw new Error(`Wrong chain id from ${url}`)
      return { client, url }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`No working RPC for ${config.label}`)
}

function money(n: number | null, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: digits })
}

function fmtHex(hearts: bigint): string {
  return formatUnits(hearts, 8)
}

async function accruedPayout(
  client: PublicClient,
  shares: bigint,
  lockedDay: bigint,
  stakedDays: bigint,
  currentDay: bigint,
): Promise<bigint> {
  const endDay = lockedDay + stakedDays
  const rangeEnd = currentDay < endDay ? currentDay : endDay
  if (rangeEnd <= lockedDay) return 0n
  let total = 0n
  for (let start = lockedDay; start < rangeEnd; start += DAILY_BATCH) {
    const stop = start + DAILY_BATCH > rangeEnd ? rangeEnd : start + DAILY_BATCH
    const packed = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'dailyDataRange',
      args: [start, stop],
    })
    for (const day of packed) total += decodeDailyPayout(day, shares)
  }
  return total
}

export { viemChain, clientFor, money, fmtHex, accruedPayout }
