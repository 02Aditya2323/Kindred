# Method

How Kindred turns CoinMarketCap data into a verdict for every category. Every step below runs in `pipeline/`, and every constant lives in `pipeline/config.py`. Numbers quoted are from the published snapshot (data to 2026-12-07).

## 1. Universe

| Step | Rule | Result |
| --- | --- | --- |
| Candidates | Top 500 by CMC rank from `/v3/cryptocurrency/listings/latest` | 500 |
| Stablecoins | CMC stablecoin tags, a known symbol list, and a volatility floor (daily log-return std below 0.2%) for untagged pegged tokens | −42 |
| Liquidity | 24h volume at least $1M and a market cap | −77 |
| History | All 365 daily closes present from `/v5/cryptocurrency/ohlcv/historical` | −32 |
| **Universe** | | **325 assets** |

`pipeline/cmc.py` (`ingest`, `history`), `pipeline/taxonomy.py` (`excluded`).

## 2. Categories

Listing tags are mapped to CMC category names with `/v1/cryptocurrency/categories`, then sorted into three kinds:

- **sector**: what a token does (DeFi, Memes, AI & Big Data)
- **ecosystem**: the chain it lives on (Solana Ecosystem)
- **backer**: who funded it (a16z Portfolio)

Exchange programs, airdrops, launchpads and editorial labels are dropped (`binance-alpha`, `made-in-america`). Tags on more than 60% of the universe are dropped, because they separate nothing. The 60 largest remaining categories with at least 8 members are tested. `pipeline/taxonomy.py` (`kind`, `assign`).

## 3. Removing Bitcoin's pull

For each window (30, 90, 180, 360 days):

1. Daily log returns, winsorized at each asset's 1st and 99th percentile.
2. Each asset's return is regressed on BTC's return (ordinary least squares). The slope is the asset's **beta**; the remainder is its **residual**, its own move.
3. BTC cannot be regressed on itself, so BTC's residual is measured against the cap-weighted rest of the market.

All co-movement below is measured on residuals. `pipeline/features.py` (`window_inputs`), `pipeline/metrics.py` (`residualize`).

## 4. Features and distance

Six risk and liquidity features per asset, robust-scaled (median and interquartile range, clipped at ±4):

| Feature | Definition |
| --- | --- |
| volatility | log of annualized return std |
| drawdown | maximum peak-to-trough fall |
| beta | slope on BTC |
| residual risk | std of the residual |
| turnover | log(1 + 24h volume / market cap × 100) |
| jumpiness | largest absolute daily return / return std |

The **hybrid distance** between two assets blends both views:

```
d(i, j) = 0.35 × feature distance(i, j) / p95  +  0.65 × sqrt((1 − ρ(i, j)) / 2)
```

where ρ is the Pearson correlation of residuals and p95 normalizes Euclidean feature distance. `pipeline/features.py` (`distances`).

## 5. Clustering (K-means and hierarchical, chosen by score)

Two families are fitted for k = 4 to 8:

| Candidate | Algorithm |
| --- | --- |
| **Feature K-means** | scikit-learn `KMeans` (10 restarts, fixed seed) on the first 4 principal components (PCA) of the scaled features |
| **Hybrid linkage** | scikit-learn `AgglomerativeClustering`, average linkage, on the precomputed hybrid distance |

Each candidate is scored by **silhouette on the hybrid distance**, minus a penalty for any cluster above 35% of assets or below 3.5%. Partitions with a cluster under 5 assets are rejected. The best score wins. On real data **K-means won in every window** (6, 8, 8 and 5 clusters for 30, 90, 180 and 360 days).

Clusters are numbered by size, so colors stay stable across windows. Each is named from its two most extreme feature means ("Steady, shallow drawdown"), and the category most over-represented in it is recorded. `pipeline/clusters.py` (`partition`, `select`, `describe`).

360-day clusters: High turnover (115), Steady (105), Idiosyncratic (50), Steady, shallow drawdown (33), Idiosyncratic, volatile (22).

## 6. The map and peers

- **Map:** classical multidimensional scaling (MDS) of the hybrid distance into two axes, with fixed axis signs so the map does not flip between runs. `pipeline/features.py` (`embedding`).
- **Peers:** each asset's 10 nearest neighbours by hybrid distance, with similarity and residual correlation. `pipeline/build.py` (`peers`).

## 7. Testing each category against chance

For a category with n members:

1. **Observed cohesion**: mean pairwise residual correlation among members.
2. **Null**: 399 random groups that keep the category's count in each market-cap quintile, so size alone cannot explain the result.
3. **Lift** = observed − mean of the null. One-sided permutation p-value = (1 + #null ≥ observed) / 400.
4. **Benjamini–Hochberg** correction across all 60 tests at once.

| Verdict | Rule |
| --- | --- |
| Real sector | corrected p ≤ 0.05 and lift ≥ 0.08 |
| Label only | corrected p > 0.05 and lift < 0.04 |
| Mixed | anything else |

Each verdict is recomputed in all four windows, and the app shows in which windows it repeats. `pipeline/categories.py`, `pipeline/metrics.py` (`matched_test`, `adjust_pvalues`).

Example: Animal Memes has observed cohesion 0.495 against a random-group mean of 0.146 (lift +0.349, corrected p 0.019). AI & Big Data has 0.148 against 0.150 (lift −0.003, corrected p 0.625).

## 8. Validation

| Check | What it asks | 360D |
| --- | --- | --- |
| Resample ARI | Refit on 80% of assets × 80% of days, 8 times; agreement with the chosen partition (adjusted Rand index) | 0.65 |
| Split-half ARI | Fit on the first and second half of the window separately | 0.21 |
| Raw-return ARI | Same model without removing BTC | 0.65 |
| Cap-factor ARI | Cap-weighted market factor instead of BTC | 0.95 |
| Taxonomy NMI | How much clusters agree with CMC labels (normalized mutual information) | 0.20 |
| Market-cap NMI | How much clusters just reflect size | 0.06 |

The publish gate requires resample ARI ≥ 0.40 on the 360-day window and at least one significant category. Shorter windows are less stable (90D: 0.39), and the app warns there. `pipeline/validate.py`, `pipeline/build.py` (`gate`).

## 9. Portfolio X-ray

For weights w and residual covariance Σ, the weighted covariance is `C_ij = w_i w_j Σ_ij`. With eigenvalues λ normalized to shares p, the **effective number of independent bets** is the effective rank:

```
bets = exp( − Σ p_k log p_k )
```

Equal-weight independent assets give n; identical assets give 1. Eigenvalues come from a Jacobi rotation in the browser. `app/lib/portfolio.ts` (`effectiveRank`, `analyse`).

## 10. Ask Kindred

An OpenAI-compatible chat model (Groq `openai/gpt-oss-120b` by default, with model fallback) gets 8 snapshot tools: `find_asset`, `asset_profile`, `category_verdict`, `rank_categories`, `cluster_profile`, `list_clusters`, `validation_summary`, `portfolio_overlap`. It may call them for up to 4 rounds. The model never supplies numbers; every figure comes from a tool result. Without a key, or on provider failure, a deterministic keyword router calls the same tools. `app/lib/query.ts`, `app/api/ask/route.ts`.

## Limits

- Membership is today's CMC tags applied to the past year; CMC has no dated membership.
- Delisted and short-lived tokens are excluded, so the universe favors survivors.
- Co-movement is historical. It does not predict returns or imply causation.
