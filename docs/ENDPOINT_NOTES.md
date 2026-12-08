# CoinMarketCap endpoints

Verified with the authenticated key on 2026-12-08: plan limit 15,000 credits a month and 50 requests a minute. `/v5/cryptocurrency/ohlcv/historical` returned 403 for `count=366` and 200 for `count=365`, at 4 credits per asset. `/v2/cryptocurrency/ohlcv/historical` is not on this plan (error 1006). The full ingestion made 392 requests for 1,454 credits. The category membership endpoint is no longer used for ingestion; listing tags give the same membership.

| Endpoint | Purpose | Documented expectation |
| --- | --- | --- |
| `/v1/key/info` | Inspect allowance and per-minute limit before spending credits | Read `usage.current_month.credits_left` and `plan.credit_limit_monthly`. |
| `/v3/cryptocurrency/listings/latest` | Ranked universe, size, liquidity, and refreshed 24-hour moves | V3 quote values are an array. Find USD by currency ID 2781. |
| `/v5/cryptocurrency/ohlcv/historical` | Daily close histories | Daily interval is `1d`. Each ten-field row uses index 3 for close and index 6 for UTC open time. Documented cost is one credit per 100 returned candles, rounded up. |
| `/v1/cryptocurrency/categories` | Category definitions | Fetch definitions before requesting individual memberships. |
| `/v1/cryptocurrency/category` | Verify candidate category members | Query by category ID and page using one-based start. |
| `/v1/global-metrics/quotes/latest` | Market context | Read BTC dominance from `data.btc_dominance`. |
| `/v3/fear-and-greed/latest` | Market context | Read `data.value`. |
| `/v3/index/cmc100-latest` | Market context | Read `data.value_24h_percentage_change`. |

The probe will print endpoint status and measured credit usage. Cached responses stay under the ignored `data/raw/` directory. The Receipts tab shows only bounded response excerpts and sanitized request parameters. The key-info excerpt omits account usage details.

References: [cryptocurrency](https://coinmarketcap.com/api/documentation/pro-api-reference/cryptocurrency), [global metrics](https://coinmarketcap.com/api/documentation/pro-api-reference/global-metrics), [CMC index](https://coinmarketcap.com/api/documentation/pro-api-reference/cmc-index/), [key info](https://coinmarketcap.com/api/documentation/pro-api-reference/tools/).
