<p align="center">
  <img src="docs/assets/banner.jpg" alt="Kindred landing page: Crypto tags say what a coin is. Kindred shows how it moves." width="100%">
</p>

<h1 align="center">Kindred</h1>

<p align="center">
  <b>Crypto tags say what a coin <i>is</i>. Kindred shows how it <i>moves</i>.</b><br>
  A market-structure atlas built on the CoinMarketCap API that tests every CMC category against chance.
</p>

<p align="center">
  <b>Track:</b> Data and Visualisation · <b>Built with:</b> CoinMarketCap Pro API · <b>#BuildwithCMC</b><br>
  <a href="https://youtu.be/SUDyjxqtJrE"><b>▶ Demo video</b></a> · <a href="https://kindred-production-c67141e4.up.railway.app"><b>Live app</b></a> · <a href="#the-finding">The finding</a> · <a href="#who-it-is-for">Who it is for</a> · <a href="#how-it-works">How it works</a> · <a href="#how-kindred-uses-the-coinmarketcap-api">CMC API</a> · <a href="#architecture">Architecture</a> · <a href="#run-it">Run it</a>
</p>

---

## The problem

Every coin on CoinMarketCap carries labels: *AI & Big Data*, *DeFi*, *Layer 1*, *Memes*. People use them to decide what to buy and to "diversify": one AI coin, one DeFi coin, one Layer 1.

That only works if a label describes how coins **behave**. Nobody checks. Most coins simply follow Bitcoin, so on a normal price chart every sector looks the same, and the label tells you nothing you can trade on.

Kindred checks. It takes Bitcoin's pull out of a year of CMC prices and asks, for every category: **do these coins move together more than a random group of the same size would?**

## The finding

On 325 assets and 60 CoinMarketCap categories, using daily data to 2026-12-07:

| | Categories | Examples (cohesion lift over random groups) |
| --- | --- | --- |
| **Real sector**: members really move together | **17** | Animal Memes **+0.349**, Tokenized Stock +0.212, Optimism Ecosystem +0.171, Metaverse +0.137 |
| **Mixed** | 16 | Gaming +0.079, DEX tokens +0.077, a16z Portfolio +0.050 |
| **Label only**: no better than a random pick | **27** | AI & Big Data **−0.003**, DeFi +0.013, Layer 1 +0.026, DePIN +0.013, Real World Assets +0.020 |

**27 of 60 categories move like a random pick**, including some of the most traded narratives. Animal Memes coins (DOGE, SHIB, PENGU, BONK, WIF…) move **3.4× tighter** than chance. These verdicts repeat across the 30, 90, 180 and 360-day windows. None of this is visible on a normal price chart.

<p align="center"><img src="docs/assets/method-steps.jpg" alt="Raw prices, Bitcoin removed, behavior groups, label test" width="100%"></p>
<p align="center"><sub>The landing page animates the method on the real data: raw prices → Bitcoin removed → groups form → each label is tested.</sub></p>

## Who it is for

Kindred answers questions real people ask before they put money in.

| Person | Question | What Kindred shows |
| --- | --- | --- |
| **An investor spreading money across sectors** | "I hold an AI coin, a DeFi coin and a Layer 1. Am I diversified?" | Labels vs Behavior says AI, DeFi and Layer 1 are *label only*, and Portfolio X-ray turns the basket into a number: six of the largest coins are only **4.37** independent bets. |
| **A trader looking for a hedge or a pair** | "What actually moves like SOL or DOGE?" | The atlas and asset profile list each coin's 10 closest behavioral peers, with residual correlation, and its beta, volatility and drawdown. |
| **A researcher, analyst or writer** | "Is the 'AI sector' a real thing, or a marketing tag?" | Each category has a verdict, the test behind it, CMC's own description, its member coins, and how stable the verdict is across windows. |
| **A fund or index builder** | "Which narratives are coherent enough to build a basket on?" | The ranked board of 60 categories, filterable by sector, chain ecosystem and VC portfolio. |
| **Anyone** | "Just tell me in plain words." | Ask Kindred answers questions in plain English, using the same numbers. |

Kindred is historical analysis, not advice. It tells you what has moved together; it does not tell you what to buy.

## What you can do

**Behavioral atlas.** 325 assets placed by how they move, not by what they are called. Coins fly into their groups, glide to new places when you change the window, and draw lines to their peers when you pick one.

<img src="docs/assets/atlas.jpg" alt="Behavioral atlas with DOGE selected and its peers drawn" width="100%">

**Labels vs Behavior.** All 60 categories ranked by lift, with a plain-English verdict, CMC's description, member coins, the observed-vs-random benchmark, and where the members sit on the map.

<img src="docs/assets/labels.jpg" alt="Labels vs Behavior: Animal Memes is a real sector" width="100%">

<table>
<tr>
<td width="50%"><b>Portfolio X-ray.</b> Pick holdings and weights. See effective independent bets, cluster exposure and the most overlapping pairs.<br><br><img src="docs/assets/portfolio.jpg" alt="Portfolio X-ray: 4.37 independent bets"></td>
<td width="50%"><b>Ask Kindred.</b> An AI analyst that answers by calling the snapshot's tools. Every number comes from a tool call, shown as a tag under the answer.<br><br><img src="docs/assets/ask.jpg" alt="Ask Kindred answering with a tool call"></td>
</tr>
<tr>
<td width="50%"><b>Receipts.</b> Every CMC request behind the data: endpoint, status, credits, latency, the exact <code>curl</code> and the real response. Live calls appear on top.<br><br><img src="docs/assets/receipts.jpg" alt="Receipts tab with endpoint table and a live call"></td>
<td width="50%"><b>Method.</b> The validation behind every window: resampling stability, split halves, factor sensitivity, and every candidate model's score.<br><br><img src="docs/assets/method.jpg" alt="Method page with validation statistics"></td>
</tr>
</table>

Plus live market context (Fear & Greed, BTC dominance, CMC100), four history windows, a keyboard-friendly list view, and shareable URLs for every view.

## Demo

**Demo video (2:40):** [youtu.be/SUDyjxqtJrE](https://youtu.be/SUDyjxqtJrE) · **Live app:** [kindred-production-c67141e4.up.railway.app](https://kindred-production-c67141e4.up.railway.app)

[![Watch the Kindred demo](https://img.youtube.com/vi/SUDyjxqtJrE/maxresdefault.jpg)](https://youtu.be/SUDyjxqtJrE)

## How it works

```mermaid
flowchart LR
  A["CMC listings<br/>500 ranked coins + tags"] --> B["Filter<br/>stablecoins, illiquid,<br/>short history"]
  H["CMC OHLCV<br/>365 daily closes per coin"] --> C
  B --> C["Remove Bitcoin<br/>OLS beta per coin"]
  C --> D["Features + hybrid distance<br/>6 risk features + residual correlation"]
  D --> E["Clustering<br/>K-means vs hierarchical,<br/>best silhouette wins"]
  D --> F["Category test<br/>399 size-matched random groups,<br/>Benjamini–Hochberg"]
  E --> G["Validation<br/>resample, split-half,<br/>factor sensitivity"]
  F --> G
  G --> S[("Versioned snapshot<br/>public/data")]
  S --> UI["Landing + explorer"]
  S --> AI["Ask Kindred tools"]
```

### The algorithms

| Step | Method | Code |
| --- | --- | --- |
| Remove the market | Winsorized daily log returns; ordinary least squares on BTC gives each coin's beta and residual. BTC's own residual is taken against the cap-weighted rest of the market. | `pipeline/features.py` |
| Describe each coin | Six robust-scaled features: volatility, max drawdown, beta, residual risk, turnover, jumpiness | `pipeline/features.py` |
| Compare two coins | **Hybrid distance** = 0.35 × feature distance + 0.65 × residual-correlation distance √((1−ρ)/2) | `pipeline/features.py` |
| Find behavior groups | **K-means clustering** (scikit-learn, on 4 PCA components of the features) competes with **average-linkage agglomerative clustering** (on the hybrid distance) for k = 4–8. The winner has the best **silhouette score** after penalties for tiny or dominant clusters. K-means won in all four windows. | `pipeline/clusters.py` |
| Draw the map | Classical **multidimensional scaling** of the hybrid distance | `pipeline/features.py` |
| Find peers | 10 nearest neighbours by hybrid distance | `pipeline/build.py` |
| Test each label | **Permutation test**: observed mean residual correlation vs 399 random groups with the same market-cap-quintile mix. **Benjamini–Hochberg** false-discovery correction across all 60 categories. | `pipeline/categories.py` |
| Check the groups | **Adjusted Rand index** over 8 resamples (80% of coins × 80% of days), split halves, raw-return and cap-factor refits; **normalized mutual information** against CMC labels, size and random labels | `pipeline/validate.py` |
| Count real bets | **Effective rank**: exp(entropy of the eigenvalue shares of the weight-scaled residual covariance), eigenvalues by Jacobi rotation | `app/lib/portfolio.ts` |
| Answer questions | LLM **tool calling** over 8 snapshot tools, max 4 rounds, with model fallback and a deterministic keyword fallback | `app/lib/query.ts` |

Full details, formulas and every threshold: [docs/METHOD.md](docs/METHOD.md).

### Honest validation

| 360-day window | Value | Meaning |
| --- | --- | --- |
| Resample stability (ARI) | 0.65 | Groups mostly survive dropping 20% of coins and days |
| Cap-factor sensitivity (ARI) | 0.95 | Groups barely change if the market factor is the cap-weighted index instead of BTC |
| Agreement with CMC labels (NMI) | 0.20 | Behavior groups are largely **not** the CMC labels, which is the point |
| Agreement with market cap (NMI) | 0.06 | Groups are not just "big coins vs small coins" |

Real data is only published if the 360-day window passes a stability gate (ARI ≥ 0.40) and at least one category is significant. Shorter windows are less stable (90 days: 0.39), and the app says so on screen.

## How Kindred uses the CoinMarketCap API

Kindred uses CMC's **taxonomy as the hypothesis and CMC's price history as the test**. Seven endpoints:

| Endpoint | What Kindred uses it for | Calls | Credits |
| --- | --- | --- | --- |
| `/v5/cryptocurrency/ohlcv/historical` | 365 daily closes per coin, the input to every statistic | 382 | 1,447 |
| `/v3/cryptocurrency/listings/latest` | Ranked universe: price, market cap, volume, 24h move, tags | 1 | 2 |
| `/v1/cryptocurrency/categories` | Category names and the descriptions shown in the app | 1 | 1 |
| `/v1/global-metrics/quotes/latest` | BTC dominance | 1 | 1 |
| `/v3/fear-and-greed/latest` | Fear & Greed index | 1 | 1 |
| `/v3/index/cmc100-latest` | CMC100 24h move | 1 | 1 |
| `/v1/key/info` | Plan and credits left; the credit guard keeps 20% of the plan untouched | live | 0 |

**387 recorded calls, 1,453 credits, all HTTP 200.** Every call is stored as a receipt in the snapshot and browsable in the app's Receipts tab.

A real call from the snapshot (Bitcoin, 2026-12-08, 4 credits, 769 ms):

```sh
curl -G 'https://pro-api.coinmarketcap.com/v5/cryptocurrency/ohlcv/historical' \
  -H "X-CMC_PRO_API_KEY: $CMC_API_KEY" \
  --data-urlencode 'id=1' --data-urlencode 'interval=1d' \
  --data-urlencode 'count=365' --data-urlencode 'time_end=2026-12-07T23:59:59Z'
```

```json
{
  "status": { "timestamp": "2026-12-08T06:22:59.067Z", "error_code": "0", "elapsed": 193, "credit_count": 4 },
  "data": [
    [90424.58, 92267.11, 89644.88, 90640.20, 57394099055.58, 1809123702731.36,
     "2025-12-08T00:00:00.000Z", "2025-12-08T09:08:00.000Z", "2025-12-08T15:44:00.000Z", "2025-12-08T23:59:59.999Z"],
    "… 364 more daily candles"
  ]
}
```

Code: `pipeline/cmc.py` (`Client.get` with cache, pacing, retries and credit guard; `history`; `ingest`; `regime`) and `app/api/market/route.ts` (live refresh). Every endpoint with its exact request and real response: [docs/CMC_API.md](docs/CMC_API.md), generated from the receipts by `python -m pipeline.evidence`.

### What the API made possible, and where it got in the way

**Made possible.** A full year of clean daily candles for 325 coins cost about 1,450 credits, under 10% of a month's plan. One listings call returned the whole ranked universe with tags. CMC's category descriptions let every verdict explain itself. `credit_count` on every response made exact receipts easy.

**Got in the way.** `count=366` returns HTTP 403 while 365 works, and the cap is not documented. History needs one call per coin. Tags mix real sectors with exchange programs and airdrops. Category membership has no history. Some pegged tokens are not tagged as stablecoins. Details and a wish list: [docs/API_FEEDBACK.md](docs/API_FEEDBACK.md).

## Architecture

```mermaid
flowchart TB
  subgraph Pipeline["Python pipeline (offline, reproducible)"]
    CMC["cmc.py<br/>client, cache, receipts, credit guard"] --> TAX["taxonomy.py<br/>sector / ecosystem / backer"]
    TAX --> BUILD["build.py"]
    SIM["simulate.py<br/>seeded demo market"] --> BUILD
    BUILD --> FEAT["features.py"] --> CL["clusters.py"] --> CAT["categories.py"] --> VAL["validate.py"]
    BUILD --> EV["evidence.py → docs/CMC_API.md"]
  end
  BUILD -->|"schema 2 JSON"| DATA[("public/data<br/>cmc.json + per-window series")]
  subgraph App["Next.js 16 app"]
    LAND["/ landing<br/>real-data story animation"]
    EXP["/explore<br/>atlas · labels · portfolio · ask · receipts · method"]
    ASK["/api/ask<br/>LLM tool calls → query.ts"]
    MKT["/api/market<br/>live CMC context, 10-min cache"]
  end
  DATA --> LAND & EXP & ASK
  LIVE["CMC API (live)"] -.-> MKT --> EXP
```

| Layer | Path | Job |
| --- | --- | --- |
| Config | `pipeline/config.py` | Every threshold, window and weight in one place |
| Ingestion | `pipeline/cmc.py`, `pipeline/taxonomy.py` | CMC client with cache and receipts; universe and category building |
| Statistics | `pipeline/features.py`, `clusters.py`, `categories.py`, `validate.py`, `metrics.py` | The method above, one job per module |
| Build | `pipeline/build.py` | Runs every window, writes the snapshot, applies the publish gate |
| Contract | `app/lib/types.ts` | Typed snapshot schema (version 2) shared by UI and tools |
| Tools | `app/lib/query.ts` | One set of snapshot queries used by the UI and the AI |
| Server | `app/api/ask`, `app/api/market`, `app/lib/server.ts`, `app/lib/origin.ts` | LLM loop, live refresh, same-origin checks |
| UI | `app/page.tsx`, `app/landing/`, `app/views/`, `app/components/` | Landing story, explorer views, canvas atlas |

The app needs no database and no Python at runtime: it serves the snapshot. Secrets stay server-side in environment variables and are never stored in receipts. More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), design decisions in [docs/DECISIONS.md](docs/DECISIONS.md).

## For the judges

| Criterion | Where to look |
| --- | --- |
| **Does it work** (30) | Open the app: every view runs on the real CMC snapshot. Press **Refresh live** to make real CMC calls and watch them appear in Receipts. Ask Kindred calls a live LLM. CI runs typecheck, build, 12 Node tests and 11 Python tests. |
| **Does it reveal something non-obvious** (25) | 27 of 60 CMC categories, including AI & Big Data, DeFi and Layer 1, move like a random pick once Bitcoin is removed. Six large coins are only 4.37 independent bets. See [The finding](#the-finding) and [Who it is for](#who-it-is-for). |
| **Interesting use of the API** (20) | CMC's own taxonomy becomes a testable hypothesis, CMC history is the test, and every number carries a CMC receipt. See [the API section](#how-kindred-uses-the-coinmarketcap-api). |
| **Craft and clarity** (15) | A real-data animation explains the method in 20 seconds; the atlas morphs between windows; every verdict is written in plain English. Code is modular and typed, and documented in [docs/](docs/README.md). |
| **Presentation** (10) | The demo video and the landing page. |

The required items (public repo, demo, endpoints named, real call with code and response, API feedback, one track) are mapped in [docs/SUBMISSION.md](docs/SUBMISSION.md).

## Run it

Node 20.9 or newer.

```sh
npm ci
npm run build
npm start            # http://localhost:3000
```

The app runs fully from the checked-in snapshot. Optional server-side keys go in `.env.local` (see `.env.example`):

| Variable | Turns on |
| --- | --- |
| `CMC_API_KEY` | Live refresh of market context and 24h moves |
| `LLM_API_KEY` (+ optional `LLM_BASE_URL`, `LLM_MODEL`) | Tool-calling Ask Kindred (Groq by default). Without it, a keyword router answers with the same tools. |

### Rebuild the data

Python 3.13:

```sh
python3.13 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt
make test                                                        # Python + Node tests and typecheck
make pipeline                                                    # seeded demo snapshot, no key needed
CMC_API_KEY=... .venv/bin/python -m pipeline.build --probe        # check plan and access first
CMC_API_KEY=... .venv/bin/python -m pipeline.build --cmc --as-of 2026-12-07
.venv/bin/python -m pipeline.evidence                             # regenerate docs/CMC_API.md
```

A full real run takes about 390 requests and 1,450 credits. Responses are cached under `data/raw/` (git-ignored), so a rebuild from cache costs zero credits.

### Deploy

- **Railway:** `railway.json` builds the `Dockerfile` (Node 22, no Python). Set `CMC_API_KEY` and `LLM_API_KEY` as variables. `next start` reads `PORT`.
- **Vercel:** import the repo and set the same variables.

## Repository layout

```
app/                 Next.js app: landing (page.tsx, landing/), explorer (kindred.tsx, views/, components/), API routes, lib/
pipeline/            Python pipeline: ingestion, taxonomy, features, clustering, category tests, validation, evidence
public/data/         Published snapshot: cmc.json (+ per-window series) and the seeded demo
tests/               pytest and node:test suites
docs/                Method, architecture, API usage and feedback, decisions, submission checklist, screenshots
Dockerfile, railway.json, .github/workflows/checks.yml
```

## Limits

- Category membership is today's CMC tags applied to the past year; CMC does not publish dated membership.
- Delisted and short-history tokens are excluded, so the universe favors survivors.
- Short windows (30 and 90 days) give less stable groups; category verdicts are steadier.
- Historical co-movement does not predict returns. Kindred is research, not investment advice.

## License

MIT. See [LICENSE](LICENSE). Market data © CoinMarketCap, used through the CoinMarketCap Pro API.
