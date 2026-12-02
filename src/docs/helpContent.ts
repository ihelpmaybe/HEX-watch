/** In-app Help copy. */

export type HelpLink = { label: string; href: string }

export type HelpContract = {
  name: string
  address: string
  role: string
  sameOnBothChains?: boolean
}

export type HelpSection = {
  id: string
  title: string
  paragraphs: string[]
  bullets?: string[]
  links?: HelpLink[]
  contracts?: HelpContract[]
}

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'what',
    title: 'What this is',
    paragraphs: [
      'HEX Watch is an unofficial, watch-only tracker for HEX stakes on Ethereum and PulseChain.',
      'You paste public addresses. The app reads stake data from public RPCs and keeps your watchlist on this device. It never asks for a seed phrase, never connects a wallet, and cannot sign or send transactions.',
      'This project is independent. It is not affiliated with HEX.COM, Hedron, or any private staker app.',
      'Look and feel follow the public HEX.COM brand kit (fonts, gradient, hexagon). Marks are used under fair use for an unofficial companion — stake and official product live on hex.com / go.hex.com.',
    ],
  },
  {
    id: 'screens',
    title: 'What each screen does',
    paragraphs: ['Use the side menu (or drawer on small screens) to move between views.'],
    bullets: [
      'Overview — Do/Wait/Hold for late & grace first, capital strip, end-day clock + gas, then optional quiet stakes. Maturity calendar lives under More bag detail.',
      'Mining — per-stake cards (active and ended). Set USD on a card for cost basis / PnL. Ended → Load history pulls past StakeEnd logs.',
      'Chart — public HEX / related chart panes. Charts are market context, not trading advice.',
      'Addresses · RPCs — add, label, remove public wallets; load/clear demos; export/import backup; paste custom HTTPS RPCs (yours tried first).',
      'Help — this guide.',
    ],
  },
  {
    id: 'how',
    title: 'How a refresh works',
    paragraphs: [
      'When you sync, the app calls JSON-RPC endpoints for the chains you selected — your custom RPCs first (Addresses · RPCs), then public backups.',
      'It reads the HEX stake lists for each watched address, plus related Hedron / HSI manager data when needed for labeled stakes.',
      'Results are cached on this device so reopening the page is fast. A full refresh re-reads chain state and may take a few seconds per address.',
    ],
  },
  {
    id: 'demo',
    title: 'Demo data',
    paragraphs: [
      'Demo wallets are public sample addresses with live stakes. They are labeled Demo and are not yours.',
      'Use Load demo data to explore the UI. Use Clear demo data to remove those samples without deleting addresses you added yourself.',
    ],
  },
  {
    id: 'contracts',
    title: 'Contracts this app reads',
    paragraphs: [
      'Same 0x addresses on Ethereum and PulseChain for the native HEX / Hedron stack (PulseChain is a state fork). Bridged eHEX on Pulse is a separate ERC-20 and is not a stake contract.',
      'Explorer links: open the address on Etherscan (ETH) or scan.pulsechain.com (PLS).',
    ],
    contracts: [
      {
        name: 'HEX',
        address: '0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39',
        role: 'Native HEX token + stakeStart / stakeEnd / stake lists. Primary source for Mining cards.',
        sameOnBothChains: true,
      },
      {
        name: 'HSIM (HEX Stake Instance Manager)',
        address: '0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3',
        role: 'Hedron manager that tracks tokenized / detokenized HEX stake instances (HSIs). Read for HSI-linked stakes.',
        sameOnBothChains: true,
      },
      {
        name: 'Hedron (HDRN)',
        address: '0x3819f64f282bf135d62168C1e513280dAF905e06',
        role: 'Hedron token + loan / mint surfaces the app may read for context. Not a place this UI sends funds.',
        sameOnBothChains: true,
      },
      {
        name: 'Communis (COM)',
        address: '0x5A9780Bfe63f3ec57f01b087cD65BD656C9034A8',
        role: 'Optional related reads for Communis-linked stake views when present in the UI.',
        sameOnBothChains: true,
      },
    ],
  },
  {
    id: 'faq',
    title: 'FAQ',
    paragraphs: [],
    bullets: [
      'Can this steal my HEX? No. Watch-only. No connect, no approve, no sign.',
      'Where is my watchlist stored? In this browser’s localStorage on this device. Clearing site data clears it — use export if you need a backup.',
      'Why did a sync fail? Public RPCs rate-limit or flake. Wait and refresh, or add a custom HTTPS RPC under Addresses · RPCs.',
      'Where is cost basis / PnL? Mining → Set USD on a stake card. Overview PnL stays blank until at least one cost is set.',
      'Where are ended stakes? Mining → Ended → Load history (explorer StakeEnd logs).',
      'ETH vs PLS — which stakes show? Use the chain control. “Both” merges Ethereum and PulseChain reads for the same address.',
      'What is late-end / maturity bleed? HEX stake end day math can look “late” vs calendar midnight — the maturity panel documents the day the UI uses.',
      'Is the chart my portfolio? No. Charts are market panes; Mining / Overview are your watched stakes.',
      'Phone install / PWA? Open as a normal web page. Do not Add to Home Screen for an installable app — there is no service-worker update channel.',
      'Official? No. Unofficial community tool. Always verify addresses on a block explorer you trust.',
    ],
  },
  {
    id: 'links',
    title: 'Useful links',
    paragraphs: ['External sites open in a new tab.'],
    links: [
      { label: 'Live HEX Watch', href: 'https://ihelpmaybe.github.io/hex-watch/' },
      { label: 'Sibling · HSI Watch', href: 'https://ihelpmaybe.github.io/HSI-watch/' },
      { label: 'HEX Daily Stats', href: 'https://ihelpmaybe.github.io/pulse-hex-daily/' },
      { label: 'Source on GitHub', href: 'https://github.com/ihelpmaybe/HEX-watch' },
      { label: 'HEX.COM', href: 'https://hex.com/' },
      { label: 'go.HEX', href: 'https://go.hex.com/' },
      { label: 'PulseX', href: 'https://pulsex.com/' },
    ],
  },
]
