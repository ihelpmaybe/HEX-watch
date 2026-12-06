# HEX Watch — course

Class for people who will use or teach the watch-only stake tracker.  
Not financial advice. No wallet. No always-on server.

**Mascot:** none yet — listed on the board mascot **need** roster until you supply art.

| Artifact | What |
|----------|------|
| [hex-watch.pptx](./hex-watch.pptx) | Slideshow (also opens in Google Slides) |
| [SPEECH.md](./SPEECH.md) | Spoken walkthrough — advance on each slide |
| [TEACH-OTHERS.md](./TEACH-OTHERS.md) | How to teach this class |
| [GOOGLE-SLIDES.md](./GOOGLE-SLIDES.md) | Import the deck into Google Slides |
| [../README.md](../README.md) | Product · run · privacy |
| [../SECURITY.md](../SECURITY.md) | Watch-only threat model |

## Class length

~15–25 minutes + lab (add one public address on the live page).

## Outcomes

Learner can:

1. Say what HEX Watch is and is **not** (watch-only vs wallet).  
2. Open the live page (or run locally) without installing a PWA.  
3. Add a public address and find Overview / Mining / Addresses.  
4. Open Help for FAQ and contract links.  
5. Explain that demo data stays labeled and numbers are not advice.

## Session plan

| # | Block | Material |
|---|--------|----------|
| 1 | Name the product · honesty | Slides 1–2 |
| 2 | Screens · run paths | Slides 3–4 · live page |
| 3 | Privacy · teach rule | Slides 5–6 · [TEACH-OTHERS](./TEACH-OTHERS.md) |
| 4 | Lab | Add one public address · no Install app |

## Rebuild the PPTX (maintainers)

```bash
cd presentations
python build_hex_watch_deck.py
```

Copies into this `teach/` folder automatically.
