"""
Live Market Evidence retrieval via:
  1. Serper.dev Google Search & Google Shopping API (when SERPER_API_KEY is set), returning
     real direct seller listing URLs across Shopee, Lazada, Amazon, eBay, AliExpress, and local retailers.
  2. Free ungated direct storefront JSON APIs (Challenger SG, Mister Mobile SG, MobileSquare SG,
     RedWhite Mobile, CompAsia SG, Headphones.com, Audio46, JISULIFE, RANVOO, TORRAS, Keychron, etc.)
     so verified direct product URLs and real live prices are available even without a Serper key.
"""

from __future__ import annotations

import asyncio
import re
from typing import Any, Optional
from urllib.parse import urlparse

import httpx

import config

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

GENERIC_SPEC_TOKENS = {
    "5g", "4g", "lte", "wifi", "usb", "usbc", "bt", "anc", "oled", "led",
    "64gb", "128gb", "256gb", "512gb", "1tb", "2tb", "8gb", "12gb", "16gb",
}

MODEL_QUALIFIERS = {"fe", "ultra", "plus", "pro", "max", "mini", "lite", "air", "oled", "se"}

ACCESSORY_REPAIR_WORDS = (
    "lcd replacement",
    "screen replacement",
    "battery replacement",
    "back glass",
    "housing replacement",
    "repair service",
    "screen protector",
    "tempered glass",
    "hydrogel",
    "phone case",
    "silicone case",
    "case for",
    "cover for",
    "earpad",
    "earpads",
    "ear cushion",
    "replacement pad",
    "headband cover",
    "watch strap",
    "charging cable",
    "adapter only",
)

USED_KEYWORDS = ("pre-owned", "preowned", "used ", "second hand", "secondhand", "refurbished", "recon ")

# Ungated public WooCommerce / Shopify storefront JSON endpoints
WOOCOMMERCE_STORES: list[tuple[str, str, str, tuple[str, ...]]] = [
    ("https://www.mistermobile.com.sg/wp-json/wc/store/v1/products", "Mister Mobile SG", "SGD", ("SG", "MY")),
    ("https://redwhitemobile.com/wp-json/wc/store/v1/products", "RedWhite Mobile SG", "SGD", ("SG", "MY")),
]

SHOPIFY_LIVE_STORES: list[tuple[str, str, str, tuple[str, ...], tuple[str, ...]]] = [
    ("www.challenger.sg", "Challenger SG", "SGD", ("SG", "MY"), ()),
    ("mobilesquare.com.sg", "MobileSquare SG", "SGD", ("SG", "MY"), ("phone", "samsung", "iphone", "galaxy", "pixel", "xiaomi", "ipad", "watch")),
    ("compasia.sg", "CompAsia SG", "SGD", ("SG", "MY"), ("phone", "samsung", "iphone", "galaxy", "pixel", "ipad", "macbook")),
    ("anker.com.sg", "Anker SG", "SGD", ("SG", "MY"), ("anker", "soundcore", "charger", "earbud", "headphone", "power")),
    ("www.headphones.com", "Headphones.com", "USD", (), ("sony", "bose", "sennheiser", "headphone", "earbud", "wh", "xm", "dac")),
    ("audio46.com", "Audio46", "USD", (), ("sony", "bose", "sennheiser", "headphone", "earbud", "wh", "xm")),
    ("jisulife.com", "JISULIFE Official", "USD", (), ("jisulife", "fan", "neck", "cooler")),
    ("www.ranvoo.com", "RANVOO Store", "USD", (), ("ranvoo", "aice", "neck", "fan", "cooler")),
    ("coolify.torraslife.com", "TORRAS Store", "USD", (), ("torras", "coolify", "neck", "fan")),
    ("www.keychron.com", "Keychron Store", "USD", (), ("keychron", "keyboard", "mouse")),
    ("www.protoarc.com", "ProtoArc Store", "USD", (), ("protoarc", "mouse", "keyboard", "ergonomic")),
    ("us.soundcore.com", "Soundcore Store", "USD", (), ("soundcore", "anker", "headphone", "earbud", "speaker")),
    ("www.ugreen.com", "UGREEN Store", "USD", (), ("ugreen", "charger", "hub", "power")),
    ("www.baseus.com", "Baseus Store", "USD", (), ("baseus", "earbud", "power", "charger", "headphone")),
]


def is_direct_product_url(url: str) -> bool:
    """Verify URL points to a specific product listing page rather than a generic search/home/category page."""
    if not url or not url.startswith("http"):
        return False
    parsed = urlparse(url)
    host = parsed.netloc.lower()
    path = parsed.path.lower()
    query = parsed.query.lower()

    # Reject obvious search/category/index pages
    if path in ("", "/"):
        return False
    bad_markers = (
        "/search",
        "/sch/",
        "/catalog/",
        "/wholesale",
        "/collections/",
        "/category/",
        "/categories/",
        "/all-smartphones",
        "/c/",
    )
    if any(m in path for m in bad_markers):
        return False
    if host.endswith("google.com") and ("/search" in path or "q=" in query):
        return False
    if path == "/s" or "k=" in query and "/dp/" not in path:
        return False
    if "?keyword=" in url.lower() or "search_key=" in url.lower():
        return False

    # Marketplace direct listing patterns
    if "shopee." in host:
        return bool(re.search(r"-i\.\d+\.\d+", path) or re.search(r"/product/\d+/\d+", path))
    if "lazada." in host:
        return "/products/" in path
    if "amazon." in host:
        return bool(re.search(r"/(dp|gp/product)/[a-z0-9]{8,12}", path))
    if "ebay." in host:
        return "/itm/" in path
    if "aliexpress." in host:
        return "/item/" in path
    if "taobao.com" in host or "tmall.com" in host:
        return "item.htm" in path or "id=" in query
    if "jd.com" in host:
        return bool(re.search(r"/\d+\.html", path))

    # Storefronts (Shopify, WooCommerce, brand stores)
    if "/products/" in path or "/product/" in path or "/phone/" in path or "/p/" in path:
        return True
    return len(path.strip("/").split("/")) >= 2


def matches_target_product(query_en: str, brand: str, candidate_title: str) -> bool:
    """Strictly verify candidate title matches model numbers/qualifiers and is not a repair part/case."""
    q_lower = (query_en or "").lower()
    t_lower = (candidate_title or "").lower()
    if not q_lower or not t_lower:
        return False

    # Reject repair parts, cases, earpads unless explicitly queried
    for word in ACCESSORY_REPAIR_WORDS:
        if word in t_lower and word not in q_lower:
            return False

    # Tokenize alphanumeric chunks
    q_tokens = re.findall(r"[a-z0-9]+", q_lower)
    t_compact = re.sub(r"[^a-z0-9]+", "", t_lower)
    t_tokens = set(re.findall(r"[a-z0-9]+", t_lower))

    # Model-number tokens containing digits (excluding capacity/5G/USB) must all appear cleanly
    model_num_tokens = [
        tok for tok in q_tokens
        if any(ch.isdigit() for ch in tok) and tok not in GENERIC_SPEC_TOKENS
    ]
    for tok in model_num_tokens:
        # Ensure S24 does not match S240, and matches compact forms like S24FE or WH1000XM5
        if tok not in t_tokens and not re.search(rf"(?<![a-z0-9]){re.escape(tok)}(?![0-9])", t_compact):
            return False

    # Check key model qualifiers (fe, ultra, plus, pro, mini, oled, etc.)
    for qual in MODEL_QUALIFIERS:
        if qual in q_tokens:
            if qual not in t_tokens and qual not in t_compact:
                return False

    # Brand check when provided
    brand_clean = re.sub(r"[^a-z0-9]+", "", (brand or "").lower())
    if brand_clean and len(brand_clean) >= 3:
        if brand_clean not in t_compact and not any(tok in t_tokens for tok in q_tokens if tok != brand_clean):
            return False

    # Require reasonable general word overlap when there are no numeric model tokens
    if not model_num_tokens:
        meaningful = [t for t in q_tokens if len(t) >= 3]
        if meaningful:
            hits = sum(1 for t in meaningful if t in t_tokens or t in t_lower)
            if hits / len(meaningful) < 0.6:
                return False

    return True


def _infer_platform_from_url(url: str, source_name: str = "") -> str:
    host = urlparse(url).netloc.lower()
    src = (source_name or "").lower()
    if "shopee." in host or "shopee" in src:
        return "shopee"
    if "lazada." in host or "lazada" in src:
        return "lazada"
    if "amazon." in host or "amazon" in src:
        return "amazon"
    if "ebay." in host or "ebay" in src:
        return "ebay"
    if "aliexpress." in host or "aliexpress" in src:
        return "aliexpress"
    if "taobao." in host or "tmall." in host or "taobao" in src or "tmall" in src:
        return "taobao"
    if "jd.com" in host:
        return "jd"
    if "pinduoduo." in host or "yangkeduo." in host:
        return "pinduoduo"
    return "official"


def _parse_price_text(raw: str, default_currency: str) -> tuple[Optional[float], str]:
    if not raw:
        return None, default_currency
    txt = str(raw).strip()
    currency = default_currency
    if "S$" in txt or "SGD" in txt.upper():
        currency = "SGD"
    elif "RM" in txt.upper() or "MYR" in txt.upper():
        currency = "MYR"
    elif "US$" in txt.upper() or "USD" in txt.upper():
        currency = "USD"
    elif "€" in txt or "EUR" in txt.upper():
        currency = "EUR"
    elif "£" in txt or "GBP" in txt.upper():
        currency = "GBP"
    elif "A$" in txt or "AUD" in txt.upper():
        currency = "AUD"
    elif "¥" in txt or "CNY" in txt.upper() or "RMB" in txt.upper():
        currency = "CNY"
    elif "₱" in txt or "PHP" in txt.upper():
        currency = "PHP"

    m = re.search(r"([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?", txt)
    if not m:
        return None, currency
    num_str = m.group(1).replace(",", "")
    if m.group(2):
        num_str = f"{num_str}.{m.group(2)}"
    try:
        val = float(num_str)
        return (val if val > 0 else None), currency
    except ValueError:
        return None, currency


def _detect_condition(title: str, url: str = "") -> str:
    combined = f"{title} {url}".lower()
    return "Pre-Owned" if any(k in combined for k in USED_KEYWORDS) else "New"


async def _fetch_woocommerce_store(
    client: httpx.AsyncClient,
    endpoint: str,
    seller_name: str,
    currency: str,
    query_en: str,
    brand: str,
) -> list[dict[str, Any]]:
    hits: list[dict[str, Any]] = []
    try:
        resp = await client.get(
            endpoint,
            params={"search": query_en, "per_page": 8},
            headers={"User-Agent": USER_AGENT},
        )
        if resp.status_code != 200 or not resp.text.lstrip().startswith("["):
            return hits
        for item in resp.json():
            title = item.get("name") or ""
            link = item.get("permalink") or ""
            if not matches_target_product(query_en, brand, title) or not is_direct_product_url(link):
                continue
            prices = item.get("prices") or {}
            minor = int(prices.get("currency_minor_unit") or 2)
            raw_amt = prices.get("sale_price") or prices.get("price") or prices.get("regular_price")
            if not raw_amt:
                continue
            price_val = round(float(raw_amt) / (10 ** minor), 2)
            imgs = item.get("images") or []
            img_url = imgs[0].get("src") if imgs and isinstance(imgs[0], dict) else ""
            hits.append(
                {
                    "platform": "official",
                    "sellerName": seller_name,
                    "title": title,
                    "priceValue": price_val,
                    "priceCurrency": (prices.get("currency_code") or currency).upper(),
                    "deliveryRaw": "",
                    "rating": None,
                    "reviewCount": None,
                    "url": link,
                    "isDirectUrl": True,
                    "imageUrl": img_url or "",
                    "condition": _detect_condition(title, link),
                    "sourceType": "store-api",
                }
            )
    except Exception:
        return hits
    return hits


async def _fetch_shopify_store(
    client: httpx.AsyncClient,
    domain: str,
    seller_name: str,
    currency: str,
    query_en: str,
    brand: str,
) -> list[dict[str, Any]]:
    hits: list[dict[str, Any]] = []
    url = f"https://{domain}/search/suggest.json"
    try:
        resp = await client.get(
            url,
            params={"q": query_en, "resources[type]": "product", "resources[limit]": 5},
            headers={"User-Agent": USER_AGENT},
        )
        if resp.status_code != 200:
            return hits
        products = resp.json().get("resources", {}).get("results", {}).get("products", [])
        for p in products:
            title = p.get("title") or ""
            rel_url = p.get("url") or ""
            full_url = f"https://{domain}{rel_url}" if rel_url.startswith("/") else rel_url
            # Strip volatile Shopify search analytics query params if clean handle path works
            clean_url = full_url.split("?")[0] if "/products/" in full_url else full_url
            if not matches_target_product(query_en, brand, title) or not is_direct_product_url(clean_url):
                continue
            price_val, cur = _parse_price_text(str(p.get("price") or ""), currency)
            if not price_val:
                continue
            img = p.get("image") or (p.get("featured_image") or {}).get("url") or ""
            if img.startswith("//"):
                img = "https:" + img
            hits.append(
                {
                    "platform": "official",
                    "sellerName": seller_name,
                    "title": title,
                    "priceValue": price_val,
                    "priceCurrency": cur,
                    "deliveryRaw": "",
                    "rating": None,
                    "reviewCount": None,
                    "url": clean_url,
                    "isDirectUrl": True,
                    "imageUrl": img if img.startswith("http") else "",
                    "condition": _detect_condition(title, clean_url),
                    "sourceType": "store-api",
                }
            )
    except Exception:
        return hits
    return hits


async def _fetch_direct_store_evidence(
    client: httpx.AsyncClient,
    query_en: str,
    brand: str,
    dest_code: str,
) -> list[dict[str, Any]]:
    combined = f"{brand} {query_en}".lower()
    tasks: list[Any] = []

    for endpoint, name, cur, regions in WOOCOMMERCE_STORES:
        if not regions or dest_code in regions:
            tasks.append(_fetch_woocommerce_store(client, endpoint, name, cur, query_en, brand))

    for domain, name, cur, regions, keywords in SHOPIFY_LIVE_STORES:
        region_ok = (not regions) or (dest_code in regions)
        kw_ok = (not keywords) or any(k in combined for k in keywords)
        if region_ok and kw_ok:
            tasks.append(_fetch_shopify_store(client, domain, name, cur, query_en, brand))

    if not tasks:
        return []
    nested = await asyncio.gather(*tasks, return_exceptions=True)
    out: list[dict[str, Any]] = []
    for res in nested:
        if isinstance(res, list):
            out.extend(res)
    return out


async def _serper_post(client: httpx.AsyncClient, endpoint: str, payload: dict[str, Any]) -> dict[str, Any]:
    try:
        resp = await client.post(
            f"https://google.serper.dev/{endpoint}",
            headers={"X-API-KEY": config.SERPER_API_KEY, "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code == 200:
            return resp.json()
    except Exception:
        pass
    return {}


async def _fetch_serper_evidence(
    client: httpx.AsyncClient,
    query_en: str,
    brand: str,
    dest_info: dict[str, Any],
) -> list[dict[str, Any]]:
    if not config.SERPER_API_KEY:
        return []

    gl = dest_info.get("gl", "sg")
    default_cur = dest_info.get("defaultCurrency", "USD")

    shopping_task = _serper_post(
        client,
        "shopping",
        {"q": query_en, "gl": gl, "hl": "en", "num": 20},
    )
    regional_task = _serper_post(
        client,
        "search",
        {
            "q": f'{query_en} (site:{dest_info["shopeeDomain"]} OR site:{dest_info["lazadaDomain"]})',
            "gl": gl,
            "hl": "en",
            "num": 12,
        },
    )
    global_task = _serper_post(
        client,
        "search",
        {
            "q": f'{query_en} (site:{dest_info["amazonDomain"]} OR site:{dest_info["ebayDomain"]} OR site:aliexpress.com/item)',
            "gl": gl,
            "hl": "en",
            "num": 12,
        },
    )
    local_task = _serper_post(
        client,
        "search",
        {
            "q": f'{query_en} buy price {dest_info["name"]}',
            "gl": gl,
            "hl": "en",
            "num": 10,
        },
    )

    shop_data, reg_data, glob_data, loc_data = await asyncio.gather(
        shopping_task, regional_task, global_task, local_task
    )

    hits: list[dict[str, Any]] = []

    # 1. Google Shopping results (rich price, seller, rating, direct link, thumbnail)
    for item in shop_data.get("shopping") or []:
        title = item.get("title") or ""
        link = item.get("link") or ""
        source = item.get("source") or ""
        if not matches_target_product(query_en, brand, title):
            continue
        is_direct = is_direct_product_url(link)
        if not is_direct:
            continue
        price_val, cur = _parse_price_text(item.get("price") or "", default_cur)
        plat = _infer_platform_from_url(link, source)
        hits.append(
            {
                "platform": plat,
                "sellerName": source or urlparse(link).netloc.replace("www.", ""),
                "title": title,
                "priceValue": price_val,
                "priceCurrency": cur,
                "deliveryRaw": item.get("delivery") or "",
                "rating": item.get("rating"),
                "reviewCount": item.get("ratingCount"),
                "url": link,
                "isDirectUrl": True,
                "imageUrl": item.get("imageUrl") or "",
                "condition": _detect_condition(title, link),
                "sourceType": "serper-shopping",
            }
        )

    # 2. Organic Google Search hits across marketplaces & local stores
    for block in (reg_data, glob_data, loc_data):
        for org in block.get("organic") or []:
            title = org.get("title") or ""
            link = org.get("link") or ""
            snippet = org.get("snippet") or ""
            if not is_direct_product_url(link):
                continue
            if not matches_target_product(query_en, brand, f"{title} {snippet[:80]}"):
                continue
            price_val, cur = _parse_price_text(f"{org.get('price') or ''} {snippet}", default_cur)
            plat = _infer_platform_from_url(link, title)
            host_label = urlparse(link).netloc.replace("www.", "")
            hits.append(
                {
                    "platform": plat,
                    "sellerName": host_label,
                    "title": title,
                    "priceValue": price_val,
                    "priceCurrency": cur,
                    "deliveryRaw": "",
                    "rating": org.get("rating"),
                    "reviewCount": org.get("ratingCount"),
                    "url": link,
                    "isDirectUrl": True,
                    "imageUrl": "",
                    "condition": _detect_condition(f"{title} {snippet}", link),
                    "sourceType": "serper-organic",
                }
            )

    return hits


async def fetch_live_market_evidence(
    query_en: str,
    brand: str,
    dest_code: str,
) -> list[dict[str, Any]]:
    """Concurrently gather verified live prices & direct listing URLs from Serper + public store APIs."""
    dest_info = config.DESTINATIONS.get(dest_code.upper(), config.DESTINATIONS["SG"])
    async with httpx.AsyncClient(timeout=4.5, follow_redirects=True) as client:
        store_task = _fetch_direct_store_evidence(client, query_en, brand, dest_code.upper())
        serper_task = _fetch_serper_evidence(client, query_en, brand, dest_info)
        store_hits, serper_hits = await asyncio.gather(store_task, serper_task)

    combined = serper_hits + store_hits
    deduped: list[dict[str, Any]] = []
    seen_urls: set[str] = set()

    for item in combined:
        clean_url = item["url"].split("#")[0]
        if clean_url in seen_urls:
            continue
        seen_urls.add(clean_url)
        deduped.append({**item, "id": len(deduped) + 1})
        if len(deduped) >= 24:
            break

    return deduped


async def validate_serper_key(api_key: str) -> tuple[bool, str]:
    """Validate a user-supplied Serper.dev API key with a single lightweight search call."""
    clean = (api_key or "").strip()
    if not clean:
        return False, "Serper API key cannot be empty."
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": clean, "Content-Type": "application/json"},
                json={"q": "Sony WH-1000XM5", "num": 1},
            )
        if resp.status_code == 200:
            return True, "ok"
        if resp.status_code in (401, 403):
            return False, "Invalid or unauthorized Serper API key."
        return False, f"Serper returned HTTP {resp.status_code}."
    except Exception as exc:
        return False, f"Could not reach Serper.dev: {exc}"
