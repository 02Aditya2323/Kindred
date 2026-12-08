"""Per-window inputs: market-adjusted residuals, risk features, hybrid distance and the 2-D map."""
import numpy as np
from scipy.linalg import eigh
from scipy.spatial.distance import cdist

from .config import FEATURE_WEIGHT
from .metrics import correlation, residualize


def window_inputs(coins, returns, anchor, factor="default"):
    """Winsorize returns, remove the market factor and compute six risk and liquidity features.

    factor: "default" regresses on BTC (or the cap-weighted universe when BTC is absent),
    "cap" always uses the cap-weighted universe, "raw" keeps unadjusted returns.
    """
    low, high = np.quantile(returns, (0.01, 0.99), axis=1)
    winsor = np.clip(returns, low[:, None], high[:, None])
    if anchor is not None and factor == "default":
        market = winsor[anchor]
    else:
        market = np.average(winsor, weights=[c["cap"] for c in coins], axis=0)
    residual, beta = residualize(winsor, market)
    if anchor is not None and factor == "default":
        # BTC's residual on itself is all zeros, which would isolate it in a cluster of one.
        # Measure it against the cap-weighted rest of the market instead.
        weights = np.array([c["cap"] for c in coins], dtype=float)
        weights[anchor] = 0
        rest = np.average(winsor, weights=weights, axis=0)
        own, _ = residualize(winsor[anchor:anchor + 1], rest)
        residual[anchor] = own[0]
    if factor == "raw":
        residual = winsor
    prices = np.exp(np.column_stack((np.zeros(len(coins)), np.cumsum(returns, axis=1))))
    drawdown = (1 - prices / np.maximum.accumulate(prices, axis=1)).max(axis=1)
    vol = winsor.std(axis=1) * np.sqrt(365)
    turnover = np.log1p([c["volume"] / max(c["cap"], 1) * 100 for c in coins])
    jumps = np.max(np.abs(winsor), axis=1) / np.maximum(winsor.std(axis=1), 1e-9)
    features = np.column_stack((np.log(vol + 1e-9), drawdown, beta, residual.std(axis=1), turnover, jumps))
    return dict(residual=residual, beta=beta, drawdown=drawdown, vol=vol, features=features)


def distances(features, corr):
    """Robust-z features blended with residual-correlation distance. Returns (z, distance)."""
    median = np.median(features, axis=0)
    spread = np.subtract(*np.percentile(features, (75, 25), axis=0))
    z = np.clip((features - median) / np.maximum(spread, 1e-9), -4, 4)
    fd = cdist(z, z)
    distance = FEATURE_WEIGHT * fd / max(np.percentile(fd, 95), 1e-9) + (1 - FEATURE_WEIGHT) * np.sqrt((1 - corr) / 2)
    np.fill_diagonal(distance, 0)
    return z, distance


def prepare(coins, returns, anchor, factor="default"):
    inputs = window_inputs(coins, returns, anchor, factor)
    inputs["corr"] = correlation(inputs["residual"])
    inputs["z"], inputs["distance"] = distances(inputs["features"], inputs["corr"])
    return inputs


def embedding(distance):
    """Classical MDS to two axes, scaled into the 0.09-0.91 box the atlas draws."""
    squared = distance ** 2
    gram = -0.5 * (squared - squared.mean(0) - squared.mean(1)[:, None] + squared.mean())
    eigenvalues, vectors = eigh(gram, subset_by_index=(len(distance) - 2, len(distance) - 1))
    coords = vectors[:, ::-1] * np.sqrt(np.maximum(eigenvalues[::-1], 0))
    # Fix the sign of each axis so the map does not flip between runs or windows.
    coords *= np.sign(coords[np.argmax(np.abs(coords), axis=0), [0, 1]])
    lo, hi = coords.min(0), coords.max(0)
    return (0.09 + 0.82 * (coords - lo) / np.maximum(hi - lo, 1e-9)).round(5)
