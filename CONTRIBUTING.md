# Contributing

## Setup

```sh
npm ci
python3.13 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt
cp .env.example .env.local   # optional keys; never commit real values
npm run dev                  # http://localhost:3000
```

## Checks

Run before every commit. CI runs the same steps (`.github/workflows/checks.yml`).

```sh
make test          # pytest, node:test and TypeScript typecheck
npm run build      # production build
```

TypeScript is strict and rejects unused code (`noUnusedLocals`, `noUnusedParameters`).

## Rules

- **Thresholds live in `pipeline/config.py`.** Do not hard-code numbers in pipeline modules.
- **The snapshot is a contract.** `app/lib/types.ts` describes schema 2. Adding an optional field is fine. Renaming or removing one needs a bump of `SCHEMA` in `pipeline/config.py`.
- **Numbers come from tools.** UI and Ask Kindred both read the snapshot through `app/lib/query.ts`. The language model never supplies figures.
- **Keys stay server-side.** `CMC_API_KEY` and `LLM_API_KEY` are read only in `pipeline/cmc.py` and `app/api/*`. Receipts never store them.
- **Spend credits carefully.** Run `--probe` before a full `--cmc` run. Cached responses in `data/raw/` make rebuilds free. The client keeps 20% of the monthly plan in reserve.
- **After a real-data rebuild**, regenerate the evidence: `python -m pipeline.evidence`.
- **Write decisions down** in `docs/DECISIONS.md` when you change the method.
