"""Market-adjusted statistics shared by demo and CMC runs."""
import numpy as np


def residualize(returns, market):
    x = market - market.mean()
    y = returns - returns.mean(axis=1, keepdims=True)
    beta = y @ x / max(x @ x, 1e-12)
    return y - beta[:, None] * x, beta


def correlation(returns):
    centered = returns - returns.mean(axis=1, keepdims=True)
    unit = centered / np.maximum(np.linalg.norm(centered, axis=1, keepdims=True), 1e-12)
    return np.clip(unit @ unit.T, -1, 1)


def cohesion(matrix, indices):
    block = matrix[np.ix_(indices, indices)]
    return float(block[np.triu_indices(len(indices), 1)].mean())


def matched_test(matrix, indices, buckets, rng, draws=399):
    observed = cohesion(matrix, indices)
    strata = [(np.flatnonzero(buckets == b), int(np.sum(buckets[indices] == b)))
              for b in np.unique(buckets[indices])]
    null = np.array([cohesion(matrix, np.concatenate(
        [rng.choice(pool, count, replace=False) for pool, count in strata]))
        for _ in range(draws)])
    mean = float(null.mean())
    std = float(null.std(ddof=1))
    z = (observed - mean) / std if std > 1e-12 else None
    interval = [float(value) for value in np.quantile(null, (.025, .975))]
    return observed, mean, (1 + int(np.sum(null >= observed - 1e-12))) / (draws + 1), z, interval


def adjust_pvalues(values):
    p = np.asarray(values, dtype=float)
    order = np.argsort(p)
    ranks = np.arange(1, len(p) + 1)
    corrected = np.empty_like(p)
    corrected[order] = np.minimum(np.minimum.accumulate((p[order] * len(p) / ranks)[::-1])[::-1], 1)
    return corrected
