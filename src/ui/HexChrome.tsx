export function HexBackdrop() {
  return <div className="hex-backdrop" aria-hidden="true" />
}

export function ThinkingEyebrow({ text, thinking }: { text: string; thinking: boolean }) {
  if (!thinking) {
    return <p className="eyebrow">{text}</p>
  }
  return (
    <p className="eyebrow is-thinking" aria-live="polite">
      {Array.from(text).map((ch, i) => (
        <span key={`${i}-${ch}`} style={{ animationDelay: `${i * 55}ms` }}>
          {ch === ' ' ? '\u00a0' : ch}
        </span>
      ))}
    </p>
  )
}
