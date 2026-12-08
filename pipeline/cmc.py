"""Fetch/cache CMC inputs. Request credentials are kept outside receipts."""
import hashlib
import json
import math
import os
import time
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np

from . import taxonomy
from .config import (CATEGORY_MAX_TESTED, CATEGORY_MIN_MEMBERS, CREDIT_RESERVE, HISTORY_CANDLES, MIN_VOLUME_USD,
                     PEG_DAILY_VOL, RAW as ROOT, UNIVERSE_MINIMUM, UNIVERSE_TARGET)

BASE = "https://pro-api.coinmarketcap.com"
KEY = "/v1/key/info"
LISTINGS = "/v3/cryptocurrency/listings/latest"
HISTORY = "/v5/cryptocurrency/ohlcv/historical"
CATEGORIES = "/v1/cryptocurrency/categories"
REGIME = ["/v1/global-metrics/quotes/latest", "/v3/fear-and-greed/latest", "/v3/index/cmc100-latest"]


class CmcError(RuntimeError):
    pass


class Client:
    def __init__(self, refresh=False):
        self.key = os.environ.get("CMC_API_KEY")
        self.refresh = refresh
        self.receipts = {}
        self.last = 0
        self.budget = None
        self.charged = 0
        self.interval = 1.25

    def get(self, endpoint, params=None, fresh=False, reserve=0):
        params = params or {}
        query = urlencode(sorted(params.items()))
        identity = hashlib.sha256(f"{endpoint}?{query}".encode()).hexdigest()
        file = ROOT / (identity + ".json")
        if not fresh and not self.refresh and file.exists():
            cached = json.loads(file.read_text())
            self.receipts[cached["receipt"]["id"]] = cached["receipt"]
            return cached["body"]["data"]
        if not self.key:
            raise CmcError("Set CMC_API_KEY in the environment to fetch uncached responses.")
        if endpoint != KEY and self.budget is None:
            info = self.get(KEY, fresh=True)
            month = info.get("usage", {}).get("current_month", {})
            plan = info.get("plan", {})
            remaining = month.get("credits_left")
            limit = plan.get("credit_limit_monthly")
            if not isinstance(remaining, int) or not isinstance(limit, int) or limit <= 0:
                raise CmcError("Unable to verify the monthly credit allowance.")
            self.budget = self.charged + max(0, remaining - math.ceil(limit * CREDIT_RESERVE))
            per_minute = plan.get("rate_limit_minute")
            if isinstance(per_minute, int) and per_minute > 1:
                self.interval = max(self.interval, 60 / (per_minute - 1))
        if self.budget is not None and self.charged + reserve > self.budget:
            raise CmcError("Credit guard paused requests. Cached calls remain available.")
        request = Request(f"{BASE}{endpoint}" + (f"?{query}" if query else ""),
                          headers={"X-CMC_PRO_API_KEY": self.key, "Accept": "application/json"})
        for attempt in range(4):
            time.sleep(max(0, self.last + self.interval - time.monotonic()))
            self.last = time.monotonic()
            try:
                with urlopen(request, timeout=30) as response:
                    status, raw = response.status, response.read()
            except HTTPError as error:
                status, raw = error.code, error.read()
            except (URLError, TimeoutError):
                if attempt == 3:
                    raise CmcError(f"{endpoint}: network unavailable") from None
                time.sleep(2 ** attempt)
                continue
            try:
                body = json.loads(raw)
            except ValueError:
                body = {}
            info = body.get("status", {})
            credits = info.get("credit_count")
            self.charged += int(credits or 0)
            stamp = info.get("timestamp") or datetime.now(timezone.utc).isoformat()
            receipt_id = hashlib.sha256(f"{identity}:{stamp}:{attempt}".encode()).hexdigest()[:16]
            sample = body.get("data")
            if isinstance(sample, list):
                sample = sample[:1]
            excerpt = json.dumps({"status": info, "data": sample}, separators=(",", ":"))
            receipt = dict(id=receipt_id, endpoint=endpoint, params=params, status=status, credits=credits,
                           time=stamp, latency=round((time.monotonic()-self.last)*1000),
                           excerpt=(excerpt.replace(self.key, "[redacted]")[:6000] if endpoint != KEY else
                                    json.dumps({"status": status, "credit_count": credits})))
            self.receipts[receipt_id] = receipt
            ROOT.mkdir(parents=True, exist_ok=True)
            with (ROOT / "requests.jsonl").open("a") as log:
                log.write(json.dumps(receipt) + "\n")
            if status == 200 and not int(info.get("error_code") or 0) and "data" in body:
                if endpoint != KEY:
                    temporary = file.with_suffix(".tmp")
                    temporary.write_text(json.dumps({"receipt": receipt, "body": body}))
                    temporary.replace(file)
                return body["data"]
            if status != 429 and status < 500 or attempt == 3:
                raise CmcError(f"{endpoint}: HTTP {status}")
            time.sleep(2 ** attempt)


def history(client, coin, end, count=HISTORY_CANDLES):
    """Daily closes keyed by UTC date. Row index 3 is close and index 6 is the candle open time."""
    rows = client.get(HISTORY, {"id": coin, "interval": "1d", "time_end": end.isoformat() + "T23:59:59Z",
                               "count": count}, reserve=math.ceil(count / 100))
    return {row[6][:10]: float(row[3]) for row in rows
            if row[6][:10] <= end.isoformat() and row[3] is not None and row[3] > 0}


def usd_quote(row):
    quotes = row.get("quote", [])
    if isinstance(quotes, dict):
        return quotes.get("USD", {})
    return next((q for q in quotes if q.get("id") == 2781 or q.get("symbol") == "USD"), {})


def tag_set(row):
    return {tag if isinstance(tag, str) else tag.get("slug", "") for tag in row.get("tags") or []}


def regime(client):
    values = {}
    fields = (("dominance", "btc_dominance"), ("fear", "value"), ("indexMove", "value_24h_percentage_change"))
    for endpoint, (field, response_field) in zip(REGIME, fields):
        try:
            values[field] = client.get(endpoint, reserve=1).get(response_field)
        except CmcError as exc:
            print(exc)
            values[field] = None
    return values


def ingest(limit, refresh, probe, as_of=None):
    client = Client(refresh)
    if not 30 <= limit <= 5000:
        raise CmcError("Candidate listing limit must be between 30 and 5000.")
    end = as_of or datetime.now(timezone.utc).date() - timedelta(days=1)
    if end >= datetime.now(timezone.utc).date():
        raise CmcError("The history end date must be a completed UTC day.")
    listings = client.get(LISTINGS, {"limit": limit, "convert": "USD"}, reserve=math.ceil(limit / 250))
    btc = history(client, 1, end)
    dates = [(end - timedelta(days=d)).isoformat() for d in range(HISTORY_CANDLES - 1, -1, -1)]
    short = dates[-181:]
    if not all(date in btc for date in short):
        raise CmcError("BTC history has gaps in the required 180-day window.")
    definitions = client.get(CATEGORIES, {"limit": 1000}, reserve=6)
    if probe:
        regime(client)
        print(f"{len(listings)} listings, {len(btc)} BTC closes, {len(definitions)} taxonomy entries")
        for receipt in client.receipts.values():
            print(receipt["endpoint"], receipt["status"], receipt["credits"])
        return None

    pools = {"full": [], "short": []}
    exclusions = {"Stablecoin": 0, "Wrapped or staked copy": 0, "Low liquidity": 0, "Incomplete history": 0}
    for row in listings:
        tags = tag_set(row)
        quote = usd_quote(row)
        reason = taxonomy.excluded(row["symbol"], tags)
        if reason:
            exclusions[reason] += 1
            continue
        if (quote.get("volume_24h") or 0) < MIN_VOLUME_USD or not quote.get("market_cap"):
            exclusions["Low liquidity"] += 1
            continue
        try:
            series = btc if row["id"] == 1 else history(client, row["id"], end)
        except CmcError as exc:
            if "Credit guard" in str(exc):
                raise
            print(exc)
            exclusions["Incomplete history"] += 1
            continue
        if not all(date in series for date in short):
            exclusions["Incomplete history"] += 1
            continue
        if np.std(np.diff(np.log([series[date] for date in short]))) < PEG_DAILY_VOL:
            # Untagged fiat-pegged tokens (tokenized dollars, new stablecoins) fake perfect cohesion.
            exclusions["Stablecoin"] += 1
            continue
        coin = dict(id=row["id"], symbol=row["symbol"], name=row["name"], slug=row.get("slug"),
                    rank=row.get("cmc_rank") or len(pools["short"]) + 1, cap=quote["market_cap"],
                    volume=quote["volume_24h"], price=quote["price"], move=quote.get("percent_change_24h"),
                    move7d=quote.get("percent_change_7d"), categories=[])
        pools["short"].append((coin, tags, [series[date] for date in short]))
        if all(date in series for date in dates):
            pools["full"].append((coin, tags, [series[date] for date in dates]))
        if len(pools["full"]) >= UNIVERSE_TARGET:
            break
    pool = pools["full"] if len(pools["full"]) >= UNIVERSE_MINIMUM else pools["short"]
    if len(pool) < UNIVERSE_MINIMUM:
        raise CmcError(f"Only {len(pool)} complete histories passed filters, below the {UNIVERSE_MINIMUM}-asset gate.")
    pool = pool[:UNIVERSE_TARGET]
    coins = [c for c, _, _ in pool]
    tag_sets = [t for _, t, _ in pool]
    prices = np.array([p for _, _, p in pool])
    for coin, values in zip(coins, prices):
        coin["flags"] = ["Market factor anchor"] if coin["id"] == 1 else []
        if np.max(np.abs(np.diff(np.log(values)))) > np.log(10):
            coin["flags"].append("Suspect daily move")
    kinds = taxonomy.assign(coins, tag_sets, taxonomy.names(definitions), CATEGORY_MIN_MEMBERS, CATEGORY_MAX_TESTED)
    about = {name: text for name, text in taxonomy.descriptions(definitions).items() if name in kinds}
    market = regime(client)  # before the receipts list, so these calls are recorded too
    return coins, prices, dict(source="cmc", asOf=end.isoformat(), exclusions=exclusions, categoryKinds=kinds, categoryInfo=about,
                               receipts=list(client.receipts.values()), regime=market)
