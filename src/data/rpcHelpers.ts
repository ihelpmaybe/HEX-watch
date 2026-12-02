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
import { rpcUrlsFor } from '../rpcPrefs'
import { decodeDailyPayout } from '../hexMath'

const pulsechain = {
  id: 369,
  name: 'PulseChain',
  nativeCurrency: { name: 'Pulse', symbol: 'PLS', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.pulsechain.com'] } },
} as const

const DAILY_BATCH = 180n
const RPC_TIMEOUT_MS = 22_000

function viemChain(chain: ChainKey) {
  return chain === 'ethereum' ? mainnet : pulsechain
}

export function isRetryableRpcError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error)
  return /took too long|timeout|timed out|unreachable|failed to fetch|http request failed|network|ECONNRESET|ETIMEDOUT|429|503|502|504|abort/i.test(
    raw,
  )
}

async function clientFor(
  chain: ChainKey,
  opts?: { skip?: ReadonlySet<string> },
): Promise<{ client: PublicClient; url: string }> {
  const config = CHAINS[chain]
  const urls = rpcUrlsFor(chain)
  let lastError: unknown
  for (const url of urls) {
    if (opts?.skip?.has(url)) continue
    try {
      const client = createPublicClient({
        chain: viemChain(chain),
        transport: http(url, { timeout: RPC_TIMEOUT_MS, retryCount: 0 }),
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

/** Run a chain read; on timeout/unreachable, skip that RPC and try the next. */
async function withRpcFailover<T>(
  chain: ChainKey,
  run: (client: PublicClient, url: string) => Promise<T>,
): Promise<T> {
  const skip = new Set<string>()
  let lastError: unknown
  const urls = rpcUrlsFor(chain)
  const max = Math.max(1, urls.length)
  for (let i = 0; i < max; i += 1) {
    let url = ''
    try {
      const hit = await clientFor(chain, { skip })
      url = hit.url
      return await run(hit.client, hit.url)
    } catch (error) {
      lastError = error
      if (url) skip.add(url)
      if (!isRetryableRpcError(error) || skip.size >= urls.length) {
        throw error
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`No working RPC for ${CHAINS[chain].label}`)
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

export { viemChain, clientFor, withRpcFailover, money, fmtHex, accruedPayout }
