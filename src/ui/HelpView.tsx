import { HELP_SECTIONS } from '../docs/helpContent'

function shortAddr(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function HelpView() {
  return (
    <section className="view help-view" aria-labelledby="help-title">
      <p className="eyebrow">Guide</p>
      <h1 id="help-title" className="line-title">
        Help
      </h1>
      <p className="help-lede">
        Watch-only HEX stakes on Ethereum and PulseChain. Read this once, then use Overview /
        Mining with a public address.
      </p>

      {HELP_SECTIONS.map((section) => (
        <article className="help-section" key={section.id} id={`help-${section.id}`}>
          <h2>{section.title}</h2>
          {section.paragraphs.map((p) => (
            <p key={p.slice(0, 48)}>{p}</p>
          ))}
          {section.bullets && section.bullets.length > 0 ? (
            <ul>
              {section.bullets.map((b) => (
                <li key={b.slice(0, 64)}>{b}</li>
              ))}
            </ul>
          ) : null}
          {section.contracts && section.contracts.length > 0 ? (
            <div className="help-contracts">
              {section.contracts.map((c) => (
                <div className="help-contract" key={c.address}>
                  <div className="help-contract-head">
                    <strong>{c.name}</strong>
                    <code title={c.address}>{shortAddr(c.address)}</code>
                  </div>
                  <p>{c.role}</p>
                  <p className="help-contract-meta">
                    {c.sameOnBothChains === false
                      ? 'Chain-specific — check Pulse vs ETH carefully.'
                      : 'Same address on Ethereum and PulseChain.'}{' '}
                    <a
                      href={`https://scan.pulsechain.com/address/${c.address}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Pulse explorer
                    </a>
                    {' · '}
                    <a
                      href={`https://etherscan.io/address/${c.address}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Etherscan
                    </a>
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          {section.links && section.links.length > 0 ? (
            <ul className="help-links">
              {section.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
    </section>
  )
}
