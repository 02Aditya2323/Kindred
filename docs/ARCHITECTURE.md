# Architecture

```mermaid
flowchart LR
  CMC[CoinMarketCap API] -->|cached, credit-guarded| ING[pipeline/cmc.py]
  SIM[pipeline/simulate.py] --> B
  ING --> TAX[pipeline/taxonomy.py]
  TAX --> B[pipeline/build.py]
  B --> F[features.py] --> C[clusters.py] --> K[categories.py] --> V[validate.py]
  B -->|schema 2 JSON| D[(public/data)]
  D --> UI[Next.js views]
  D --> Q[app/lib/query.ts tools]
  Q --> ASK[/api/ask: LLM tool calls or keyword router/]
  CMC -. live 24h moves .-> M[/api/market/]
```

## Pipeline (Python)

| Module | Job |
| --- | --- |
| `config.py` | Every threshold and window. Change numbers here only. |
| `cmc.py` | HTTP client with response cache, receipts, rate limit and a credit guard that keeps 20% of the monthly allowance. Builds the universe. |
| `taxonomy.py` | Turns listing tags into categories of three kinds: sector, ecosystem, backer. Drops exchange programs, airdrops, editorial labels and tags on more than 60% of the universe. Excludes stablecoins, wrapped copies and untagged fiat-pegged tokens. |
| `simulate.py` | Seeded 400-asset market for offline demo and tests. |
| `features.py` | Winsorized returns, BTC residuals, six risk features, hybrid distance, MDS map. |
| `clusters.py` | Candidate partitions, selection by penalised silhouette, plain-language names and over-represented category. |
| `categories.py` | Size-matched permutation test per category, Benjamini–Hochberg correction, verdicts. |
| `validate.py` | Resample stability, split-half agreement, factor sensitivity, taxonomy agreement. |
| `build.py` | Runs the stages per window, writes the snapshot, applies the publish gate. |
| `evidence.py` | Writes `docs/CMC_API.md` from the snapshot's receipts. |

Real data is published to `public/data` only when the longest window has resample ARI ≥ 0.40 and at least one category has significant positive lift. Otherwise it stays in `data/review/`.

## App (Next.js 16)

| Path | Job |
| --- | --- |
| `app/lib/types.ts` | Snapshot contract (schema 2). |
| `app/lib/query.ts` | Snapshot tools shared by the LLM agent and the keyword router. Every number in an answer comes from a tool. |
| `app/lib/portfolio.ts` | Effective independent bets and cluster exposure. |
| `app/lib/state.ts` | Explorer state kept in the URL. |
| `app/lib/server.ts` | Server-side snapshot reads for route handlers. |
| `app/api/ask` | Tool-calling loop (max 4 rounds) with model fallback, then keyword fallback. |
| `app/api/market` | Live 24h moves and regime from CMC, cached for 10 minutes. |
| `app/components`, `app/views` | UI. |

The full method, with every formula and threshold, is in [METHOD.md](METHOD.md).
