"""Checks that tell a reader how much to trust a window's clusters."""
import numpy as np
from sklearn.metrics import adjusted_rand_score, normalized_mutual_info_score

from .clusters import partition
from .config import STABILITY_RESAMPLES
from .features import prepare


def refit(coins, returns, anchor, method, k, factor="default"):
    inputs = prepare(coins, returns, anchor, factor)
    return partition(method, k, inputs["z"], inputs["distance"])


def stability(coins, returns, anchor, labels, method, k, rng):
    """Mean ARI between the chosen partition and refits on 80% of assets and 80% of days."""
    count, days = returns.shape
    scores = []
    for _ in range(STABILITY_RESAMPLES):
        subset = np.sort(rng.choice(count, int(count * .8), replace=False))
        time = np.sort(rng.choice(days, int(days * .8), replace=False))
        sample, sub_coins = returns[subset][:, time], [coins[j] for j in subset]
        position = next((i for i, j in enumerate(subset) if j == anchor), None)
        if anchor is not None and position is None:
            # Keep the BTC factor available even when BTC itself is not sampled.
            sample = np.vstack((sample, returns[anchor, time]))
            sub_coins = [*sub_coins, coins[anchor]]
            position = len(sub_coins) - 1
        predicted = refit(sub_coins, sample, position, method, k)[:len(subset)]
        scores.append(adjusted_rand_score(labels[subset], predicted))
    return float(np.mean(scores))


def summary(coins, returns, anchor, labels, method, k, silhouette, sizes, categories, candidates, rng):
    halves = [refit(coins, half, anchor, method, k) for half in np.array_split(returns, 2, axis=1)]
    sensitivity = {factor: float(adjusted_rand_score(labels, refit(coins, returns, anchor, method, k, factor)))
                   for factor in ("raw", "cap")}
    membership = {c["name"]: c["size"] for c in categories}
    primary = [min((t for t in c["categories"] if t in membership), key=lambda t: (membership[t], t), default="")
               for c in coins]
    tagged = [i for i, tag in enumerate(primary) if tag]
    comparison = np.array(tagged) if tagged else np.arange(len(coins))
    return dict(
        method=method, k=k, silhouette=float(silhouette),
        stability=stability(coins, returns, anchor, labels, method, k, rng),
        splitHalf=float(adjusted_rand_score(*halves)), sensitivity=sensitivity,
        taxonomyAgreement=float(normalized_mutual_info_score(labels[tagged], [primary[i] for i in tagged])) if tagged else None,
        sizeAgreement=float(normalized_mutual_info_score(labels[comparison], sizes[comparison])),
        randomAgreement=float(normalized_mutual_info_score(labels[comparison], rng.permutation(labels[comparison]))),
        candidates=candidates)
