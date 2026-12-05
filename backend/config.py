"""
Central configuration for the Scoutly FastAPI backend.
Initializes macOS SSL certificates before any HTTPS client imports.
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from urllib.parse import quote_plus

import certifi
from dotenv import load_dotenv

# Ensure macOS Python 3.14 trusts standard CA certificates for httpx / google-genai
os.environ.setdefault("SSL_CERT_FILE", certifi.where() or "/etc/ssl/cert.pem")
os.environ.setdefault("REQUESTS_CA_BUNDLE", os.environ["SSL_CERT_FILE"])

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(ENV_PATH)

IS_CLOUD_RUN = bool(os.environ.get("K_SERVICE"))
DB_PATH = Path("/tmp/scoutly_cache.db") if IS_CLOUD_RUN else (BASE_DIR / "scoutly_cache.db")

# Cache TTLs (in seconds)
IDENTIFY_TTL = 30 * 24 * 3600  # 30 days
SEARCH_TTL = 24 * 3600         # 24 hours
FX_TTL = 12 * 3600             # 12 hours
IMAGE_TTL = 30 * 24 * 3600     # 30 days

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
GEMINI_MODEL_OVERRIDE = os.environ.get("GEMINI_MODEL", "").strip()
SERPER_API_KEY = os.environ.get("SERPER_API_KEY", "").strip()

# Preferred Flash model order when auto-detecting available models via client.models.list()
# Prioritize fast low-latency Flash models (~1-3s vs ~40s on gemini-3.8-flash)
PREFERRED_FLASH_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
]


def save_serper_api_key(api_key: str) -> None:
    """Persist SERPER_API_KEY in backend/.env and activate it immediately in memory."""
    global SERPER_API_KEY
    clean = api_key.strip()
    SERPER_API_KEY = clean
    os.environ["SERPER_API_KEY"] = clean

    lines: list[str] = []
    if ENV_PATH.exists():
        lines = ENV_PATH.read_text(encoding="utf-8").splitlines()

    updated = False
    new_lines: list[str] = []
    for line in lines:
        if re.match(r"^\s*SERPER_API_KEY\s*=", line):
            new_lines.append(f"SERPER_API_KEY={clean}")
            updated = True
        else:
            new_lines.append(line)

    if not updated:
        new_lines.append(f"SERPER_API_KEY={clean}")

    try:
        ENV_PATH.write_text("\n".join(new_lines).strip() + "\n", encoding="utf-8")
    except OSError:
        # Container layers may be read-only on Cloud Run; in-memory & os.environ already updated
        pass


DESTINATIONS: dict[str, dict] = {
    "SG": {"name": "Singapore", "flag": "🇸🇬", "gl": "sg", "defaultCurrency": "SGD", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.sg", "ebayDomain": "ebay.com.sg"},
    "MY": {"name": "Malaysia", "flag": "🇲🇾", "gl": "my", "defaultCurrency": "MYR", "shopeeDomain": "shopee.com.my", "lazadaDomain": "lazada.com.my", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com.my"},
    "US": {"name": "United States", "flag": "🇺🇸", "gl": "us", "defaultCurrency": "USD", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com"},
    "GB": {"name": "United Kingdom", "flag": "🇬🇧", "gl": "uk", "defaultCurrency": "GBP", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.co.uk", "ebayDomain": "ebay.co.uk"},
    "AU": {"name": "Australia", "flag": "🇦🇺", "gl": "au", "defaultCurrency": "AUD", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.com.au", "ebayDomain": "ebay.com.au"},
    "PH": {"name": "Philippines", "flag": "🇵🇭", "gl": "ph", "defaultCurrency": "PHP", "shopeeDomain": "shopee.ph", "lazadaDomain": "lazada.com.ph", "amazonDomain": "amazon.com", "ebayDomain": "ebay.ph"},
    "TH": {"name": "Thailand", "flag": "🇹🇭", "gl": "th", "defaultCurrency": "THB", "shopeeDomain": "shopee.co.th", "lazadaDomain": "lazada.co.th", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com"},
    "ID": {"name": "Indonesia", "flag": "🇮🇩", "gl": "id", "defaultCurrency": "IDR", "shopeeDomain": "shopee.co.id", "lazadaDomain": "lazada.co.id", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com"},
    "JP": {"name": "Japan", "flag": "🇯🇵", "gl": "jp", "defaultCurrency": "JPY", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.co.jp", "ebayDomain": "ebay.com"},
    "HK": {"name": "Hong Kong", "flag": "🇭🇰", "gl": "hk", "defaultCurrency": "HKD", "shopeeDomain": "shopee.tw", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com.hk"},
    "CN": {"name": "Mainland China", "flag": "🇨🇳", "gl": "cn", "defaultCurrency": "CNY", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.com", "ebayDomain": "ebay.com"},
    "DE": {"name": "Germany", "flag": "🇩🇪", "gl": "de", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.de", "ebayDomain": "ebay.de"},
    "FR": {"name": "France", "flag": "🇫🇷", "gl": "fr", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.fr", "ebayDomain": "ebay.fr"},
    "ES": {"name": "Spain", "flag": "🇪🇸", "gl": "es", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.es", "ebayDomain": "ebay.es"},
    "PT": {"name": "Portugal", "flag": "🇵🇹", "gl": "pt", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.es", "ebayDomain": "ebay.es"},
    "IT": {"name": "Italy", "flag": "🇮🇹", "gl": "it", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.it", "ebayDomain": "ebay.it"},
    "NL": {"name": "Netherlands", "flag": "🇳🇱", "gl": "nl", "defaultCurrency": "EUR", "shopeeDomain": "shopee.sg", "lazadaDomain": "lazada.sg", "amazonDomain": "amazon.nl", "ebayDomain": "ebay.nl"},
}

PLATFORMS_META: dict[str, dict] = {
    "shopee": {"name": "Shopee", "accent": "#ee4d2d", "badgeBg": "#fff1ee", "badgeText": "#c73517"},
    "lazada": {"name": "Lazada", "accent": "#0f146d", "badgeBg": "#eef0ff", "badgeText": "#1a239e"},
    "taobao": {"name": "Taobao / Tmall", "accent": "#ff5000", "badgeBg": "#fff3ec", "badgeText": "#cc3d00"},
    "pinduoduo": {"name": "Pinduoduo", "accent": "#e02e24", "badgeBg": "#fef0ef", "badgeText": "#b91c1c"},
    "ebay": {"name": "eBay", "accent": "#0064d2", "badgeBg": "#eff6ff", "badgeText": "#1d4ed8"},
    "amazon": {"name": "Amazon", "accent": "#d97706", "badgeBg": "#fffbeb", "badgeText": "#b45309"},
    "aliexpress": {"name": "AliExpress", "accent": "#e62e04", "badgeBg": "#fff1ee", "badgeText": "#c22704"},
    "jd": {"name": "JD.com", "accent": "#c81623", "badgeBg": "#fef2f2", "badgeText": "#991b1b"},
    "official": {"name": "Official Store", "accent": "#0f766e", "badgeBg": "#f0fdfa", "badgeText": "#0f766e"},
}


def _clean_seller_hint(seller_hint: str) -> str:
    """Strip parenthetical suffixes like '(Shopee Mall)' or '(Official)' for cleaner search URLs."""
    cleaned = re.sub(r"\([^)]*\)", "", seller_hint or "").strip()
    return re.sub(r"\s+", " ", cleaned)


def build_seller_search_url(
    platform_id: str,
    query_en: str,
    query_zh: str,
    dest_code: str,
    seller_hint: str = "",
) -> str:
    """Build a reliable, region-aware fallback listing search URL for any seller."""
    dest = DESTINATIONS.get(dest_code.upper(), DESTINATIONS["SG"])
    clean_hint = _clean_seller_hint(seller_hint)
    en_term = f"{query_en} {clean_hint}".strip() if clean_hint else query_en
    zh_base = query_zh or query_en
    zh_term = f"{zh_base} {clean_hint}".strip() if clean_hint else zh_base

    if platform_id == "shopee":
        return f"https://{dest['shopeeDomain']}/search?keyword={quote_plus(en_term)}"
    if platform_id == "lazada":
        return f"https://www.{dest['lazadaDomain']}/catalog/?q={quote_plus(en_term)}"
    if platform_id == "taobao":
        return f"https://s.taobao.com/search?q={quote_plus(zh_term)}"
    if platform_id == "pinduoduo":
        return f"https://mobile.yangkeduo.com/search_result.html?search_key={quote_plus(zh_term)}"
    if platform_id == "ebay":
        return f"https://www.{dest['ebayDomain']}/sch/i.html?_nkw={quote_plus(en_term)}"
    if platform_id == "amazon":
        return f"https://www.{dest['amazonDomain']}/s?k={quote_plus(en_term)}"
    if platform_id == "aliexpress":
        return f"https://www.aliexpress.com/wholesale?SearchText={quote_plus(en_term)}"
    if platform_id == "jd":
        return f"https://search.jd.com/Search?keyword={quote_plus(zh_term)}"
    return f"https://www.google.com/search?q={quote_plus(f'{en_term} official store')}"
