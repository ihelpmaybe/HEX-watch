import { useState, type FormEvent } from 'react'
import { CHAINS, type ChainKey } from '../hex'
import { addCustomRpc, customRpcUrls, removeCustomRpc, rpcUrlsFor } from '../rpcPrefs'

export function RpcPrefs() {
  const [lists, setLists] = useState(() => ({
    ethereum: customRpcUrls('ethereum'),
    pulsechain: customRpcUrls('pulsechain'),
  }))
  const [draft, setDraft] = useState<Record<ChainKey, string>>({
    ethereum: '',
    pulsechain: '',
  })
  const [error, setError] = useState<string | null>(null)

  function refresh() {
    setLists({
      ethereum: customRpcUrls('ethereum'),
      pulsechain: customRpcUrls('pulsechain'),
    })
  }

  function onAdd(chain: ChainKey, event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      addCustomRpc(chain, draft[chain])
      setDraft((prev) => ({ ...prev, [chain]: '' }))
      refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that RPC.')
    }
  }

  function onRemove(chain: ChainKey, url: string) {
    removeCustomRpc(chain, url)
    refresh()
  }

  return (
    <section id="rpc-prefs" className="rpc-prefs" aria-label="RPC endpoints">
      <h2 className="line-title">
        Custom RPCs
        <em>Yours first</em>
      </h2>
      <p className="rpc-hint">
        Saved in this browser. Tried first on the next chain update. Public RPCs stay as backup.
        Reads only — no wallet.
      </p>
      {error ? (
        <p className="banner error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="rpc-grid">
        {(['pulsechain', 'ethereum'] as const).map((chain) => {
          const builtins = rpcUrlsFor(chain).filter((url) => !lists[chain].includes(url))
          return (
            <div key={chain} className="rpc-card">
              <h3>{CHAINS[chain].label}</h3>
              <form className="rpc-form" onSubmit={(event) => onAdd(chain, event)}>
                <input
                  value={draft[chain]}
                  onChange={(event) => setDraft((prev) => ({ ...prev, [chain]: event.target.value }))}
                  placeholder="https://…"
                  aria-label={`${CHAINS[chain].label} RPC URL`}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button className="cta" type="submit">
                  Add
                </button>
              </form>
              {lists[chain].length > 0 ? (
                <ul className="rpc-list">
                  {lists[chain].map((url) => (
                    <li key={url}>
                      <code>{url}</code>
                      <button type="button" className="ghost" onClick={() => onRemove(chain, url)}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rpc-empty">No extra RPC yet.</p>
              )}
              <p className="rpc-backup">Backup: {builtins.map((url) => new URL(url).host).join(' · ')}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
