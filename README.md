# Kindred

**Crypto tags say what a coin is. Kindred shows how it moves.**

Kindred removes Bitcoin's pull from one year of CoinMarketCap daily prices, then tests every CoinMarketCap category against 399 random groups with the same market-cap mix. On data to 2026-12-07, **27 of 60 categories move like a random pick**. AI & Big Data, DeFi, Layer 1 and DePIN are among them. Animal Memes, tokenized stocks and the Optimism ecosystem really move together.

| Route | What it is |
| --- | --- |
| `/` | Landing page. A real-data animation of the method, the verdict board, and the proof. |
| `/explore` | The product: behavioral atlas, labels vs behavior, portfolio X-ray, Ask Kindred, receipts, method. |
| `/api/ask` | LLM tool calls over the snapshot, with a keyword fallback. |
| `/api/market` | Live 24h moves and market context from CMC, cached 10 minutes. |

## Run locally

Node 20.9 or newer.

```sh
npm ci
npm run build
npm start
```

Open [Kindred locally](http://localhost:3000). Optional server-side keys go in `.env.local` (see `.env.example`): `CMC_API_KEY` turns on live refresh, and `LLM_API_KEY` turns on the tool-calling Ask. Without them the app still runs fully from the snapshot.

## Deploy

The app runs from the checked-in snapshot in `public/data`. No Python or database is needed at runtime.

- **Railway:** `railway.json` builds the `Dockerfile` (Node 22, no Python). Set `CMC_API_KEY` and `LLM_API_KEY` as service variables. `next start` reads `PORT`.
- **Vercel:** import the repo. Set the same two variables.

## Data flow

```mermaid
flowchart LR
  A[CoinMarketCap API] --> B[Cached responses and redacted receipt log]
  C[Seeded simulation] --> D[Python statistics and validation]
  B --> D
  D --> E[Versioned snapshot files]
  E --> F[Next.js landing and explorer]
  A -. Live market context .-> F
```

Rebuild the snapshot with Python 3.13:

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
make test
CMC_API_KEY=... .venv/bin/python -m pipeline.build --cmc --as-of YYYY-MM-DD
.venv/bin/python -m pipeline.evidence   # regenerates docs/CMC_API.md from the receipts
```

A run uses about 1,450 credits and reuses cached responses under `data/raw/`. Real data is published only if the 360-day window passes the stability and significance gates. See [architecture](docs/ARCHITECTURE.md), [CMC API usage and real responses](docs/CMC_API.md), [API feedback](docs/API_FEEDBACK.md), [decisions](docs/DECISIONS.md), [submission checklist](docs/SUBMISSION.md) and [tasks](docs/TASKS.md).

Historical analysis only. Not investment advice.
