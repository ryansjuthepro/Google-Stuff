"""
Resolves real, verified (HTTP 200, image/*) e-commerce product photo URLs
from ungated retailer/brand storefronts and grounded product pages, cached in SQLite.
"""

from __future__ import annotations

import asyncio
import hashlib
import re
from typing import Iterable, Optional
from urllib.parse import quote, urljoin

import httpx

from cache import get_image_cache, set_image_cache
from config import IMAGE_TTL

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

# Multi-brand & brand-official ungated Shopify storefronts used for live product thumbnails
RETAILER_SHOPIFY_CATALOGS: list[tuple[str, str, tuple[str, ...]]] = [
    ("www.challenger.sg", "Challenger SG", ()),
    ("www.headphones.com", "Headphones.com", ("headphone", "earbud", "sony", "bose", "sennheiser", "audio", "dac")),
    ("audio46.com", "Audio46", ("headphone", "earbud", "sony", "bose", "sennheiser", "audio")),
    ("www.worldwidestereo.com", "World Wide Stereo", ("headphone", "speaker", "bose", "sony", "audio")),
    ("mechanicalkeyboards.com", "MechanicalKeyboards", ("keyboard", "mouse", "logitech", "razer", "keychron")),
    ("www.shopmoment.com", "Moment Store", ("camera", "lens", "backpack", "sling", "tripod", "bag")),
    ("jisulife.com", "JISULIFE Official", ("jisulife", "fan", "neck", "cooler")),
    ("www.ranvoo.com", "RANVOO Store", ("ranvoo", "aice", "neck", "fan", "cooler")),
    ("coolify.torraslife.com", "TORRAS Store", ("torras", "coolify", "neck")),
    ("www.keychron.com", "Keychron Store", ("keychron", "keyboard", "mouse")),
    ("www.protoarc.com", "ProtoArc Store", ("protoarc", "mouse", "keyboard", "ergonomic")),
    ("anker.com.sg", "Anker SG", ("anker", "mouse", "charger", "soundcore", "power")),
    ("us.soundcore.com", "Soundcore Store", ("soundcore", "anker", "headphone", "earbud", "speaker")),
    ("www.baseus.com", "Baseus Store", ("baseus", "earbud", "power", "charger", "headphone")),
    ("www.ugreen.com", "UGREEN Store", ("ugreen", "charger", "hub", "power")),
    ("www.wyze.com", "Wyze Store", ("wyze", "camera", "vacuum", "watch")),
    ("www.fellowproducts.com", "Fellow Store", ("kettle", "coffee", "grinder")),
    ("www.allbirds.com", "Allbirds Store", ("shoe", "runner", "sneaker")),
]


def _normalize_key(text: str) -> str:
    return hashlib.sha256(text.strip().lower().encode("utf-8")).hexdigest()


def _tokenize(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) >= 2]


def _score_title(query_tokens: list[str], brand: str, candidate_title: str) -> float:
    title_lower = candidate_title.lower()
    title_tokens = set(_tokenize(candidate_title))
    if not query_tokens:
        return 0.0
    overlap = sum(1 for tok in query_tokens if tok in title_tokens or tok in title_lower)
    ratio = overlap / max(len(query_tokens), 1)
    if brand and brand.lower() in title_lower:
        ratio += 0.25
    # Penalize accessory-only matches like earpads, cases, cables unless queried
    accessory_words = ("earpad", "earpads", "cushion", "replacement", "cable", "case only", "strap", "adapter")
    if any(a in title_lower for a in accessory_words) and not any(a in " ".join(query_tokens) for a in accessory_words):
        ratio -= 0.45
    return ratio


async def _verify_image_url(client: httpx.AsyncClient, url: str) -> bool:
    if not url or not url.startswith("http"):
        return False
    try:
        resp = await client.get(url, headers={"User-Agent": USER_AGENT, "Accept": "image/*"}, follow_redirects=True)
        ctype = (resp.headers.get("content-type") or "").lower()
        return resp.status_code == 200 and ctype.startswith("image/") and len(resp.content) > 2000
    except Exception:
        return False


async def _extract_og_image(client: httpx.AsyncClient, page_url: str) -> Optional[str]:
    try:
        resp = await client.get(
            page_url,
            headers={"User-Agent": USER_AGENT, "Accept": "text/html"},
            follow_redirects=True,
        )
        if resp.status_code != 200:
            return None
        html = resp.text[:120000]
        for pattern in (
            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
            r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
        ):
            m = re.search(pattern, html, re.I)
            if m:
                raw = m.group(1).strip()
                resolved = urljoin(str(resp.url), raw)
                if await _verify_image_url(client, resolved):
                    return resolved
    except Exception:
        return None
    return None


async def _query_shopify_suggest(
    client: httpx.AsyncClient,
    domain: str,
    source_name: str,
    query: str,
    brand: str,
) -> Optional[tuple[float, str, str]]:
    url = f"https://{domain}/search/suggest.json?q={quote(query)}&resources[type]=product&resources[limit]=5"
    try:
        resp = await client.get(url, headers={"User-Agent": USER_AGENT})
        if resp.status_code != 200:
            return None
        products = resp.json().get("resources", {}).get("results", {}).get("products", [])
        if not products:
            return None
        q_tokens = _tokenize(query)
        best: Optional[tuple[float, str, str]] = None
        for p in products:
            title = p.get("title") or ""
            img = p.get("image") or (p.get("featured_image") or {}).get("url") or ""
            if img.startswith("//"):
                img = "https:" + img
            if not img.startswith("http"):
                continue
            score = _score_title(q_tokens, brand, title)
            if best is None or score > best[0]:
                best = (score, img, source_name)
        return best
    except Exception:
        return None


async def _query_wikipedia_image(client: httpx.AsyncClient, query: str) -> Optional[tuple[str, str]]:
    try:
        search_url = (
            "https://en.wikipedia.org/w/api.php?action=query&list=search"
            f"&srsearch={quote(query)}&format=json&srlimit=2"
        )
        r = await client.get(search_url, headers={"User-Agent": USER_AGENT})
        if r.status_code != 200:
            return None
        hits = r.json().get("query", {}).get("search", [])
        for hit in hits:
            title = hit.get("title")
            if not title:
                continue
            sum_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(title)}"
            sr = await client.get(sum_url, headers={"User-Agent": USER_AGENT})
            if sr.status_code == 200:
                thumb = (sr.json().get("thumbnail") or {}).get("source")
                if thumb and await _verify_image_url(client, thumb):
                    return thumb, "Wikipedia Commons"
    except Exception:
        return None
    return None


async def resolve_product_image(
    query: str,
    brand: str = "",
    grounded_urls: Iterable[str] = (),
    shared_client: Optional[httpx.AsyncClient] = None,
) -> dict[str, str]:
    """Resolve and cache a verified real retailer/store product image URL."""
    cache_key = _normalize_key(f"{brand}::{query}")
    cached = get_image_cache(cache_key)
    if cached:
        return cached

    combined_text = f"{brand} {query}".lower()

    async def _run_with_client(client: httpx.AsyncClient) -> dict[str, str]:
        # 1. Select relevant ungated Shopify catalogs + always include broad electronics retailer Challenger
        selected_stores: list[tuple[str, str]] = []
        for domain, label, keywords in RETAILER_SHOPIFY_CATALOGS:
            if not keywords or any(kw in combined_text for kw in keywords):
                selected_stores.append((domain, label))
        selected_stores = selected_stores[:3]

        tasks = [
            _query_shopify_suggest(client, dom, label, query, brand)
            for dom, label in selected_stores
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        ranked: list[tuple[float, str, str]] = [
            res for res in results if isinstance(res, tuple) and res[0] >= 0.35
        ]
        ranked.sort(key=lambda x: x[0], reverse=True)

        for _, img_url, source_label in ranked[:2]:
            if await _verify_image_url(client, img_url):
                set_image_cache(cache_key, img_url, source_label, IMAGE_TTL)
                return {"imageUrl": img_url, "imageSource": source_label}

        # 2. Try extracting og:image from grounded retailer URLs (skipping known anti-bot domains)
        skip_domains = ("amazon.", "ebay.", "taobao.", "tmall.", "pinduoduo.", "yangkeduo.", "shopee.", "lazada.")
        for g_url in list(grounded_urls)[:4]:
            if any(sd in g_url.lower() for sd in skip_domains):
                continue
            og = await _extract_og_image(client, g_url)
            if og:
                set_image_cache(cache_key, og, "Retailer Listing", IMAGE_TTL)
                return {"imageUrl": og, "imageSource": "Retailer Listing"}

        # 3. Fallback: any lower-scored Shopify product match that still passes 200 image/*
        for res in results:
            if isinstance(res, tuple) and res[0] > 0.15:
                if await _verify_image_url(client, res[1]):
                    set_image_cache(cache_key, res[1], res[2], IMAGE_TTL)
                    return {"imageUrl": res[1], "imageSource": res[2]}

        # 4. Wikipedia summary image fallback for well-known consumer devices
        wiki = await _query_wikipedia_image(client, query)
        if wiki:
            set_image_cache(cache_key, wiki[0], wiki[1], IMAGE_TTL)
            return {"imageUrl": wiki[0], "imageSource": wiki[1]}

        return {"imageUrl": "", "imageSource": "Retailer Catalog"}

    if shared_client is not None:
        return await _run_with_client(shared_client)

    async with httpx.AsyncClient(timeout=2.8) as own_client:
        return await _run_with_client(own_client)


async def resolve_candidates_images(candidates: list[dict]) -> list[dict]:
    """Resolve images concurrently using one shared HTTP client for fast candidate enrichment."""
    async with httpx.AsyncClient(timeout=1.8) as shared_client:
        async def enrich_one(c: dict) -> dict:
            if c.get("imageUrl"):
                return c
            meta = await resolve_product_image(
                c.get("queryEn") or c.get("name", ""),
                c.get("brand", ""),
                shared_client=shared_client,
            )
            return {
                **c,
                "imageUrl": meta["imageUrl"],
                "imageSource": meta["imageSource"],
            }

        return list(await asyncio.gather(*(enrich_one(c) for c in candidates)))
