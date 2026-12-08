"""Turn CMC listing tags into testable categories.

CMC tags mix real sectors (DeFi, Memes) with chain ecosystems, investor portfolios,
exchange programs and editorial labels. Kindred tests the first three kinds separately,
because "do a16z-backed tokens move together" is a different question from
"does DeFi move together", and drops the rest.
"""
import re

STABLE_TAGS = {"stablecoin", "stablecoins", "usd-stablecoin", "eur-stablecoin", "asset-backed-stablecoin",
               "fiat-stablecoin", "algorithmic-stablecoin", "yield-bearing-stablecoin"}
WRAPPED_TAGS = {"wrapped-tokens", "wrapped", "bridged-tokens", "liquid-staking-tokens", "liquid-staking",
                "liquid-restaking-tokens", "rebase", "rehypothecated-crypto"}
STABLE_SYMBOLS = {"USDT", "USDC", "DAI", "USDE", "FDUSD", "TUSD", "PYUSD", "USD1", "USDD", "RLUSD"}
WRAPPED_SYMBOLS = {"WBTC", "STETH", "WSTETH", "WETH", "WEETH", "CBBTC", "RETH", "BTCB"}

# Exchange programs, launchpads and editorial labels say nothing about what a token does.
DROP = re.compile(r"(^binance-(listing|alpha|liquidity|hodler|launch)|airdrop|launchpad|launchpool|^made-in-|"
                  r"alt-season|alleged-sec|sec-cftc|yearbook|bankruptcy|^mineable$|^pow$|^pos$|^sha-256$|"
                  r"^scrypt$|placeholder|^ftx-|reserve$|^state-channel$|^medium-of-exchange$|^platform$|"
                  r"^store-of-value$|^governance$|^dao$|^web3$|^smart-contracts$|^staking$|stablecoin)")


def normalize(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def kind(slug):
    if DROP.search(slug):
        return None
    if slug.endswith("-portfolio"):
        return "backer"
    if slug.endswith("-ecosystem"):
        return "ecosystem"
    return "sector"


def excluded(symbol, tags):
    """Stablecoins and wrapped copies track another asset, so they would fake cohesion."""
    if tags & STABLE_TAGS or symbol.upper() in STABLE_SYMBOLS:
        return "Stablecoin"
    if tags & WRAPPED_TAGS or symbol.upper() in WRAPPED_SYMBOLS:
        return "Wrapped or staked copy"
    return None


def names(definitions):
    """Map tag slugs to CMC category display names using the categories endpoint."""
    lookup = {}
    for item in definitions:
        for label in (item.get("name"), item.get("title")):
            if label:
                lookup.setdefault(normalize(label), item["name"])
    # Slugs whose word order differs from the category name.
    aliases = {"collectibles-nfts": "nfts-collectibles", "decentralized-exchange-dex-token": "decentralized-exchange-dex",
               "real-world-assets-protocols": "real-world-assets"}
    for slug, target in aliases.items():
        if target in lookup:
            lookup.setdefault(slug, lookup[target])
    return lookup


def descriptions(definitions):
    """CMC's own one-paragraph description for each category name."""
    return {item["name"]: item["description"].strip() for item in definitions
            if item.get("name") and isinstance(item.get("description"), str) and item["description"].strip()}


def display(slug, lookup):
    if slug in lookup:
        return lookup[slug]
    words = slug.replace("-", " ").split()
    return " ".join(w.upper() if len(w) <= 3 and w not in {"and", "the"} else w.capitalize() for w in words)


def assign(coins, tag_sets, lookup, minimum, limit, max_share=0.6):
    """Attach category names to coins; return {name: kind} for the categories worth testing."""
    counts = {}
    for tags in tag_sets:
        for slug in tags:
            if kind(slug):
                counts[slug] = counts.get(slug, 0) + 1
    # A tag on most of the universe (e.g. "Binance Ecosystem") cannot separate anything.
    ceiling = max_share * len(coins)
    chosen = sorted((slug for slug, n in counts.items() if minimum <= n <= ceiling),
                    key=lambda s: (-counts[s], s))[:limit]
    kinds = {}
    for slug in chosen:
        kinds[display(slug, lookup)] = kind(slug)
    for coin, tags in zip(coins, tag_sets):
        coin["categories"] = sorted({display(slug, lookup) for slug in tags if slug in chosen})
    return kinds
