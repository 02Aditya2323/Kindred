# Kindred work list

- [x] Seeded simulation, deterministic snapshots and four analytical windows.
- [x] Interactive atlas, sortable directory, category comparison, asset and cluster profiles.
- [x] Portfolio overlap, snapshot Q&A, validation and receipts views.
- [x] CMC client, probe command, cache, credit guard and source switching.
- [x] Authenticated probe. Plan: 15,000 credits a month, 50 requests a minute. `/v5/.../ohlcv/historical` returns at most 365 daily candles.
- [x] Real ingestion as of 2026-12-07: 325 assets, 60 categories, about 1,500 credits.
- [x] Taxonomy kinds (sector, ecosystem, backer) and noise-tag filtering.
- [x] Modular pipeline and app (`docs/ARCHITECTURE.md`).
- [x] LLM tool-calling Ask with keyword fallback.
- [x] Live refresh verified against real responses.
- [x] Landing page with real-data method animation; product shell at `/explore`.
- [x] Animated atlas: fly-in, window morph, peer links, filter fades.
- [x] Railway config and Node engine pin.
- [ ] Shorter windows have weak cluster stability on real data (90D ARI 0.39). Consider soft membership or factor-based peers.
- [ ] Confirm terms for publishing the derived snapshot and response excerpts before public deployment.
- [ ] Deploy (needs the owner's Railway or Vercel account and keys).
