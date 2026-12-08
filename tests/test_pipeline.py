import numpy as np

from pipeline import taxonomy
from pipeline.clusters import select
from pipeline.features import prepare
from pipeline.simulate import fixture


def test_taxonomy_kinds_and_drops():
    assert taxonomy.kind("a16z-portfolio") == "backer"
    assert taxonomy.kind("solana-ecosystem") == "ecosystem"
    assert taxonomy.kind("memes") == "sector"
    for noise in ("binance-listing", "binance-alpha-airdrops", "made-in-america", "stablecoin", "mineable"):
        assert taxonomy.kind(noise) is None


def test_stablecoins_and_wrapped_copies_are_excluded():
    assert taxonomy.excluded("USDT", set()) == "Stablecoin"
    assert taxonomy.excluded("XYZ", {"usd-stablecoin"}) == "Stablecoin"
    assert taxonomy.excluded("WBTC", set()) == "Wrapped or staked copy"
    assert taxonomy.excluded("SOL", {"layer-1"}) is None


def test_assign_skips_tags_on_most_of_the_universe():
    coins = [dict(categories=[]) for _ in range(20)]
    tags = [{"binance-ecosystem", "memes" if i < 9 else "defi"} for i in range(20)]
    kinds = taxonomy.assign(coins, tags, {"memes": "Memes", "defi": "DeFi"}, minimum=8, limit=10)
    assert kinds == {"DeFi": "sector", "Memes": "sector"}
    assert coins[0]["categories"] == ["Memes"]


def test_btc_anchor_keeps_a_real_residual():
    coins, prices, _ = fixture(count=40, days=60)
    returns = np.diff(np.log(prices), axis=1)
    inputs = prepare(coins, returns, anchor=0)
    assert np.std(inputs["residual"][0]) > 0
    assert np.isclose(inputs["beta"][0], 1)


def test_selected_partition_has_no_tiny_clusters():
    coins, prices, _ = fixture(count=80, days=90)
    inputs = prepare(coins, np.diff(np.log(prices), axis=1), anchor=0)
    best, candidates = select(inputs["z"], inputs["distance"])
    assert np.bincount(best["labels"]).min() >= 5
    assert candidates


def test_category_descriptions_skip_blank_text():
    about = taxonomy.descriptions([{"name": "Memes", "description": " Meme coins. "}, {"name": "X", "description": ""},
                                   {"name": "Y"}])
    assert about == {"Memes": "Meme coins."}


def test_evidence_curl_never_contains_a_key():
    from pipeline.evidence import curl
    line = curl("/v5/cryptocurrency/ohlcv/historical", {"id": 1, "count": 365})
    assert "$CMC_API_KEY" in line and "count=365" in line
