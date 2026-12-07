"""Build a deterministic four-window Kindred snapshot from aligned UTC closes."""
import argparse
import json
from datetime import date
from pathlib import Path

import numpy as np
from scipy.linalg import eigh
from scipy.spatial.distance import cdist
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import adjusted_rand_score, normalized_mutual_info_score, silhouette_score

from .metrics import adjust_pvalues, cohesion, correlation, matched_test, residualize

SEED = 33
WINDOWS = (30, 90, 180, 365)
PALETTE = ["#d3fb71", "#74cffa", "#f293ad", "#ffb96b", "#ada2ff", "#6ce0b8", "#efdc72", "#df9df2"]
FEATURES = ["volatility", "drawdown", "beta", "residual risk", "turnover", "jumpiness"]
OUT = Path("public/data")


def fixture():
    rng = np.random.default_rng(SEED)
    labels = ["Layer 1", "Artificial Intelligence", "Memes", "DeFi", "Gaming",
              "Real World Assets", "Infrastructure", "Privacy"]
    leaders = ["BTC", "ETH", "SOL", "LINK", "DOGE", "AVAX", "NEAR", "AAVE", "UNI", "RENDER",
               "PEPE", "ONDO", "XMR", "FET", "SUI", "OP", "ARB", "FIL", "GRT", "IMX"]
    names = ["Bitcoin", "Ethereum", "Solana", "Chainlink", "Dogecoin", "Avalanche", "NEAR Protocol",
             "Aave", "Uniswap", "Render", "Pepe", "Ondo", "Monero", "Artificial Superintelligence",
             "Sui", "Optimism", "Arbitrum", "Filecoin", "The Graph", "Immutable"]
    market = rng.normal(0.001, 0.026, 365)
    factors = rng.normal(0, 1, (7, 365))
    coins, prices = [], []
    for i in range(400):
        group = i % 7
        cap = 1.6e12 / (i + 1) ** 1.46
        beta = [0.72, 0.89, 1.24, 1.13, 0.91, 1.34, 0.46][group]
        noise = [0.011, 0.013, 0.024, 0.017, 0.016, 0.025, 0.009][group]
        returns = market * beta + factors[group] * noise * 1.8 + rng.normal(0, noise, 365)
        if i == 0:
            returns = market.copy()
        baseline = 12 + 49000 / (i + 1) ** 2
        series = baseline * np.exp(np.r_[0, np.cumsum(returns)])
        tags = [labels[group] if rng.random() < [0.8, 0.94, 0.76, 0.55, 0.65, 0.13, 0.36][group]
                else labels[int(rng.integers(8))]]
        if rng.random() < 0.18:
            tags = sorted(set(tags + [labels[int(rng.integers(8))]]))
        coins.append(dict(id=i + 1, symbol=leaders[i] if i < len(leaders) else f"K{i+1:03d}",
                          name=names[i] if i < len(names) else f"Simulated asset {i+1:03d}",
                          rank=i + 1, cap=round(cap), price=round(float(series[-1]), 6),
                          move=round(float(np.expm1(returns[-1]) * 100), 2),
                          volume=round(cap * (0.013 + 0.009 * group)), categories=tags))
        prices.append(series)
    return coins, np.array(prices), {"source": "demo", "asOf": "2026-12-07", "receipts": []}


def distances(features, corr):
    median = np.median(features, axis=0)
    spread = np.subtract(*np.percentile(features, (75, 25), axis=0))
    z = np.clip((features - median) / np.maximum(spread, 1e-9), -4, 4)
    fd = cdist(z, z)
    return z, 0.35 * fd / max(np.percentile(fd, 95), 1e-9) + 0.65 * np.sqrt((1 - corr) / 2)


def embedding(distance):
    squared = distance ** 2
    gram = -0.5 * (squared - squared.mean(0) - squared.mean(1)[:, None] + squared.mean())
    eigenvalues, vectors = eigh(gram, subset_by_index=(len(distance)-2, len(distance)-1))
    coords = vectors[:, ::-1] * np.sqrt(np.maximum(eigenvalues[::-1], 0))
    lo, hi = coords.min(0), coords.max(0)
    return (0.09 + 0.82 * (coords - lo) / np.maximum(hi - lo, 1e-9)).round(5)


def window_inputs(coins, returns, btc_index, factor="default"):
    low, high = np.quantile(returns, (0.01, 0.99), axis=1)
    winsor = np.clip(returns, low[:, None], high[:, None])
    market = (winsor[btc_index] if btc_index is not None and factor == "default" else
              np.average(winsor, weights=[c["cap"] for c in coins], axis=0))
    residual, beta = residualize(winsor, market)
    if factor == "raw":
        residual = winsor
    prices = np.exp(np.column_stack((np.zeros(len(coins)), np.cumsum(returns, axis=1))))
    drawdown = (1 - prices / np.maximum.accumulate(prices, axis=1)).max(axis=1)
    vol = winsor.std(axis=1) * np.sqrt(365)
    features = np.column_stack((np.log(vol + 1e-9), drawdown, beta, residual.std(axis=1),
                                np.log1p([c["volume"]/max(c["cap"], 1) * 100 for c in coins]),
                                np.max(np.abs(winsor), axis=1) / np.maximum(winsor.std(axis=1), 1e-9)))
    return residual, beta, drawdown, vol, features


def partition(method, k, standardized, distance):
    if method == "Hybrid linkage":
        return AgglomerativeClustering(n_clusters=k, metric="precomputed", linkage="average").fit_predict(distance)
    return KMeans(n_clusters=k, n_init=10, random_state=SEED).fit_predict(PCA(n_components=4).fit_transform(standardized))


def fit_window(coins, returns, btc_index, method, k, factor="default"):
    residual, _, _, _, features = window_inputs(coins, returns, btc_index, factor)
    z, distance = distances(features, correlation(residual))
    np.fill_diagonal(distance, 0)
    return partition(method, k, z, distance)


def calculate(coins, prices, days, sizes, names, btc_index):
    rng = np.random.default_rng(SEED + days)
    count = len(coins)
    returns = np.diff(np.log(prices[:, -days-1:]), axis=1)
    residual, beta, drawdown, vol, features = window_inputs(coins, returns, btc_index)
    corr = correlation(residual)
    normalized = prices[:, -days-1:] / prices[:, -days-1:-days] * 100
    z, distance = distances(features, corr)
    np.fill_diagonal(distance, 0)
    scores = []
    for k in range(4, min(len(PALETTE) + 1, count - 1)):
        for method in ("Hybrid linkage", "Feature K-means"):
            labels = partition(method, k, z, distance)
            if 1 < len(np.unique(labels)) < count:
                score = silhouette_score(distance, labels, metric="precomputed")
            else:
                continue
            min_fraction, max_fraction = np.bincount(labels).min()/count, np.bincount(labels).max()/count
            penalty = max(0, max_fraction - 0.35) + max(0, 0.035 - min_fraction) * 3
            scores.append((score - penalty, method, k, labels, score))
    _, method, k, labels, silhouette = max(scores, key=lambda row: row[0])
    order = sorted(range(k), key=lambda i: (-np.sum(labels == i), int(np.flatnonzero(labels == i)[0])))
    labels = np.array([order.index(label) for label in labels])
    xy = embedding(distance)
    clusters = []
    for i in range(k):
        ids = np.flatnonzero(labels == i)
        center = z[ids].mean(axis=0)
        primary = int(np.argmax(abs(center)))
        name = ("Higher " if center[primary] > 0 else "Lower ") + FEATURES[primary]
        if any(c["name"] == name for c in clusters):
            secondary = int(np.argsort(abs(center))[-2])
            name += " / " + FEATURES[secondary]
        clusters.append(dict(id=i, name=name, color=PALETTE[i], size=len(ids), x=float(xy[ids, 0].mean()),
                             y=float(xy[ids, 1].mean()), cap=float(np.median([coins[j]["cap"] for j in ids])),
                             volatility=float(np.median(vol[ids])), beta=float(np.median(beta[ids])),
                             cohesion=cohesion(corr, ids) if len(ids) > 1 else None,
                             members=[coins[j]["id"] for j in ids[:8]],
                             categories={n: sum(n in coins[j]["categories"] for j in ids) for n in names}))
    neighbors = np.argsort(distance, axis=1, kind="stable")
    points = []
    for i, coin in enumerate(coins):
        peers = [int(j) for j in neighbors[i] if j != i][:10]
        same = [j for j in peers if labels[j] == labels[i]]
        matches = sum(bool(set(coin["categories"]).intersection(coins[j]["categories"])) for j in peers)
        points.append(dict(id=coin["id"], cluster=int(labels[i]), x=xy[i, 0], y=xy[i, 1],
                           confidence=len(same) / len(peers), overlap=matches / len(peers),
                           beta=float(beta[i]), volatility=float(vol[i]), drawdown=float(drawdown[i]),
                           peers=[[coins[j]["id"], round(max(0, 1 - distance[i, j]), 4), round(corr[i, j], 4)]
                                  for j in peers]))
    categories = []
    for name in names:
        ids = np.array([i for i, coin in enumerate(coins) if name in coin["categories"]])
        if len(ids) < 8:
            continue
        observed, baseline, p, null_z, null_interval = matched_test(corr, ids, sizes, rng)
        counts = np.bincount(labels[ids], minlength=k)
        spread = int(np.searchsorted(np.cumsum(np.sort(counts)[::-1]), .8 * len(ids))) + 1
        categories.append(dict(name=name, size=len(ids), lift=observed-baseline, observed=observed,
                               baseline=baseline, p=p, z=null_z, nullInterval=null_interval, spread=spread, mix=counts.tolist(),
                               members=[coins[i]["id"] for i in ids]))
    for cat, q in zip(categories, adjust_pvalues([cat["p"] for cat in categories])):
        cat["q"] = float(q)
        cat["verdict"] = ("Real sector" if q <= 0.05 and cat["lift"] >= 0.08 else
                          "Label only" if q > 0.05 and cat["lift"] < 0.04 else "Mixed")
    stability = []
    for _ in range(8):
        subset = np.sort(rng.choice(count, int(count * .8), replace=False))
        time = np.sort(rng.choice(days, int(days * .8), replace=False))
        sample = returns[subset][:, time]
        sub_coins = [coins[j] for j in subset]
        anchor = next((i for i, j in enumerate(subset) if j == btc_index), None)
        if btc_index is not None:
            # Keep an external BTC factor across coin subsamples.
            sub_coins = [*sub_coins, coins[btc_index]] if anchor is None else sub_coins
            if anchor is None:
                sample = np.vstack((sample, returns[btc_index, time]))
                anchor = len(sub_coins) - 1
        pred = fit_window(sub_coins, sample, anchor, method, k)[:len(subset)]
        stability.append(adjusted_rand_score(labels[subset], pred))
    split = [fit_window(coins, half, btc_index, method, k) for half in np.array_split(returns, 2, axis=1)]
    sensitivity = {factor: float(adjusted_rand_score(labels, fit_window(coins, returns, btc_index, method, k, factor)))
                   for factor in ("raw", "cap")}
    membership = {c["name"]: c["size"] for c in categories}
    primary = [min((tag for tag in c["categories"] if tag in membership),
                   key=lambda tag: (membership[tag], tag), default="") for c in coins]
    tagged = [i for i, tag in enumerate(primary) if tag]
    taxonomy_agreement = (float(normalized_mutual_info_score(labels[tagged], [primary[i] for i in tagged]))
                          if tagged else None)
    comparison = tagged if tagged else np.arange(count)
    comparison_labels = labels[comparison]
    return dict(days=days, points=points, clusters=clusters, categories=sorted(categories, key=lambda x: -x["lift"]),
                validation=dict(stability=float(np.mean(stability)), silhouette=float(silhouette),
                                splitHalf=float(adjusted_rand_score(*split)),
                                sizeAgreement=float(normalized_mutual_info_score(comparison_labels, sizes[comparison])),
                                randomAgreement=float(normalized_mutual_info_score(comparison_labels, rng.permutation(comparison_labels))),
                                sensitivity=sensitivity, taxonomyAgreement=taxonomy_agreement, method=method, candidates=[dict(method=m, k=n, score=float(s)) for _,m,n,_,s in scores])), residual, normalized


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n")
    temporary.replace(path)


def build(coins, prices, meta):
    if len(coins) < 30:
        raise ValueError("At least 30 coins with aligned history are required")
    sizes = np.empty(len(coins), dtype=int)
    sizes[np.argsort([c["cap"] for c in coins], kind="stable")] = np.arange(len(coins))*5//len(coins)
    names = sorted({n for c in coins for n in c["categories"]})
    btc = next((i for i,c in enumerate(coins) if c["symbol"] == "BTC"), None)
    windows = [d for d in WINDOWS if prices.shape[1] > d]
    if not windows:
        raise ValueError("No supported window in aligned history")
    source = meta["source"]
    destination = Path("data/review") if source == "cmc" else OUT
    panels = {}
    for days in windows:
        panel, returns, baseline = calculate(coins, prices, days, sizes, names, btc)
        panels[str(days)] = panel
        write_json(destination / f"{source}-{days}.json", dict(residual=returns.round(7).tolist(),
                                                               series=baseline.round(3).tolist()))
    verdict_stability = {}
    for panel in panels.values():
        for category in panel["categories"]:
            verdict_stability.setdefault(category["name"], {})[str(panel["days"])] = category["verdict"]
    for panel in panels.values():
        for category in panel["categories"]:
            comparisons = verdict_stability[category["name"]]
            category["consistentWindows"] = sorted(int(days) for days, verdict in comparisons.items()
                                                   if verdict == category["verdict"])
    snapshot = dict(meta={**meta, "windows": windows, "seed": SEED, "factor": "BTC" if btc is not None else "cap-weighted universe"},
                    coins=coins, panels=panels)
    write_json(destination / f"{source}.json", snapshot)
    if source == "cmc":
        primary = panels["90"]
        problems = []
        if primary["validation"]["stability"] < 0.4:
            problems.append("90-day cluster stability is below 0.40")
        if not any(category["q"] <= 0.05 and category["lift"] > 0 for category in primary["categories"]):
            problems.append("no 90-day category has significant positive lift")
        if problems:
            raise SystemExit("Snapshot review required: " + "; ".join(problems) + ". See data/review/cmc.json.")
        for artifact in [*(f"cmc-{days}.json" for days in windows), "cmc.json"]:
            write_json(OUT / artifact, json.loads((destination / artifact).read_text()))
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
        dataset = fixture()
    build(*dataset)


if __name__ == "__main__":
    main()
