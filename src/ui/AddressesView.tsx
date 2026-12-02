import type { FormEvent, RefObject } from 'react'
import { isDemoWatchAddress, watchlistHasDemos, type WatchedAddress } from '../data'
import type { CostBasisMap } from '../costBasis'
import { RpcPrefs } from './RpcSettings'
import { addressColor } from './labels'

type Props = {
  watchlist: WatchedAddress[]
  costBasis: CostBasisMap
  addressInput: string
  labelInput: string
  formError: string | null
  importFileRef: RefObject<HTMLInputElement | null>
  onAddressInput: (v: string) => void
  onLabelInput: (v: string) => void
  onAddAddress: (e: FormEvent) => void
  onRemoveAddress: (id: string) => void
  onLoadDemos: () => void
  onClearDemos: () => void
  onExport: () => void
  onImportFile: (file: File) => void
}

export function AddressesView({
  watchlist,
  costBasis,
  addressInput,
  labelInput,
  formError,
  importFileRef,
  onAddressInput,
  onLabelInput,
  onAddAddress,
  onRemoveAddress,
  onLoadDemos,
  onClearDemos,
  onExport,
  onImportFile,
}: Props) {
  return (
    <section className="view">
      <h1 className="line-title">
        Watchlist
        <em>Local only</em>
      </h1>
      <p className="watch-tools-hint rpc-jump-hint">
        Flaky public RPC?{' '}
        <a href="#rpc-prefs" className="text-link">
          Add your own below
        </a>
        — tried first on the next sync.
      </p>

      <form className="watch-form" onSubmit={onAddAddress}>
        <input
          value={addressInput}
          onChange={(e) => onAddressInput(e.target.value)}
          placeholder="0x…"
          aria-label="Public address"
          autoComplete="off"
          spellCheck={false}
        />
        <input
          value={labelInput}
          onChange={(e) => onLabelInput(e.target.value)}
          placeholder="Label"
          aria-label="Label"
          maxLength={64}
        />
        <button className="cta" type="submit">
          Add
        </button>
        {formError ? (
          <p className="banner error" role="alert">
            {formError}
          </p>
        ) : null}
      </form>

      <div className="watch-tools">
        {watchlistHasDemos(watchlist) ? (
          <button type="button" className="ghost" onClick={onClearDemos}>
            Clear demo data
          </button>
        ) : (
          <button type="button" className="ghost" onClick={onLoadDemos}>
            Load demo data
          </button>
        )}
        <button
          type="button"
          className="ghost"
          onClick={onExport}
          disabled={watchlist.length === 0 && Object.keys(costBasis).length === 0}
        >
          Export JSON
        </button>
        <button type="button" className="ghost" onClick={() => importFileRef.current?.click()}>
          Import JSON
        </button>
        <input
          ref={importFileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) onImportFile(file)
          }}
        />
        <span className="watch-tools-hint">Watchlist + cost basis · import replaces local data</span>
      </div>

      <ul className="watch-list">
        {watchlist.map((entry) => (
          <li key={entry.id}>
            <div>
              <strong>
                <i
                  className="addr-dot"
                  style={{ background: addressColor(entry.address) }}
                  aria-hidden="true"
                />
                {isDemoWatchAddress(entry.address) ? (
                  <span className="demo-chip" title="Sample public wallet — not yours">
                    Demo
                  </span>
                ) : null}
                {entry.label}
              </strong>
              <code>{entry.address}</code>
            </div>
            <button type="button" className="ghost" onClick={() => onRemoveAddress(entry.id)}>
              Remove
            </button>
          </li>
        ))}
      </ul>

      <RpcPrefs />
    </section>
  )
}
