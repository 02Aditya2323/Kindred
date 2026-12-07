# Implementation decisions

These decisions are based on implementation and simulation checks. Review them against the real CMC snapshot before using them for market findings.

- D1–D2. Search the top 500 listings for up to 400 liquid non-stable assets. Evaluate the 365-day pool first and fall back to the 180-day pool if fewer than 350 qualify. Use the same aligned universe for shorter windows.
- D3–D5. Start with BTC residual returns, six risk and liquidity features, and a 35/65 distance blend. Report raw-return and cap-weighted-factor sensitivity. Full feature ablation and factor selection require real data.
- D6–D7. Fit average-linkage and PCA K-means candidates. Rank them by silhouette on hybrid distances with penalties for tiny and dominant clusters. The seeded simulation verifies the pipeline path. It does not choose the final model.
- D8. Use classical multidimensional scaling of hybrid distances. It is deterministic on the same environment and keeps the map tied to the analytical distance. Use the full distances for peers.
- D9. Shortlist CMC categories from listing tags and verify group members by CMC ID. Use overlapping memberships for category tests and smallest tested category for the taxonomy agreement summary. Audit taxonomy coverage on the authenticated run.
- D10. Use templates for the category extremes, peer overlap and stability. Prefer category verdicts that recur across windows. The simulated examples are illustrative.
- D11. Name a cluster from centroid deviations relative to the universe.
- D12. Use bounded keyword-based snapshot queries. An LLM integration remains optional.
- D13. Use canvas for the map and a semantic sortable table for accessible exploration. The map is a two-dimensional projection of analytical distances.
