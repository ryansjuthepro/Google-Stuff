"""
Cached foreign-exchange rate provider (12-hour TTL in SQLite).
Allows the frontend currency dropdown to switch currencies with 0 Gemini API calls.
"""

from __future__ import annotations

import httpx

from cache import get_fx_cache, set_fx_cache
from config import FX_TTL

BASELINE_USD_RATES: dict[str, float] = {
    "USD": 1.0,
    "SGD": 1.34,
    "MYR": 4.45,
    "CNY": 7.24,
    "EUR": 0.92,
    "GBP": 0.79,
    "AUD": 1.53,
    "JPY": 152.0,
    "PHP": 58.2,
    "THB": 34.4,
    "IDR": 15850.0,
    "HKD": 7.78,
}

SUPPORTED_CODES = set(BASELINE_USD_RATES.keys())


async def get_exchange_rates() -> dict:
    cached = get_fx_cache()
    if cached:
        return {"base": "USD", "rates": cached, "cached": True, "source": "sqlite-cache"}

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get("https://open.er-api.com/v6/latest/USD")
            if resp.status_code == 200:
                data = resp.json()
                raw_rates = data.get("rates") or {}
                filtered = {
                    code: float(raw_rates[code])
                    for code in SUPPORTED_CODES
                    if code in raw_rates and raw_rates[code]
                }
                if len(filtered) >= 6:
                    filtered["USD"] = 1.0
                    set_fx_cache(filtered, FX_TTL)
                    return {
                        "base": "USD",
                        "rates": filtered,
                        "cached": False,
                        "source": "open.er-api.com",
                    }
    except Exception:
        pass

    set_fx_cache(BASELINE_USD_RATES, FX_TTL)
    return {
        "base": "USD",
        "rates": BASELINE_USD_RATES,
        "cached": False,
        "source": "baseline-fallback",
    }
