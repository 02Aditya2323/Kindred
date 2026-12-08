"""Do CMC categories move together more than size-matched random groups?"""
import numpy as np

from .config import CATEGORY_MIN_MEMBERS, LABEL_ONLY_LIFT, NULL_DRAWS, REAL_SECTOR
from .metrics import adjust_pvalues, matched_test


def verdict(q, lift):
    if q <= REAL_SECTOR["q"] and lift >= REAL_SECTOR["lift"]:
        return "Real sector"
    if q > REAL_SECTOR["q"] and lift < LABEL_ONLY_LIFT:
        return "Label only"
    return "Mixed"


def test(coins, corr, labels, sizes, names, kinds, rng):
    k = labels.max() + 1
    results = []
    for name in names:
        ids = np.array([i for i, coin in enumerate(coins) if name in coin["categories"]])
        if len(ids) < CATEGORY_MIN_MEMBERS:
            continue
        observed, baseline, p, z, interval = matched_test(corr, ids, sizes, rng, draws=NULL_DRAWS)
        counts = np.bincount(labels[ids], minlength=k)
        spread = int(np.searchsorted(np.cumsum(np.sort(counts)[::-1]), .8 * len(ids))) + 1
        results.append(dict(name=name, kind=kinds.get(name, "sector"), size=len(ids), lift=observed - baseline,
                            observed=observed, baseline=baseline, p=p, z=z, nullInterval=interval, spread=spread,
                            mix=counts.tolist(), members=[coins[i]["id"] for i in ids]))
    # Correct across every tested category at once, whatever its kind.
    for result, q in zip(results, adjust_pvalues([r["p"] for r in results])):
        result["q"] = float(q)
        result["verdict"] = verdict(result["q"], result["lift"])
    return sorted(results, key=lambda r: -r["lift"])


def mark_consistency(panels):
    """Record the windows in which each category keeps the same verdict."""
    seen = {}
    for panel in panels.values():
        for category in panel["categories"]:
            seen.setdefault(category["name"], {})[panel["days"]] = category["verdict"]
    for panel in panels.values():
        for category in panel["categories"]:
            category["consistentWindows"] = sorted(d for d, v in seen[category["name"]].items() if v == category["verdict"])
