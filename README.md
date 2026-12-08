# Kindred

Kindred is a market-structure research app. It maps behavioral peers and tests whether CoinMarketCap categories have more residual co-movement than market-cap-matched groups.

## Run locally

Use Node 24 or newer. The bundled 400-asset simulation lets you explore the complete interface without credentials.

```sh
npm ci
npm run build
npm start
```

Open [Kindred locally](http://localhost:3000). Start with the Field notes, compare two categories, then open a member’s asset profile. The List view provides keyboard access to the same assets. The Method view shows the current window’s checks and candidate fits.

## Data flow

```mermaid
flowchart LR
  A[CoinMarketCap API] --> B[Cached responses and redacted receipt log]
  C[Seeded simulation] --> D[Python statistics and validation]
  B --> D
  D --> E[Versioned snapshot files]
  E --> F[Next.js research UI]
  A -. On-demand market context .-> F
```

Python 3.13 setup and simulation rebuild:

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
make pipeline
make test
```

With authorized CMC API access, set `CMC_API_KEY` in the process environment. Never store the value in source files. Probe first, inspect access, and pin the last completed UTC candle date for a reproducible run.

```sh
.venv/bin/python -m pipeline.build --probe --as-of YYYY-MM-DD
.venv/bin/python -m pipeline.build --cmc --as-of YYYY-MM-DD
```

Next.js uses the generated CMC snapshot on the next build if it passes the data gates. See [endpoint notes](docs/ENDPOINT_NOTES.md) for expected shapes and unresolved checks. The optional market overlay shares a ten-minute cache within each server process. A static deployment can run entirely from the snapshot.

## Research status

The checked-in CMC snapshot covers 325 assets and 60 categories, with daily closes to 2026-12-07 (1,454 credits). The app uses it whenever `public/data/cmc.json` exists; otherwise it runs on the seeded simulation. The Ask tab calls snapshot tools through an LLM when `LLM_API_KEY` is set, and falls back to a keyword router otherwise. See [architecture](docs/ARCHITECTURE.md).

See [decisions](docs/DECISIONS.md) and [remaining work](docs/TASKS.md). Kindred provides historical analysis only.
