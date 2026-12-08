"""Constants shared by every pipeline stage. Change thresholds here, not inline."""
from pathlib import Path

SCHEMA = 2
SEED = 33
# CMC returns at most 365 daily candles per request, which gives 364 returns.
WINDOWS = (30, 90, 180, 360)
HISTORY_CANDLES = 365
PALETTE = ["#d3fb71", "#74cffa", "#f293ad", "#ffb96b", "#ada2ff", "#6ce0b8", "#efdc72", "#df9df2"]
FEATURES = ["volatility", "drawdown", "beta", "residual risk", "turnover", "jumpiness"]
# Plain trait words for each feature, as (above universe, below universe).
TRAITS = {
    "volatility": ("Volatile", "Steady"),
    "drawdown": ("Deep drawdown", "Shallow drawdown"),
    "beta": ("High beta", "Low beta"),
    "residual risk": ("Idiosyncratic", "Market-tracking"),
    "turnover": ("High turnover", "Thin turnover"),
    "jumpiness": ("Jump-prone", "Smooth"),
}

FEATURE_WEIGHT = 0.35          # share of the hybrid distance taken by risk features
UNIVERSE_TARGET = 400
# 500 CMC listings yield about 330 non-stable, liquid assets with a full year of candles.
UNIVERSE_MINIMUM = 300
MIN_VOLUME_USD = 1e6
PEG_DAILY_VOL = 0.002          # daily log-return std below this means a fiat-pegged token
CATEGORY_MIN_MEMBERS = 8
CATEGORY_MAX_TESTED = 60
NULL_DRAWS = 399
STABILITY_RESAMPLES = 8
REAL_SECTOR = dict(q=0.05, lift=0.08)
LABEL_ONLY_LIFT = 0.04
STABILITY_GATE = 0.40
CREDIT_RESERVE = 0.20          # keep this share of the monthly CMC allowance untouched

PUBLIC = Path("public/data")
REVIEW = Path("data/review")
RAW = Path("data/raw")
