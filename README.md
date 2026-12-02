# HEX Watch

Local **watch-only** tracker for HEX stakes on Ethereum and PulseChain.

You add public addresses. The app reads on-chain stake data over public RPCs and stores your watchlist on this device. It never asks for seed phrases, private keys, or wallet connection, and it cannot sign or broadcast transactions.

UI uses official HEX.COM brand tokens and fair-use logo assets from [hex.com/downloads](https://hex.com/downloads) (gradient, Poppins/Jost, HEXagon). This app is **unofficial** and not affiliated with HEX.COM.

## Not affiliated

This project is an independent build. It is **not** Staker, StakerApp, StakeView, or any private handoff package from another author. Do not copy proprietary source, branding, or docs from those projects into this repo.

## Run

```bash
npm install
npm run dev
```

## Use on a phone

Open the live page in Chrome (or another browser):  
`https://ihelpmaybe.github.io/hex-watch/`

Do **not** use Install app / Add to Home screen. This is a normal web page — no installable web app, no service-worker update channel.

Local production preview:

```bash
npm run build
npm run preview
```

## Deploy

Push to `main` (or `master`). The workflow in `.github/workflows/pages.yml` builds with `BASE_PATH=/<repo>/` and publishes `dist`. Live hub face is also copied under `ihelpmaybe.github.io/hex-watch/`.

## Help (in the app)

Open **Help** in the live UI (`#/help`) for:

- What each screen does (Overview · Mining · Chart · Addresses)
- FAQ (watch-only, localStorage, RPC flakes, demo data, phone use)
- Contract breakdown with explorer links (HEX · HSIM · Hedron · Communis)

## Stack

- React + Vite + TypeScript
- [viem](https://viem.sh) for read-only JSON-RPC
- HEX contract (public on-chain interface): `0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`

## Privacy

- Watchlist and labels stay in `localStorage`
- Network calls send only the public addresses you choose to public RPC endpoints
- No Google/Meta analytics SDK. Optional anonymous session visit count via the ihelpmaybe hub pixel (dedicated visits sheet only).

## License

MIT — see `LICENSE`. Put your name in the copyright line before publishing.
