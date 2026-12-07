"""Fetch/cache CMC inputs. Request credentials are kept outside receipts."""
import hashlib
import json
import math
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np

ROOT = Path("data/raw")
BASE = "https://pro-api.coinmarketcap.com"
KEY = "/v1/key/info"
LISTINGS = "/v3/cryptocurrency/listings/latest"
HISTORY = "/v5/cryptocurrency/ohlcv/historical"
CATEGORIES = "/v1/cryptocurrency/categories"
CATEGORY = "/v1/cryptocurrency/category"
REGIME = ["/v1/global-metrics/quotes/latest", "/v3/fear-and-greed/latest", "/v3/index/cmc100-latest"]
EXCLUDED = {"stablecoin", "stablecoins", "asset-backed-stablecoin", "wrapped-tokens", "liquid-staking-tokens",
            "bridged-tokens", "rebase", "wrapped", "liquid-staking"}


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
        self.interval = 1.4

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
            self.budget = self.charged + max(0, remaining - math.ceil(limit * .20))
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


def history(client, coin, end, count):
    rows = client.get(HISTORY, {"id": coin, "interval": "1d", "time_end": end.isoformat() + "T23:59:59Z",
                               "count": count}, reserve=math.ceil(count / 100))
    return {row[6][:10]: float(row[3]) for row in rows
            if row[6][:10] <= end.isoformat() and row[3] is not None and row[3] > 0}


def usd_quote(row):
    quotes = row.get("quote", [])
    if isinstance(quotes, dict):
        return quotes.get("USD", {})
    return next((q for q in quotes if q.get("id") == 2781 or q.get("symbol") == "USD"), {})


def ingest(limit, refresh, probe, as_of=None):
    client = Client(refresh)
    if not 30 <= limit <= 5000:
        raise CmcError("Candidate listing limit must be between 30 and 5000.")
    end = as_of or datetime.now(timezone.utc).date() - timedelta(days=1)
    if end >= datetime.now(timezone.utc).date():
        raise CmcError("The history end date must be a completed UTC day.")
    # Keep the probe on the exact histories used by the full run.
    listings = client.get(LISTINGS, {"limit": limit, "convert": "USD"}, reserve=math.ceil(limit / 250))
    btc = {}
    history_count = 366
    for days in (365, 364, 180):
        try:
            history_count = days + 1
            btc = history(client, 1, end, history_count)
        except CmcError as exc:
            if "HTTP 400" not in str(exc) and "HTTP 403" not in str(exc):
                raise
        if len(btc) >= 181:
            break
    if len(btc) < 181:
        raise CmcError("The BTC probe returned fewer than 180 complete daily returns.")
    definitions = client.get(CATEGORIES, {"limit": 1000}, reserve=6)
    if probe:
        if definitions:
            client.get(CATEGORY, {"id": definitions[0]["id"], "start": 1, "limit": 250}, reserve=1)
        for endpoint in REGIME:
            try:
                client.get(endpoint, reserve=1)
            except CmcError as exc:
                print(exc)
        print(f"{len(listings)} listings, {len(btc)} BTC closes, {len(definitions)} taxonomy entries")
        for receipt in client.receipts.values():
            print(receipt["endpoint"], receipt["status"], receipt["credits"])
        return None

    dates = [(end - timedelta(days=d)).isoformat() for d in range(365, -1, -1)]
    if not all(date in btc for date in dates[-181:]):
        raise CmcError("BTC history has gaps in the required 180-day window.")
    pools = {365: [], 180: []}
    exclusions = {"Excluded asset type": 0, "Low liquidity": 0, "Incomplete history": 0}
    taxonomy = {str(tag["id"]): tag for tag in definitions}
    for row in listings:
        tags = {tag if isinstance(tag, str) else tag.get("slug", "") for tag in row.get("tags") or []}
        quote = usd_quote(row)
        if tags & EXCLUDED or row["symbol"] in {"USDT", "USDC", "DAI", "WBTC", "STETH", "WSTETH", "USDE"}:
            exclusions["Excluded asset type"] += 1
            continue
        if (quote.get("volume_24h") or 0) < 1e6 or not quote.get("market_cap"):
            exclusions["Low liquidity"] += 1
            continue
        series = btc if row["id"] == 1 else history(client, row["id"], end, history_count)
        if not all(date in series for date in dates[-181:]):
            exclusions["Incomplete history"] += 1
            continue
        coin = dict(id=row["id"], symbol=row["symbol"], name=row["name"], rank=row.get("cmc_rank") or len(pools[180])+1,
                    cap=quote["market_cap"], volume=quote["volume_24h"], price=quote["price"],
                    move=quote.get("percent_change_24h"), categories=[], _tags=tags)
        pools[180].append((coin, [series[date] for date in dates[-181:]]))
        if all(date in series for date in dates):
            pools[365].append((coin, [series[date] for date in dates]))
        if len(pools[365]) >= 400 or history_count < 366 and len(pools[180]) >= 400:
            break
    selected = 365 if len(pools[365]) >= 350 else 180
    if len(pools[selected]) < 350:
        raise CmcError(f"Only {len(pools[selected])} complete histories passed filters, below the 350-asset gate.")
    coins, prices = map(list, zip(*pools[selected][:400]))
    for coin, values in zip(coins, prices):
        coin["flags"] = ["Market factor anchor"] if coin["id"] == 1 else []
        if np.max(np.abs(np.diff(np.log(values)))) > np.log(10):
            coin["flags"].append("Suspect daily move")
    # Use tags to shortlist categories, then verify member IDs with the taxonomy endpoint.
    def normalize(name):
        return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

    aliases = {"artificial-intelligence": {"ai-big-data", "ai"}, "layer-1": {"layer-1"}}
    def possible_members(tag):
        name = normalize(tag["name"])
        keys = {name, normalize(tag.get("title") or name)} | aliases.get(name, set())
        return sum(bool(keys.intersection(c["_tags"])) for c in coins)

    candidates = [tag for tag in taxonomy.values() if possible_members(tag) >= 5]
    if not candidates:
        raise CmcError("No category candidates matched listing tags. Inspect the cached taxonomy.")
    by_id = {c["id"]: c for c in coins}
    for tag in candidates:
        start = 1
        seen = set()
        while True:
            category = client.get(CATEGORY, {"id": tag["id"], "start": start, "limit": 250}, reserve=1)
            members = category.get("coins", [])
            for member in members:
                if member["id"] in by_id and member["id"] not in seen:
                    by_id[member["id"]]["categories"].append(tag["name"])
            member_ids = {member["id"] for member in members}
            if len(members) < 250 or not member_ids.difference(seen):
                break
            seen.update(member_ids)
            start += len(members)
    for coin in coins:
        coin.pop("_tags")
    regime = {}
    fields = (("dominance", "btc_dominance"), ("fear", "value"), ("indexMove", "value_24h_percentage_change"))
    for endpoint, (field, response_field) in zip(REGIME, fields):
        try:
            regime[field] = client.get(endpoint, reserve=1).get(response_field)
        except CmcError as exc:
            print(exc)
            regime[field] = None
    return coins, np.array(prices), dict(source="cmc", asOf=end.isoformat(), exclusions=exclusions,
                                        receipts=list(client.receipts.values()), regime=regime)
