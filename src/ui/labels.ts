const ADDR_COLORS = [
  '#5eead4',
  '#a78bfa',
  '#fbbf24',
  '#34d399',
  '#fb7185',
  '#60a5fa',
  '#f472b6',
  '#c084fc',
  '#2dd4bf',
  '#facc15',
  '#38bdf8',
  '#f97316',
] as const

export function shortAddr(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

/** Real user nickname — not the auto short-addr and not seed Sample/Demo noise. */
export function hasCustomLabel(label: string, address: string) {
  const short = shortAddr(address)
  if (!label || label === short || label.toLowerCase() === address.toLowerCase()) return false
  if (/^(sample|demo)\b/i.test(label.trim())) return false
  return true
}

export function walletDisplayName(label: string, address: string) {
  return hasCustomLabel(label, address) ? label : shortAddr(address)
}

export function addressColor(address: string): string {
  let hash = 0
  const key = address.toLowerCase()
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  }
  return ADDR_COLORS[hash % ADDR_COLORS.length]
}
