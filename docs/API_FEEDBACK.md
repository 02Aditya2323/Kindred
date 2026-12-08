# What the CoinMarketCap API made possible, and where it got in the way

Kindred is built on observations from one real ingestion on 2026-12-08 (plan: 15,000 credits a month, 50 requests a minute). Exact calls and responses are in [CMC_API.md](CMC_API.md).

## What it made possible

- **A year of clean daily history for hundreds of coins, cheaply.** `/v5/cryptocurrency/ohlcv/historical` returned 365 UTC-aligned daily candles per coin for 4 credits. All 382 history calls returned HTTP 200. That is the whole statistical core: 325 assets × 360 days of returns for about 1,450 credits, under 10% of the monthly plan.
- **A taxonomy to test.** Listing tags and `/v1/cryptocurrency/categories` give a shared, public vocabulary of sectors, chain ecosystems and VC portfolios, with a written description for each. Kindred's question, whether those labels describe behavior, only exists because CMC publishes them.
- **One listings call for the whole universe.** `/v3/cryptocurrency/listings/latest` returned 500 ranked assets with market cap, volume, 24h move and tags in a single 2-credit call.
- **Market context in three tiny calls.** Fear & Greed, BTC dominance and CMC100 cost 1 credit each, so the app can refresh them live.
- **Honest cost accounting.** Every response carries `status.credit_count`, and `/v1/key/info` reports credits left at no cost. Kindred uses both to keep a 20% credit reserve and to show a receipt for every number.

## Where it got in the way

| Issue | What we saw | How Kindred handles it |
| --- | --- | --- |
| 365-candle cap is not documented | `count=366` returned HTTP 403; `count=365` returned 200 | The long window is 360 days, not 365 |
| Older OHLCV version not on this plan | `/v2/cryptocurrency/ohlcv/historical` returned error 1006 | Uses v5 only |
| Quote shape differs between versions | v3 listings return `quote` as an array; older docs show an object keyed by `USD` | `usd_quote()` accepts both and picks currency id 2781 |
| Tags mix very different things | Real sectors sit next to exchange programs (`binance-alpha`), airdrops, `made-in-america` and tags on most of the universe (`binance-ecosystem` on 343 of 500) | `taxonomy.py` sorts tags into sector, ecosystem and backer, and drops the noise |
| Category membership is costly to page | `/v1/cryptocurrency/category` pages 250 coins per credit; large categories (Memes has 5,420 tokens) cost many calls | Membership comes from the listing tags already paid for |
| No history for categories or tags | Membership is a current snapshot only | Results describe today's labels applied to the past year, and the Method page says so |
| Some fiat-pegged tokens are untagged | Tokenized-dollar assets passed the stablecoin tag filter | A volatility floor (daily std below 0.2%) removes them |
| No bulk history | One call per coin, under a 50/minute limit | Response cache and pacing; a full rebuild from cache spends zero credits |

## Wish list

1. A documented maximum `count` for each OHLCV interval.
2. Multi-id requests for `/ohlcv/historical`.
3. A `type` field on tags (sector, ecosystem, portfolio, exchange program).
4. Dated category membership, to test labels as they were at the time.
