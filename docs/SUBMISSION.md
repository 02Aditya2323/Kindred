# Build with CMC API: submission checklist

**Track:** Data and Visualisation. Kindred's product is a visual answer to one market question: which CoinMarketCap categories really move together.

## Required items

| Requirement | Where it is |
| --- | --- |
| Public GitHub repository | This repo (make it public before submitting) |
| Working demo, deployed link or screen recording | [Live app](https://kindred-production-c67141e4.up.railway.app) · [Demo video](https://youtu.be/SUDyjxqtJrE) |
| X post with DoraHacks link, video and `#BuildwithCMC` | Post URL (add here) |
| CMC API endpoints named explicitly | [CMC_API.md](CMC_API.md) endpoint table; landing page "Powered by the CoinMarketCap API" strip; app Receipts tab |
| Visible evidence of a real API call: code and response | [CMC_API.md](CMC_API.md) has the exact `curl` and real response for each endpoint. Code: `pipeline/cmc.py` (`Client.get`, `history`, `ingest`, `regime`) and `app/api/market/route.ts`. The app's Receipts tab shows all 387 recorded calls, plus live calls made during the demo. |
| Note on what the API made possible and where it got in the way | [API_FEEDBACK.md](API_FEEDBACK.md) |
| One track selected | Data and Visualisation |

## Judging criteria (Data and Visualisation track, from the DoraHacks Tracks tab)

| Criterion | Weight | Evidence |
| --- | --- | --- |
| Does it work | 30 | Real CMC snapshot: 325 assets, 60 categories, 4 windows. Live refresh and LLM Ask work against real services. Typecheck, build, 12 Node tests and 11 Python tests run in CI (`.github/workflows/checks.yml`). |
| Does it reveal something genuinely non-obvious | 25 | 27 of 60 CMC categories move like a random pick: AI & Big Data (−0.003 lift), DeFi, Layer 1, DePIN, RWA. Animal Memes moves 3.4× tighter than chance. Verdicts repeat across 30/90/180/360-day windows. Also useful: it tells an investor whether a sector tag means anything before they "diversify" across it. Portfolio X-ray turns a basket into a number of truly separate bets. Every category explains itself with CMC's own description and example coins. |
| Interesting use of the API | 20 | Uses CMC's taxonomy as the hypothesis and CMC's OHLCV history as the test. Removes Bitcoin's pull, then compares each category with 399 random groups of the same size mix, corrected for 60 tests. Fear & Greed, dominance and CMC100 give live context. |
| Craft and clarity of the output | 15 | Modular pipeline (`pipeline/`, one job per module, constants in `config.py`), typed snapshot contract (`app/lib/types.ts`), shared tools for UI and AI (`app/lib/query.ts`), strict TypeScript with no unused code, an animated real-data hero, a morphing atlas, plain-English verdicts with CMC's own category descriptions, tests for statistics, taxonomy, tools, portfolio math and security checks. Docs: [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md), [CMC_API.md](CMC_API.md), [API_FEEDBACK.md](API_FEEDBACK.md). |
| Presentation | 10 | Landing page animates the method on real data; animated atlas; demo script below. |

## Demo video script (about 2.5 minutes)

1. **Landing (0:00–0:35).** Headline. Let the hero play once: raw prices → remove Bitcoin → groups form → Animal Memes holds, AI & Big Data scatters.
2. **Finding (0:35–0:50).** Scroll to the two verdict lists. Point at the "Powered by the CoinMarketCap API" strip.
3. **Atlas (0:50–1:20).** Open Kindred. Switch 360D → 30D → 360D to show the map morph. Click DOGE: peers draw out, price chart vs cluster and BTC.
4. **Labels (1:20–1:45).** Labels vs Behavior → Animal Memes (description, members, 3.4× random) → AI & Big Data (label only).
5. **Portfolio (1:45–2:00).** "Largest six" → effective independent bets.
6. **Ask (2:00–2:15).** "Is AI a real sector?" Show the tool-call tag.
7. **Receipts (2:15–2:35).** Press **Refresh live**. Open Receipts: endpoint table, live rows at the top, open one to show the `curl` and the real response.

## X post draft

> Do crypto sectors really move together? We built Kindred on the @CoinMarketCap API to find out. 365 days of CMC price history for 325 coins, every CMC category tested against chance: 27 of 60 are just labels. Animal Memes is real. AI & Big Data isn't. Demo + DoraHacks: [links] #BuildwithCMC
