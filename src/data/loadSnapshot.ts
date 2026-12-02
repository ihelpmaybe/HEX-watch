import { type Address } from 'viem'
import { HEX_ADDRESS, HEX_READ_ABI, type ChainKey } from '../hex'
import { loadQuotes, type QuoteSet } from '../quotes'
import type { GasBoard } from '../gasBoard'
import type { AddressSnapshot, StakeRow } from './localStore'
import { fmtHex, withRpcFailover } from './rpcHelpers'
import {
  loadDayMintMultiplier,
  loadHexShareRate,
  loadHsiAddresses,
  readHexStakeAt,
} from './stakeReads'
import { enrichStakeRow } from './enrichStake'

export async function loadCurrentDay(chain: ChainKey): Promise<{ day: number; rpcUsed: string }> {
  return withRpcFailover(chain, async (client, url) => {
    const currentDay = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'currentDay',
    })
    return { day: Number(currentDay), rpcUsed: url }
  })
}

export async function loadSnapshot(
  chain: ChainKey,
  address: Address,
  gasBoard: GasBoard | null = null,
  quotes?: QuoteSet,
): Promise<AddressSnapshot> {
  const q = quotes ?? (await loadQuotes(chain))

  return withRpcFailover(chain, async (client, url) => {
    const [currentDay, count, balance, hsiAddresses] = await Promise.all([
      client.readContract({
        address: HEX_ADDRESS,
        abi: HEX_READ_ABI,
        functionName: 'currentDay',
      }),
      client.readContract({
        address: HEX_ADDRESS,
        abi: HEX_READ_ABI,
        functionName: 'stakeCount',
        args: [address],
      }),
      client.readContract({
        address: HEX_ADDRESS,
        abi: HEX_READ_ABI,
        functionName: 'balanceOf',
        args: [address],
      }),
      loadHsiAddresses(client, address),
    ])

    const day = currentDay
    const stakes: StakeRow[] = []
    const seenStakeIds = new Set<number>()
    const [amrMultiplier, globalShareRate] = await Promise.all([
      loadDayMintMultiplier(client),
      loadHexShareRate(client),
    ])

    for (let index = 0; index < Number(count); index += 1) {
      const raw = await readHexStakeAt(client, address, index)
      if (!raw) continue
      seenStakeIds.add(raw.stakeId)
      stakes.push(
        await enrichStakeRow(
          client,
          day,
          q,
          chain,
          address,
          raw,
          null,
          gasBoard,
          amrMultiplier,
          globalShareRate,
        ),
      )
    }

    for (const hsi of hsiAddresses) {
      let hsiStakeCount = 0
      try {
        hsiStakeCount = Number(
          await client.readContract({
            address: HEX_ADDRESS,
            abi: HEX_READ_ABI,
            functionName: 'stakeCount',
            args: [hsi],
          }),
        )
      } catch {
        continue
      }
      for (let index = 0; index < hsiStakeCount; index += 1) {
        const raw = await readHexStakeAt(client, hsi, index)
        if (!raw || seenStakeIds.has(raw.stakeId)) continue
        seenStakeIds.add(raw.stakeId)
        stakes.push(
          await enrichStakeRow(
            client,
            day,
            q,
            chain,
            address,
            raw,
            hsi,
            gasBoard,
            amrMultiplier,
            globalShareRate,
          ),
        )
      }
    }

    return {
      chain,
      address,
      currentDay: Number(day),
      liquidHex: fmtHex(balance),
      stakes,
      hsiCount: hsiAddresses.length,
      observedAt: new Date().toISOString(),
      rpcUsed: url,
      quoteSource: q.source,
    }
  })
}
