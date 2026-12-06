# Security

## What this app is

HEX Watch is a **static, watch-only** web page. You paste public addresses; it reads stake data over public RPCs and keeps the watchlist in `localStorage` on your device.

It does **not** connect a wallet, accept seed phrases, hold keys, or sign/broadcast transactions.

## Public face

- Live URL: `https://ihelpmaybe.github.io/hex-watch/`
- Optional anonymous visit counts use the ihelpmaybe hub pixel (dedicated visits sheet). No Google Analytics / Meta SDK.
- Custom RPC URLs you enter stay in browser storage on that device.

## Do not put in this repo

- Seed phrases, private keys, API tokens, or real `.env` secrets
- Mainnet signing scripts or wallet mnemonics

## Reporting

Open a private security advisory on this GitHub repo, or contact the maintainer listed on the org profile.
