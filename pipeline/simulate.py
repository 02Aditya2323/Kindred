"""Seeded 400-asset market used for the offline demo and for tests."""
import numpy as np

from .config import HISTORY_CANDLES, SEED

LABELS = ["Layer 1", "Artificial Intelligence", "Memes", "DeFi", "Gaming", "Real World Assets", "Infrastructure", "Privacy"]
LEADERS = ["BTC", "ETH", "SOL", "LINK", "DOGE", "AVAX", "NEAR", "AAVE", "UNI", "RENDER",
           "PEPE", "ONDO", "XMR", "FET", "SUI", "OP", "ARB", "FIL", "GRT", "IMX"]
NAMES = ["Bitcoin", "Ethereum", "Solana", "Chainlink", "Dogecoin", "Avalanche", "NEAR Protocol",
         "Aave", "Uniswap", "Render", "Pepe", "Ondo", "Monero", "Artificial Superintelligence",
         "Sui", "Optimism", "Arbitrum", "Filecoin", "The Graph", "Immutable"]


def fixture(count=400, days=HISTORY_CANDLES - 1):
    rng = np.random.default_rng(SEED)
    market = rng.normal(0.001, 0.026, days)
    factors = rng.normal(0, 1, (7, days))
    coins, prices = [], []
    for i in range(count):
        group = i % 7
        cap = 1.6e12 / (i + 1) ** 1.46
        beta = [0.72, 0.89, 1.24, 1.13, 0.91, 1.34, 0.46][group]
        noise = [0.011, 0.013, 0.024, 0.017, 0.016, 0.025, 0.009][group]
        returns = market * beta + factors[group] * noise * 1.8 + rng.normal(0, noise, days)
        if i == 0:
            returns = market.copy()
        baseline = 12 + 49000 / (i + 1) ** 2
        series = baseline * np.exp(np.r_[0, np.cumsum(returns)])
        tags = [LABELS[group] if rng.random() < [0.8, 0.94, 0.76, 0.55, 0.65, 0.13, 0.36][group]
                else LABELS[int(rng.integers(8))]]
        if rng.random() < 0.18:
            tags = sorted(set(tags + [LABELS[int(rng.integers(8))]]))
        coins.append(dict(id=i + 1, symbol=LEADERS[i] if i < len(LEADERS) else f"K{i+1:03d}",
                          name=NAMES[i] if i < len(NAMES) else f"Simulated asset {i+1:03d}",
                          rank=i + 1, cap=round(cap), price=round(float(series[-1]), 6),
                          move=round(float(np.expm1(returns[-1]) * 100), 2),
                          volume=round(cap * (0.013 + 0.009 * group)), categories=tags))
        prices.append(series)
    meta = {"source": "demo", "asOf": "2026-12-07", "receipts": [], "categoryKinds": {n: "sector" for n in LABELS}}
    return coins, np.array(prices), meta
