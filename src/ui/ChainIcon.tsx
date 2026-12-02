import { assetUrl } from '../assetUrl'
import { EthChainIcon } from '../BrandLogo'
import type { ChainKey } from '../hex'

export function ChainIcon({ chain }: { chain: ChainKey }) {
  if (chain === 'ethereum') {
    return <EthChainIcon className="chain-icon eth" />
  }
  return <img className="chain-icon pls" src={assetUrl('brand/pls.png')} alt="" />
}
