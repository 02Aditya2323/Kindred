"""Candidate partitions, model selection and plain-language cluster names."""
import numpy as np
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score

from .config import FEATURES, PALETTE, SEED, TRAITS
from .metrics import cohesion

METHODS = ("Hybrid linkage", "Feature K-means")
MIN_CLUSTER = 5


def partition(method, k, z, distance):
    if method == "Hybrid linkage":
        return AgglomerativeClustering(n_clusters=k, metric="precomputed", linkage="average").fit_predict(distance)
    return KMeans(n_clusters=k, n_init=10, random_state=SEED).fit_predict(PCA(n_components=4).fit_transform(z))


def select(z, distance):
    """Score every (method, k) on hybrid silhouette, penalising tiny and dominant clusters."""
    count = len(distance)
    scores = []
    for k in range(4, min(len(PALETTE) + 1, count - 1)):
        for method in METHODS:
            labels = partition(method, k, z, distance)
            if not 1 < len(np.unique(labels)) < count:
                continue
            silhouette = silhouette_score(distance, labels, metric="precomputed")
            sizes = np.bincount(labels) / count
            if np.bincount(labels).min() < MIN_CLUSTER:
                # A cluster of one or two outliers explains nothing and breaks the map legend.
                continue
            penalty = max(0, sizes.max() - 0.35) + max(0, 0.035 - sizes.min()) * 3
            scores.append(dict(score=silhouette - penalty, silhouette=float(silhouette), method=method, k=k, labels=labels))
    best = max(scores, key=lambda row: row["score"])
    labels = best["labels"]
    # Number clusters by size so colours and shapes stay stable across windows.
    order = sorted(range(best["k"]), key=lambda i: (-np.sum(labels == i), int(np.flatnonzero(labels == i)[0])))
    best["labels"] = np.array([order.index(label) for label in labels])
    candidates = [dict(method=r["method"], k=r["k"], score=r["silhouette"]) for r in scores]
    return best, candidates


def trait(center, index):
    high, low = TRAITS[FEATURES[index]]
    return high if center[index] > 0 else low


def signature(ids, coins, names, minimum_share=0.3, minimum_ratio=1.8):
    """The category most over-represented in a cluster, if one stands out."""
    total = len(coins)
    best = None
    for name in names:
        inside = sum(name in coins[j]["categories"] for j in ids)
        overall = sum(name in c["categories"] for c in coins)
        if inside < 3 or not overall:
            continue
        share, ratio = inside / len(ids), (inside / len(ids)) / (overall / total)
        if share >= minimum_share and ratio >= minimum_ratio and (best is None or ratio > best[1]):
            best = (name, ratio, share)
    return best


def describe(labels, inputs, coins, names, xy):
    z, corr, vol, beta = inputs["z"], inputs["corr"], inputs["vol"], inputs["beta"]
    clusters, used = [], set()
    for i in range(labels.max() + 1):
        ids = np.flatnonzero(labels == i)
        center = z[ids].mean(axis=0)
        ranked = np.argsort(-np.abs(center))
        name = trait(center, ranked[0])
        if name in used:
            name = f"{name}, {trait(center, ranked[1]).lower()}"
        used.add(name)
        sig = signature(ids, coins, names)
        clusters.append(dict(
            id=i, name=name, color=PALETTE[i], size=len(ids),
            x=float(xy[ids, 0].mean()), y=float(xy[ids, 1].mean()),
            cap=float(np.median([coins[j]["cap"] for j in ids])),
            volatility=float(np.median(vol[ids])), beta=float(np.median(beta[ids])),
            cohesion=cohesion(corr, ids) if len(ids) > 1 else None,
            traits=[dict(feature=FEATURES[f], z=round(float(center[f]), 3)) for f in ranked[:3]],
            signature=dict(category=sig[0], ratio=round(sig[1], 2), share=round(sig[2], 3)) if sig else None,
            members=[coins[j]["id"] for j in ids[:8]],
            categories={n: int(sum(n in coins[j]["categories"] for j in ids)) for n in names}))
    return clusters
