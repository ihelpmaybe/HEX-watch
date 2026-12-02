import { useEffect, useState } from 'react'
import {
  dismissAskForToday,
  fetchRemoteVersion,
  isNewerBuild,
  localAppBuild,
  reloadForUpdate,
  wasAskDismissedToday,
} from '../appUpdate'

type Phase =
  | 'hidden'
  | 'ask-check'
  | 'checking'
  | 'current'
  | 'available'
  | 'error'

export function AppUpdatePrompt({ productName }: { productName: string }) {
  const [phase, setPhase] = useState<Phase>('hidden')
  const [detail, setDetail] = useState<string | null>(null)

  useEffect(() => {
    if (wasAskDismissedToday()) return
    const id = window.setTimeout(() => setPhase('ask-check'), 12_000)
    return () => window.clearTimeout(id)
  }, [])

  async function runCheck() {
    setPhase('checking')
    setDetail(null)
    try {
      const remote = await fetchRemoteVersion()
      const local = localAppBuild()
      if (isNewerBuild(remote.build, local)) {
        setDetail(
          remote.at
            ? `Published ${new Date(remote.at).toLocaleString()}.`
            : `Remote build ${remote.build}.`,
        )
        setPhase('available')
      } else {
        setDetail(`You're on ${local}.`)
        setPhase('current')
      }
    } catch (error) {
      setDetail(error instanceof Error ? error.message : 'Check failed.')
      setPhase('error')
    }
  }

  function notNow() {
    dismissAskForToday()
    setPhase('hidden')
  }

  if (phase === 'hidden') return null

  if (phase === 'ask-check') {
    return (
      <div className="banner update-ask" role="status">
        <p>Check whether a newer {productName} is online?</p>
        <div className="empty-actions">
          <button className="cta" type="button" onClick={() => void runCheck()}>
            Check for update
          </button>
          <button type="button" className="text-link" onClick={notNow}>
            Not now
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'checking') {
    return (
      <div className="banner update-ask" role="status">
        <p>Checking for a newer {productName}…</p>
      </div>
    )
  }

  if (phase === 'available') {
    return (
      <div className="banner update-ask" role="status">
        <p>
          Newer {productName} is ready. Reload to receive it?
          {detail ? ` ${detail}` : ''}
        </p>
        <div className="empty-actions">
          <button className="cta" type="button" onClick={reloadForUpdate}>
            Reload update
          </button>
          <button type="button" className="text-link" onClick={notNow}>
            Not now
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'current') {
    return (
      <div className="banner update-ask" role="status">
        <p>
          You're on the latest {productName}.{detail ? ` ${detail}` : ''}
        </p>
        <div className="empty-actions">
          <button type="button" className="text-link" onClick={notNow}>
            OK
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="banner update-ask" role="status">
      <p>Couldn't check for an update.{detail ? ` ${detail}` : ''}</p>
      <div className="empty-actions">
        <button className="cta" type="button" onClick={() => void runCheck()}>
          Try again
        </button>
        <button type="button" className="text-link" onClick={notNow}>
          Not now
        </button>
      </div>
    </div>
  )
}
