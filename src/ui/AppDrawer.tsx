import { useState } from 'react'
import {
  fetchRemoteVersion,
  isNewerBuild,
  localAppBuild,
  reloadForUpdate,
} from '../appUpdate'
import { BrandLogo } from '../BrandLogo'
import type { View } from './types'

const NAV: { id: View; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'stakes', label: 'Mining' },
  { id: 'chart', label: 'Chart' },
  { id: 'addresses', label: 'Addresses · RPCs' },
  { id: 'help', label: 'Help' },
]

export function AppDrawer({
  open,
  view,
  onClose,
  onGo,
}: {
  open: boolean
  view: View
  onClose: () => void
  onGo: (view: View) => void
}) {
  const [updateNote, setUpdateNote] = useState<string | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)

  async function checkAppUpdate() {
    setUpdateBusy(true)
    setUpdateNote(null)
    setUpdateReady(false)
    try {
      const remote = await fetchRemoteVersion()
      const local = localAppBuild()
      if (isNewerBuild(remote.build, local)) {
        setUpdateReady(true)
        setUpdateNote('Newer build ready. Reload to receive it?')
      } else {
        setUpdateNote(`You're on the latest (${local}).`)
      }
    } catch (error) {
      setUpdateNote(error instanceof Error ? error.message : 'Check failed.')
    } finally {
      setUpdateBusy(false)
    }
  }

  const tab = open ? undefined : -1

  return (
    <div
      className={`drawer-root${open ? ' is-open' : ''}`}
      aria-hidden={!open}
      {...(!open ? ({ inert: '' } as Record<string, string>) : null)}
    >
      <button
        type="button"
        className="drawer-scrim"
        tabIndex={open ? 0 : -1}
        aria-label="Close menu"
        onClick={onClose}
      />
      <aside id="app-drawer" className="drawer" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer-head">
          <p className="drawer-brand">
            <BrandLogo className="brand-logo" />
            <span className="brand-title">HEX Watch</span>
          </p>
          <button type="button" className="ghost drawer-close" tabIndex={tab} onClick={onClose}>
            Close
          </button>
        </div>

        <nav className="drawer-nav" aria-label="Primary">
          {NAV.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={view === id ? 'active' : ''}
              tabIndex={tab}
              onClick={() => onGo(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <nav className="drawer-links" aria-label="App update">
          <p className="eyebrow">App</p>
          <p className="drawer-version" title="Build id for this page">
            Version {localAppBuild()}
          </p>
          <button
            type="button"
            className="ghost"
            tabIndex={tab}
            disabled={updateBusy}
            onClick={() => void checkAppUpdate()}
          >
            {updateBusy ? 'Checking…' : 'Check for update'}
          </button>
          {updateNote ? <p className="drawer-update-note">{updateNote}</p> : null}
          {updateReady ? (
            <button type="button" className="ghost" tabIndex={tab} onClick={reloadForUpdate}>
              Reload update
            </button>
          ) : null}
        </nav>

        <nav className="drawer-links" aria-label="HEX, PulseX, and Richard Heart">
          <p className="eyebrow">HEX tools</p>
          <a href="https://ihelpmaybe.github.io/pulse-hex-daily/" target="_blank" rel="noreferrer" tabIndex={tab}>
            HEX Daily Stats
          </a>
          <a href="https://ihelpmaybe.github.io/HSI-watch/" target="_blank" rel="noreferrer" tabIndex={tab}>
            HSI Watch
          </a>
          <p className="eyebrow">Stake / swap</p>
          <a href="https://go.hex.com/" target="_blank" rel="noreferrer" tabIndex={tab}>
            go.HEX
          </a>
          <a href="https://hex.com/" target="_blank" rel="noreferrer" tabIndex={tab}>
            HEX.COM
          </a>
          <a href="https://pulsex.com/" target="_blank" rel="noreferrer" tabIndex={tab}>
            PulseX
          </a>
          <p className="eyebrow">Richard Heart</p>
          <a href="https://x.com/RichardHeartWin" target="_blank" rel="noreferrer" tabIndex={tab}>
            X · @RichardHeartWin
          </a>
          <a
            href="https://www.youtube.com/channel/UCta3TYFhzfpPvOtKBDifYJA/videos"
            target="_blank"
            rel="noreferrer"
            tabIndex={tab}
          >
            YouTube · Videos
          </a>
          <a
            href="https://www.youtube.com/channel/UCta3TYFhzfpPvOtKBDifYJA/streams"
            target="_blank"
            rel="noreferrer"
            tabIndex={tab}
          >
            YouTube · Live
          </a>
        </nav>
      </aside>
    </div>
  )
}
