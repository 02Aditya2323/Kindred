# Implementation decisions

These decisions are based on implementation and simulation checks. Review them against the real CMC snapshot before using them for market findings.

- D1–D2. Search the top 500 listings for up to 400 liquid non-stable assets. CMC returns at most 365 daily candles, so the long window is 360 days. Use the full-year pool if at least 300 qualify (325 did on 2026-12-07), else the 180-day pool. Use the same aligned universe for shorter windows. Exclude tokens whose daily return std is under 0.2%, which catches untagged fiat-pegged tokens.
- D14. Build categories from listing tags, split into sector, ecosystem and backer. Drop exchange programs, airdrops, editorial labels and tags on more than 60% of the universe. Test at most 60 categories with 8 or more members. This replaced per-category membership paging, which cost about 20 credits for large categories such as Memes.
- D15. Publish gate uses the longest window. On real data 90D stability is 0.39 and 360D is 0.65. The UI warns below 0.60. The default window is 360 days.
- D16. BTC is the market factor, so its own residual is measured against the cap-weighted rest of the market. Partitions with a cluster under five assets are rejected.
- D17. Ask uses LLM tool calls over `app/lib/query.ts`. The model never supplies numbers. Without a key or on provider failure, the keyword router answers with the same tools.
- D3–D5. Start with BTC residual returns, six risk and liquidity features, and a 35/65 distance blend. Report raw-return and cap-weighted-factor sensitivity. Full feature ablation and factor selection require real data.
- D6–D7. Fit average-linkage and PCA K-means candidates. Rank them by silhouette on hybrid distances with penalties for tiny and dominant clusters. The seeded simulation verifies the pipeline path. It does not choose the final model.
- D8. Use classical multidimensional scaling of hybrid distances. It is deterministic on the same environment and keeps the map tied to the analytical distance. Use the full distances for peers.
- D9. Shortlist CMC categories from listing tags and verify group members by CMC ID. Use overlapping memberships for category tests and smallest tested category for the taxonomy agreement summary. Audit taxonomy coverage on the authenticated run.
- D10. Use templates for the category extremes, peer overlap and stability. Prefer category verdicts that recur across windows. The simulated examples are illustrative.
- D11. Name a cluster from centroid deviations relative to the universe.
- D12. Use bounded keyword-based snapshot queries. An LLM integration remains optional.
- D13. Use canvas for the map and a semantic sortable table for accessible exploration. The map is a two-dimensional projection of analytical distances.
