"""Build the versioned Kindred snapshot: one panel per history window, plus series files.

Stages per window: features -> distance -> model selection -> clusters -> peers ->
category tests -> validation. `python -m pipeline.build` uses the seeded simulation;
`--cmc` uses cached or fresh CoinMarketCap data.
"""
import argparse
import json
from datetime import date, datetime, timezone

import numpy as np

from . import categories as category_tests
from .clusters import describe, select
from .config import PUBLIC, REVIEW, SCHEMA, SEED, STABILITY_GATE, WINDOWS
from .features import embedding, prepare
from .validate import summary


def peers(coins, labels, inputs, xy, count=10):
    distance, corr = inputs["distance"], inputs["corr"]
    neighbors = np.argsort(distance, axis=1, kind="stable")
    points = []
    for i, coin in enumerate(coins):
        near = [int(j) for j in neighbors[i] if j != i][:count]
        same = sum(labels[j] == labels[i] for j in near)
        shared = sum(bool(set(coin["categories"]) & set(coins[j]["categories"])) for j in near)
        points.append(dict(id=coin["id"], cluster=int(labels[i]), x=float(xy[i, 0]), y=float(xy[i, 1]),
                           confidence=same / len(near), overlap=shared / len(near),
                           beta=float(inputs["beta"][i]), volatility=float(inputs["vol"][i]),
                           drawdown=float(inputs["drawdown"][i]),
                           peers=[[coins[j]["id"], round(max(0.0, 1 - float(distance[i, j])), 4), round(float(corr[i, j]), 4)]
                                  for j in near]))
    return points


def calculate(coins, prices, days, sizes, names, kinds, anchor):
    rng = np.random.default_rng(SEED + days)
    window = prices[:, -days - 1:]
    returns = np.diff(np.log(window), axis=1)
    inputs = prepare(coins, returns, anchor)
    best, candidates = select(inputs["z"], inputs["distance"])
    labels = best["labels"]
    xy = embedding(inputs["distance"])
    clusters = describe(labels, inputs, coins, names, xy)
    tested = category_tests.test(coins, inputs["corr"], labels, sizes, names, kinds, rng)
    validation = summary(coins, returns, anchor, labels, best["method"], best["k"], best["silhouette"],
                         sizes, tested, candidates, rng)
    panel = dict(days=days, points=peers(coins, labels, inputs, xy), clusters=clusters,
                 categories=tested, validation=validation)
    series = dict(residual=inputs["residual"].round(7).tolist(), series=(window / window[:, :1] * 100).round(3).tolist())
    return panel, series


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n")
    temporary.replace(path)


def gate(panels):
    """Real data is published only if the main window is stable and finds at least one sector.

    The main window is the longest: on real CMC data shorter windows have too few days
    for stable hard clusters (90D resample ARI is about 0.39), and the UI flags them.
    """
    main = panels[max(panels)]
    problems = []
    if main["validation"]["stability"] < STABILITY_GATE:
        problems.append(f"{main['days']}-day cluster stability is below {STABILITY_GATE:.2f}")
    if not any(c["q"] <= 0.05 and c["lift"] > 0 for c in main["categories"]):
        problems.append(f"no {main['days']}-day category has significant positive lift")
    return problems


def build(coins, prices, meta):
    if len(coins) < 30:
        raise ValueError("At least 30 coins with aligned history are required")
    # Market-cap quintiles: the null groups keep each category's size mix.
    sizes = np.empty(len(coins), dtype=int)
    sizes[np.argsort([c["cap"] for c in coins], kind="stable")] = np.arange(len(coins)) * 5 // len(coins)
    names = sorted({n for c in coins for n in c["categories"]})
    kinds = meta.pop("categoryKinds", {}) or {}
    anchor = next((i for i, c in enumerate(coins) if c["symbol"] == "BTC"), None)
    windows = [d for d in WINDOWS if prices.shape[1] > d]
    if not windows:
        raise ValueError("No supported window in aligned history")
    source = meta["source"]
    destination = REVIEW if source == "cmc" else PUBLIC
    panels = {}
    for days in windows:
        panels[days], series = calculate(coins, prices, days, sizes, names, kinds, anchor)
        write_json(destination / f"{source}-{days}.json", series)
        print(f"  {days}D: {panels[days]['validation']['k']} clusters, {len(panels[days]['categories'])} categories tested")
    category_tests.mark_consistency(panels)
    snapshot = dict(meta={**meta, "schema": SCHEMA, "windows": windows, "seed": SEED,
                          "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                          "factor": "BTC" if anchor is not None else "cap-weighted universe",
                          "categoryKinds": kinds},
                    coins=coins, panels={str(d): p for d, p in panels.items()})
    write_json(destination / f"{source}.json", snapshot)
    if source == "cmc":
        problems = gate(panels)
        if problems:
            raise SystemExit("Snapshot review required: " + "; ".join(problems) + f". See {REVIEW}/cmc.json.")
        for artifact in [*(f"cmc-{d}.json" for d in windows), "cmc.json"]:
            write_json(PUBLIC / artifact, json.loads((destination / artifact).read_text()))
    print(f"{source}: {len(coins)} assets, {windows} day windows")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cmc", action="store_true")
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--limit", type=int, default=500)
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--as-of", type=date.fromisoformat, help="last completed UTC candle date")
    args = parser.parse_args()
    if args.cmc or args.probe:
        from .cmc import ingest
        dataset = ingest(args.limit, args.refresh, args.probe, args.as_of)
        if dataset is None:
            return
    else:
        from .simulate import fixture
        dataset = fixture()
    build(*dataset)


if __name__ == "__main__":
    main()
