"""
Live Market Evidence retrieval via:
  1. Serper.dev Google Search & Google Shopping API (when SERPER_API_KEY is set), returning
     real direct seller listing URLs across Shopee, Lazada, Amazon, eBay, AliExpress, and local retailers,
     plus Google Shopping verified seller prices.
  2. Free ungated direct storefront JSON APIs (Challenger SG, Mister Mobile SG, MobileSquare SG,
     RedWhite Mobile, CompAsia SG, Headphones.com, Audio46, JISULIFE, RANVOO, TORRAS, Keychron, etc.)
     so verified direct product URLs and real live prices are available even without a Serper key.
"""

from __future__ import annotations

import asyncio
import html as html_lib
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
    "cable replacement",
    "charging port",
    "motherboard",
    "flex cable",
    "camera lens replacement",
    "sim tray",
    "back glass",
    "rear housing",
    "back panel",
    "spare part",
    "housing replacement",
    "repair service",
    "screen protector",
    "tempered glass",
    "hydrogel",
    "phone case",
    "silicone case",
    "case for",
    "cover for",
    "clear case",
    "wallet case",
    "bumper case",
    "folio case",
    "magsafe case",
    "back cover",
    "otterbox",
    "spigen",
    "ringke",
    "casetify",
    "casing",
    "skins & wraps",
    "skin wrap",
    " skin",
    "qskinz",
    "dbrand",
    "xtremeskins",
    "earpad",
    "earpads",
    "ear pad",
    "ear pads",
    "headband",
    "earcup",
    "ear cushion",
    "replacement pad",
    "headband cover",
    "watch strap",
    "charging cable",
    "adapter only",
)

USED_KEYWORDS = ("pre-owned", "preowned", "(used)", "used ", "second hand", "secondhand", "refurbished", "recon ")

NON_RETAILER_DOMAINS = (
    "priceme.",
    "iprice.",
    "gsmarena.",
    "kimovil.",
    "smartprix.",
    "91mobiles.",
    "nanoreview.",
    "versus.com",
    "mobilemart.io",
    "aramobi.com",
    "mobile57.",
    "thetechrevolutionist.",
    "phonearena.",
    "techradar.",
    "reddit.com",
    "youtube.com",
    "facebook.com",
    "instagram.com",
    "tiktok.com",
)

NON_RETAIL_PATH_WORDS = (
    "/trade-in",
    "buyback",
    "sell-your",
    "/review",
    "/blog/",
    "/news/",
    "/specs",
    "/list/",
    "/tag/",
    "/q-",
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
    """Verify URL points to a specific merchant product listing page rather than search/category/spec sites."""
    if not url or not url.startswith("http"):
        return False
    parsed = urlparse(url)
    host = parsed.netloc.lower()
    path = parsed.path.lower()
    query = parsed.query.lower()

    if any(dom in host for dom in NON_RETAILER_DOMAINS):
        return False
    if path in ("", "/"):
        return False
    if re.search(r"/202[0-9]/[01][0-9]/", path):
        return False
    if any(m in path for m in NON_RETAIL_PATH_WORDS):
        return False
    if "google." in host and ("/search" in path or "/goto" in path or "q=" in query):
        return False
    if path == "/s" or ("k=" in query and "/dp/" not in path):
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
    """Strictly verify candidate title matches model numbers/qualifiers and is not a repair part/case/multi-model spam."""
    q_lower = (query_en or "").lower()
    t_lower = (candidate_title or "").lower()
    if not q_lower or not t_lower:
        return False

    # Reject multi-model spam listings packing 3+ devices/variants into one title
    if candidate_title.count("|") >= 3 or candidate_title.count(" I ") >= 2:
        return False

    # Reject listings that start with "For <Model>" (accessories/cases/parts) unless queried
    if t_lower.startswith("for ") and not q_lower.startswith("for "):
        return False

    # Reject standalone phone/product cases unless queried (allow "charging/carrying case")
    if (
        re.search(r"\bcase\b", t_lower)
        and "case" not in q_lower
        and not any(k in t_lower for k in ("charging case", "carrying case", "carry case"))
    ):
        return False

    # Reject repair parts, cases, earpads unless explicitly queried
    for word in ACCESSORY_REPAIR_WORDS + ("compatible with", "shockproof", "translucent matte"):
        if word in t_lower and word not in q_lower:
            return False

    # Tokenize alphanumeric chunks
    q_tokens = re.findall(r"[a-z0-9]+", q_lower)
    t_compact = re.sub(r"[^a-z0-9]+", "", t_lower)
    t_tokens = set(re.findall(r"[a-z0-9]+", t_lower))

    # Model-number tokens containing digits OR hyphenated prefix codes (e.g. WH-1000XM5 -> 'wh', '1000xm5')
    model_num_tokens = [
        tok for tok in q_tokens
        if any(ch.isdigit() for ch in tok) and tok not in GENERIC_SPEC_TOKENS
    ]
    for tok in model_num_tokens:
        if tok not in t_tokens and not re.search(rf"(?<![a-z0-9]){re.escape(tok)}(?![0-9])", t_compact):
            return False

    # Preserve compound model prefixes separated by '-' (e.g. 'wh' in 'WH-1000XM5' vs 'WF-1000XM5')
    for part in re.findall(r"([a-z]{1,4})-[a-z0-9]*\d[a-z0-9]*", q_lower):
        if part not in t_tokens and f"{part}" not in t_compact:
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
    host = urlparse(url).netloc.lower() if url else ""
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
    if "jd.com" in host or "jd.com" in src:
        return "jd"
    if "pinduoduo." in host or "yangkeduo." in host or "pinduoduo" in src:
        return "pinduoduo"
    return "official"


def _detect_currency_symbol(token: str, default_currency: str) -> str:
    up = token.upper()
    if "S$" in up or "SGD" in up:
        return "SGD"
    if "RM" in up or "MYR" in up:
        return "MYR"
    if "US$" in up or "USD" in up:
        return "USD"
    if "A$" in up or "AUD" in up:
        return "AUD"
    if "HK$" in up or "HKD" in up:
        return "HKD"
    if "€" in token or "EUR" in up:
        return "EUR"
    if "£" in token or "GBP" in up:
        return "GBP"
    if "¥" in token or "CNY" in up or "RMB" in up or "JPY" in up:
        return "JPY" if "JPY" in up else "CNY"
    if "₱" in token or "PHP" in up:
        return "PHP"
    if "THB" in up or "฿" in token:
        return "THB"
    if "IDR" in up:
        return "IDR"
    return default_currency


def _parse_price_text(
    raw: str,
    default_currency: str,
    require_currency: bool = False,
    query_en: str = "",
) -> tuple[Optional[float], str]:
    if not raw:
        return None, default_currency
    txt = str(raw).strip()

    if require_currency:
        pattern = re.compile(
            r"(S\$|US\$|A\$|HK\$|RM|SGD|MYR|USD|EUR|GBP|AUD|CNY|RMB|PHP|THB|IDR|JPY|\$|€|£|¥|₱|฿)\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?(?!\s*(?:/\s*mo|/mth|per\s+month|monthly|\s+off\b|voucher))",
            re.I,
        )
        chosen: Optional[tuple[float, str]] = None
        for m in pattern.finditer(txt):
            prefix = txt[max(0, m.start() - 28):m.start()].lower()
            if re.search(r"\b(save|discount|rebate|cashback|voucher|bonus|shipping|delivery|deposit|installment)\b", prefix):
                continue
            currency = _detect_currency_symbol(m.group(1), default_currency)
            num_str = m.group(2).replace(",", "") + (f".{m.group(3)}" if m.group(3) else "")
            try:
                v = float(num_str)
            except ValueError:
                continue
            if v > 0:
                chosen = (v, currency)
                break
        if not chosen:
            return None, default_currency
        val, currency = chosen
    else:
        currency = _detect_currency_symbol(txt, default_currency)
        m = re.search(r"([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?", txt)
        if not m:
            return None, currency
        num_str = m.group(1).replace(",", "")
        if m.group(2):
            num_str = f"{num_str}.{m.group(2)}"
        try:
            val = float(num_str)
        except ValueError:
            return None, currency

    if val <= 0:
        return None, currency

    # Avoid picking up voucher/shipping amounts from organic snippets
    cheap_query = any(w in (query_en or "").lower() for w in ("cable", "case", "cover", "adapter", "strap", "pad"))
    if require_currency and not cheap_query and currency in {"SGD", "USD", "EUR", "GBP", "AUD"} and val < 40.0:
        return None, currency

    return val, currency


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
    queries = [query_en]
    if "galaxy " in query_en.lower():
        queries.append(re.sub(r"\bgalaxy\s+", "", query_en, flags=re.I).strip())

    try:
        items: list[Any] = []
        for q_term in queries:
            resp = await client.get(
                endpoint,
                params={"search": q_term, "per_page": 8},
                headers={"User-Agent": USER_AGENT},
            )
            if resp.status_code == 200 and resp.text.lstrip().startswith("["):
                data = resp.json()
                if data:
                    items = data
                    break

        for item in items:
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
            short_desc = item.get("short_description") or ""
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
                    "condition": _detect_condition(f"{title} {short_desc}", link),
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
            clean_url = full_url.split("?")[0] if "/products/" in full_url else full_url
            if not matches_target_product(query_en, brand, title) or not is_direct_product_url(clean_url):
                continue
            price_val, cur = _parse_price_text(str(p.get("price") or ""), currency, require_currency=False)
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


async def _unwrap_one_goto(client: httpx.AsyncClient, goto_url: str) -> str:
    """Resolve Serper https://www.google.com/goto?url=... HTML wrapper to final merchant URL."""
    try:
        resp = await client.get(goto_url, headers={"User-Agent": USER_AGENT}, follow_redirects=False, timeout=2.2)
        loc = resp.headers.get("location")
        if loc and loc.startswith("http") and "google." not in loc:
            return loc
        if resp.status_code == 200 and resp.text:
            body = html_lib.unescape(resp.text).replace("\\x3d", "=").replace("\\u003d", "=")
            for candidate in re.findall(r"https?://[^\s\"'<>\\]+", body):
                low = candidate.lower()
                if any(skip in low for skip in ("google.", "gstatic.", "googleapis.", "w3.org")):
                    continue
                return candidate
    except Exception:
        pass
    return goto_url


async def _unwrap_google_goto_links(client: httpx.AsyncClient, items: list[dict[str, Any]]) -> None:
    targets = [it for it in items if "google.com/goto" in (it.get("link") or "")][:8]
    if not targets:
        return
    resolved = await asyncio.gather(*(_unwrap_one_goto(client, it["link"]) for it in targets))
    for it, real_url in zip(targets, resolved):
        it["link"] = real_url


async def _fetch_serper_evidence(
    client: httpx.AsyncClient,
    query_en: str,
    brand: str,
    dest_info: dict[str, Any],
    dest_code: str,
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
    shopee_task = _serper_post(
        client,
        "search",
        {"q": f"site:{dest_info['shopeeDomain']} {query_en}", "gl": gl, "hl": "en", "num": 10},
    )
    lazada_task = _serper_post(
        client,
        "search",
        {"q": f"site:{dest_info['lazadaDomain']} {query_en}", "gl": gl, "hl": "en", "num": 10},
    )
    global_task = _serper_post(
        client,
        "search",
        {
            "q": f"{query_en} (site:{dest_info['amazonDomain']} OR site:{dest_info['ebayDomain']} OR site:aliexpress.com/item)",
            "gl": gl,
            "hl": "en",
            "num": 10,
        },
    )
    local_task = _serper_post(
        client,
        "search",
        {"q": f"{query_en} buy price {dest_info['name']}", "gl": gl, "hl": "en", "num": 10},
    )

    shop_data, shopee_data, lazada_data, glob_data, loc_data = await asyncio.gather(
        shopping_task, shopee_task, lazada_task, global_task, local_task
    )

    hits: list[dict[str, Any]] = []

    # 1. Google Shopping results: preserve ALL matching real prices & seller names;
    #    mark isDirectUrl=True only if the link points directly to the seller listing page.
    for item in shop_data.get("shopping") or []:
        title = item.get("title") or ""
        raw_link = item.get("link") or ""
        source = item.get("source") or ""
        if not matches_target_product(query_en, brand, title):
            continue
        price_val, cur = _parse_price_text(item.get("price") or "", default_cur, require_currency=False)
        if not price_val:
            continue
        is_direct = is_direct_product_url(raw_link)
        plat = _infer_platform_from_url(raw_link if is_direct else "", source)
        seller_label = source or (urlparse(raw_link).netloc.replace("www.", "") if is_direct else "Verified Seller")
        final_url = (
            raw_link
            if is_direct
            else config.build_seller_search_url(plat, query_en, query_en, dest_code, seller_label)
        )
        hits.append(
            {
                "platform": plat,
                "sellerName": seller_label,
                "title": title,
                "priceValue": price_val,
                "priceCurrency": cur,
                "deliveryRaw": item.get("delivery") or "",
                "rating": item.get("rating"),
                "reviewCount": item.get("ratingCount"),
                "url": final_url,
                "isDirectUrl": is_direct,
                "imageUrl": item.get("imageUrl") or "",
                "condition": _detect_condition(title, raw_link),
                "sourceType": "serper-shopping",
            }
        )

    # 2. Pre-filter organic results, unwrap Google /goto wrappers, then keep direct listing pages only
    pre_organic: list[dict[str, Any]] = []
    for block in (shopee_data, lazada_data, glob_data, loc_data):
        for org in block.get("organic") or []:
            title = org.get("title") or ""
            snippet = org.get("snippet") or ""
            link = org.get("link") or ""
            if any(dom in urlparse(link).netloc.lower() for dom in NON_RETAILER_DOMAINS):
                continue
            if matches_target_product(query_en, brand, f"{title} {snippet[:80]}"):
                pre_organic.append(dict(org))

    await _unwrap_google_goto_links(client, pre_organic)

    for org in pre_organic:
        title = org.get("title") or ""
        link = org.get("link") or ""
        snippet = org.get("snippet") or ""
        if not is_direct_product_url(link):
            continue

        # Prefer structured org['price'], else strictly require currency prefix/code in snippet
        if org.get("price"):
            price_val, cur = _parse_price_text(str(org.get("price")), default_cur, require_currency=False)
        else:
            price_val, cur = _parse_price_text(snippet, default_cur, require_currency=True, query_en=query_en)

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
    code = dest_code.upper() if dest_code.upper() in config.DESTINATIONS else "SG"
    dest_info = config.DESTINATIONS[code]
    async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
        store_task = _fetch_direct_store_evidence(client, query_en, brand, code)
        serper_task = _fetch_serper_evidence(client, query_en, brand, dest_info, code)
        store_hits, serper_hits = await asyncio.gather(store_task, serper_task)

    # Prefer direct Store API & unwrapped direct organic URLs first, then Google Shopping priced offers
    combined = store_hits + sorted(serper_hits, key=lambda x: (not x["isDirectUrl"], x["priceValue"] is None))
    deduped: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for item in combined:
        clean_url = re.sub(r"[?&](?:srsltid|utm_[^=]+)=[^&]+", "", item["url"]).rstrip("?&").split("#")[0]
        item["url"] = clean_url
        dedupe_key = (
            clean_url
            if item["isDirectUrl"]
            else f"{item['platform']}::{item['sellerName'].lower()}::{item.get('priceValue')}"
        )
        if dedupe_key in seen_keys:
            continue
        seen_keys.add(dedupe_key)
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
