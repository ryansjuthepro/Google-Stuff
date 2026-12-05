"""
Gemini API integration service for Scoutly:
  1. Stage 1 (identify_product): Instant (<5ms) fast-path for clear exact product names, plus
     fast (~1-3s) multimodal identification returning 6 visual candidates for descriptions/photos.
  2. Stage 2 (search_retailers): Concurrent Live Market Evidence (Serper Google Search/Shopping +
     free ungated storefront APIs) + fast Gemini Flash synthesis across Shopee, Lazada,
     Taobao/Tmall, Pinduoduo, eBay, Amazon, AliExpress, JD.com, and Official Stores, with
     evidence-anchored pricing, direct seller listing URLs, and 24h SQLite caching.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import re
import time
from typing import Any, Optional

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from cache import (
    get_identify_cache,
    get_search_cache,
    increment_metric,
    set_identify_cache,
    set_search_cache,
)
import config
from config import (
    DESTINATIONS,
    GEMINI_API_KEY,
    GEMINI_MODEL_OVERRIDE,
    IDENTIFY_TTL,
    PLATFORMS_META,
    PREFERRED_FLASH_MODELS,
    SEARCH_TTL,
    build_seller_search_url,
)
from image_resolver import resolve_candidates_images, resolve_product_image
from live_search import fetch_live_market_evidence
from schemas import (
    GeminiIdentifyResult,
    GeminiSearchResult,
    IdentifyRequest,
    SearchRequest,
)

_CLIENT: Optional[genai.Client] = None
_ACTIVE_MODEL: Optional[str] = None
_GROUNDING_COOLDOWN_UNTIL: float = 0.0

VAGUE_OR_DESCRIPTIVE_WORDS = {
    "best", "cheap", "cheapest", "budget", "portable", "looking", "recommend",
    "recommendation", "something", "under", "around", "lightweight", "quiet",
    "silent", "comfortable", "good", "affordable", "like", "with", "for", "small",
    "mini", "ergonomic", "neck", "fan", "headphones", "earbuds", "mouse", "keyboard",
    "gift", "top", "compare", "alternative", "alternatives", "what", "which",
}

KNOWN_EXACT_BRANDS = {
    "sony", "apple", "samsung", "logitech", "nintendo", "dyson", "bose",
    "sennheiser", "keychron", "anker", "soundcore", "ugreen", "baseus",
    "jisulife", "ranvoo", "torras", "garmin", "gopro", "dji", "asus",
    "lenovo", "dell", "hp", "acer", "razer", "steelseries", "xiaomi",
    "oneplus", "google", "pixel", "canon", "nikon", "fujifilm", "shure",
    "audio-technica", "jbl", "marshall", "beats", "kindle", "valve", "steam",
}

EXACT_MODEL_SUFFIXES = {"fe", "ultra", "pro", "max", "oled", "mini", "air", "plus", "usb-c", "usbc"}


def get_client() -> genai.Client:
    global _CLIENT
    if _CLIENT is None:
        if not GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY is not configured in environment or .env")
        _CLIENT = genai.Client(api_key=GEMINI_API_KEY)
    return _CLIENT


def reset_model_cache() -> None:
    global _ACTIVE_MODEL
    _ACTIVE_MODEL = None


def resolve_model() -> str:
    """Resolve and cache the fastest available Flash model supporting generateContent."""
    global _ACTIVE_MODEL
    if _ACTIVE_MODEL:
        return _ACTIVE_MODEL
    if GEMINI_MODEL_OVERRIDE:
        _ACTIVE_MODEL = GEMINI_MODEL_OVERRIDE
        return _ACTIVE_MODEL

    client = get_client()
    available_flash: list[str] = []
    try:
        for model in client.models.list():
            name = (getattr(model, "name", "") or "").replace("models/", "")
            actions = getattr(model, "supported_actions", None) or []
            supports_gen = (not actions) or ("generateContent" in actions)
            if (
                supports_gen
                and "flash" in name.lower()
                and not name.startswith("gemini-2.5")
                and "tts" not in name.lower()
                and "image" not in name.lower()
                and "audio" not in name.lower()
            ):
                available_flash.append(name)
    except Exception:
        pass

    for preferred in PREFERRED_FLASH_MODELS:
        if preferred in available_flash:
            _ACTIVE_MODEL = preferred
            return _ACTIVE_MODEL

    if available_flash:
        _ACTIVE_MODEL = available_flash[0]
        return _ACTIVE_MODEL

    _ACTIVE_MODEL = "gemini-3.5-flash"
    return _ACTIVE_MODEL


async def _decode_image_part(image_data_url: str) -> Optional[types.Part]:
    """Convert either a base64 data URL or an HTTPS sample image URL into a Gemini Part."""
    if not image_data_url:
        return None

    if image_data_url.startswith("data:"):
        m = re.match(r"^data:([^;]+);base64,(.+)$", image_data_url, re.S)
        if not m:
            return None
        mime_type = m.group(1).strip()
        raw_bytes = base64.b64decode(m.group(2))
        return types.Part.from_bytes(data=raw_bytes, mime_type=mime_type)

    if image_data_url.startswith("http"):
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(image_data_url, follow_redirects=True)
            if resp.status_code == 200 and resp.content:
                mime_type = (resp.headers.get("content-type") or "image/jpeg").split(";")[0].strip()
                return types.Part.from_bytes(data=resp.content, mime_type=mime_type)

    return None


def _make_gen_config(model_name: str, **kwargs: Any) -> types.GenerateContentConfig:
    """Build GenerateContentConfig with thinking_budget=0 when supported to cut latency."""
    if (
        hasattr(types, "ThinkingConfig")
        and "thinking_config" not in kwargs
        and "3.5-flash-lite" not in model_name
    ):
        kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
    return types.GenerateContentConfig(**kwargs)


def _try_fast_exact_identify(query: str) -> Optional[dict[str, Any]]:
    """
    Instant <5ms specificity bypass (0 Gemini calls) when user enters a clear exact brand + model name
    such as 'Sony WH-1000XM5', 'Samsung Galaxy S24 FE', or 'Apple AirPods Pro 2 USB-C'.
    """
    clean = re.sub(r"\s+", " ", (query or "").strip())
    words = clean.split(" ")
    if len(words) < 2 or len(words) > 9:
        return None

    lower_words = [w.lower().strip(",.?!") for w in words]
    # Reject descriptive or shopping-intent phrases immediately so Gemini evaluates them carefully
    if any(w in VAGUE_OR_DESCRIPTIVE_WORDS for w in lower_words):
        return None

    has_digit_model = any(
        any(ch.isdigit() for ch in w) and re.search(r"[a-zA-Z0-9-]{2,}", w)
        for w in lower_words
    )
    has_exact_suffix = any(w in EXACT_MODEL_SUFFIXES for w in lower_words)
    first_brand = lower_words[0] in KNOWN_EXACT_BRANDS or words[0][0].isupper()

    if not (first_brand and (has_digit_model or has_exact_suffix)):
        return None

    brand = words[0].capitalize() if words[0].islower() else words[0]
    slug = re.sub(r"[^a-z0-9]+", "-", clean.lower()).strip("-") or "product"
    candidate = {
        "canonicalId": slug,
        "confidence": 99,
        "name": clean,
        "brand": brand,
        "variant": "Standard Retail Edition",
        "probableOrigin": f"{brand} (Brand) · Verified in Stage 2",
        "queryEn": clean,
        "queryZh": clean,
        "imageUrl": "",
        "imageSource": "Retailer Catalog",
    }
    return {
        "needs_confirmation": False,
        "reason": f"Exact product model detected ({clean}) — skipping confirmation for instant retailer search.",
        "candidates": [candidate],
        "totalAvailable": 1,
        "hasMore": False,
        "cached": False,
        "model": "fast-exact-bypass",
    }


async def identify_product(req: IdentifyRequest) -> dict[str, Any]:
    """Stage 1: Identify candidate products fast (0ms for clear names, ~1-3s for descriptions/photos)."""
    has_image = bool(req.imageDataUrl)
    image_sig = (
        hashlib.sha256((req.imageDataUrl or "").encode("utf-8")).hexdigest()[:16]
        if has_image
        else "noimg"
    )
    raw_key = json.dumps(
        {
            "q": req.query.strip().lower(),
            "img": image_sig,
            "hint": req.refinementHint.strip().lower(),
            "offset": req.offset,
            "limit": req.limit,
        },
        sort_keys=True,
    )
    cache_key = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

    cached = get_identify_cache(cache_key)
    if cached is not None:
        increment_metric("identify_hits")
        increment_metric("gemini_calls_saved")
        return {**cached, "cached": True}

    # Instant fast-path for exact brand + model names (0 Gemini calls, <5ms)
    if not has_image and not req.refinementHint.strip() and req.offset == 0:
        fast_res = _try_fast_exact_identify(req.query)
        if fast_res is not None:
            increment_metric("gemini_calls_saved")
            set_identify_cache(cache_key, fast_res, IDENTIFY_TTL)
            return fast_res

    client = get_client()
    model_name = resolve_model()

    force_confirmation = has_image or bool(req.refinementHint.strip()) or req.offset > 0
    desired_count = req.limit

    prompt = f"""You are a fast consumer product identification assistant for a price comparison site.

User text input: "{req.query.strip()}"
Photo attached: {has_image}
Additional refinement clue from user: "{req.refinementHint.strip()}"
Pagination offset: {req.offset}
Requested candidates if confirmation is needed: {desired_count}

Rules:
1. Decide `needs_confirmation`:
   - Set `needs_confirmation = true` if a photo is attached, OR if a refinement clue was provided, OR if offset > 0, OR if the text is a description, category phrase, or ambiguous product family without an exact model.
   - Set `needs_confirmation = false` ONLY when Photo attached is False, offset == 0, refinement clue is empty, AND text is ALREADY an exact unambiguous product model name.
2. Candidates:
   - If `needs_confirmation == false`: return 1 canonical product candidate.
   - If `needs_confirmation == true`: return {desired_count} distinct real-world consumer products matching the input (if offset > 0, return different models/brands than top {req.offset}).
   - Keep descriptions concise; include accurate `queryEn` and Simplified Chinese `queryZh` for Taobao/Pinduoduo.
"""

    contents: list[Any] = [prompt]
    if has_image and req.imageDataUrl:
        img_part = await _decode_image_part(req.imageDataUrl)
        if img_part is not None:
            contents.append(img_part)

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=contents,
            config=_make_gen_config(
                model_name,
                response_mime_type="application/json",
                response_schema=GeminiIdentifyResult,
                temperature=0.2,
            ),
        )
    except genai_errors.ClientError:
        # Automatic fast fallback to gemini-3.1-flash-lite if primary Flash model hits transient error/RPM
        model_name = "gemini-3.1-flash-lite"
        response = client.models.generate_content(
            model=model_name,
            contents=contents,
            config=_make_gen_config(
                model_name,
                response_mime_type="application/json",
                response_schema=GeminiIdentifyResult,
                temperature=0.2,
            ),
        )
    increment_metric("gemini_calls_made")

    parsed = GeminiIdentifyResult.model_validate_json(response.text)
    if force_confirmation:
        parsed.needs_confirmation = True
    if not parsed.needs_confirmation and parsed.candidates:
        parsed.candidates = parsed.candidates[:1]

    raw_candidates = [c.model_dump() for c in parsed.candidates]
    # Only enrich candidate thumbnails when confirmation UI is shown (saves ~1.5s when skipped)
    if parsed.needs_confirmation:
        enriched_candidates = await resolve_candidates_images(raw_candidates)
    else:
        enriched_candidates = raw_candidates

    payload = {
        "needs_confirmation": parsed.needs_confirmation,
        "reason": parsed.reason,
        "candidates": enriched_candidates,
        "totalAvailable": len(enriched_candidates) if not parsed.needs_confirmation else req.offset + len(enriched_candidates) + 6,
        "hasMore": parsed.needs_confirmation,
        "cached": False,
        "model": model_name,
    }
    set_identify_cache(cache_key, payload, IDENTIFY_TTL)
    return payload


def _extract_grounding_urls(response: Any) -> list[str]:
    """Extract real URLs returned by Google Search grounding chunks."""
    urls: list[str] = []
    for cand in getattr(response, "candidates", None) or []:
        meta = getattr(cand, "grounding_metadata", None)
        if not meta:
            continue
        for chunk in getattr(meta, "grounding_chunks", None) or []:
            web = getattr(chunk, "web", None)
            uri = getattr(web, "uri", None) if web else None
            if uri and uri.startswith("http"):
                urls.append(uri)
    return list(dict.fromkeys(urls))


async def _resolve_redirect_urls(urls: list[str]) -> dict[str, str]:
    """Resolve vertexaisearch grounding redirect URLs to final merchant URLs without touching gated pages."""
    resolved: dict[str, str] = {}
    targets = [u for u in urls if "vertexaisearch.cloud.google.com" in u][:8]
    if not targets:
        return resolved

    async with httpx.AsyncClient(timeout=2.0, follow_redirects=False) as hc:
        async def resolve_one(u: str) -> None:
            try:
                r = await hc.head(u)
                loc = r.headers.get("location")
                if loc and loc.startswith("http"):
                    resolved[u] = loc
            except Exception:
                pass

        await asyncio.gather(*(resolve_one(u) for u in targets))
    return resolved


def _is_quota_or_400(err: Exception) -> tuple[bool, bool]:
    msg = str(err)
    code = getattr(err, "code", None)
    is_429 = code == 429 or "429" in msg or "RESOURCE_EXHAUSTED" in msg
    is_400 = code == 400 or ("400" in msg and "INVALID_ARGUMENT" in msg)
    return is_429, is_400


def _generate_search_synthesis_sync(
    model_name: str,
    prompt: str,
    has_live_evidence: bool,
) -> tuple[GeminiSearchResult, list[str], str, str]:
    """
    Run fast Stage 2 Gemini synthesis:
      - If Serper / store evidence already supplied live prices & direct URLs, skip redundant
        google_search tool calls (unless native Google Search isn't in 429 cooldown & Serper isn't configured).
      - On 429 Search Grounding quota exhaustion, record a 600s cooldown so subsequent searches
        do not waste an extra roundtrip failing on 429.
    """
    global _GROUNDING_COOLDOWN_UNTIL
    client = get_client()

    # Try native Gemini google_search grounding only when no Serper key is configured and not in 429 cooldown
    should_try_native_grounding = (not config.SERPER_API_KEY) and (time.time() >= _GROUNDING_COOLDOWN_UNTIL)

    if should_try_native_grounding:
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=_make_gen_config(
                    model_name,
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    response_mime_type="application/json",
                    response_schema=GeminiSearchResult,
                    temperature=0.1,
                ),
            )
            grounded_urls = _extract_grounding_urls(resp)
            return GeminiSearchResult.model_validate_json(resp.text), grounded_urls, "gemini-google-search", model_name
        except genai_errors.ClientError as err:
            is_429, is_400 = _is_quota_or_400(err)
            if not is_429 and not is_400:
                raise
            if is_429:
                _GROUNDING_COOLDOWN_UNTIL = time.time() + 600.0
            elif is_400:
                try:
                    grounded_resp = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=_make_gen_config(
                            model_name,
                            tools=[types.Tool(google_search=types.GoogleSearch())],
                            temperature=0.1,
                        ),
                    )
                    increment_metric("gemini_calls_made")
                    grounded_urls = _extract_grounding_urls(grounded_resp)
                    struct_resp = client.models.generate_content(
                        model=model_name,
                        contents=f"Structure this research into the requested JSON schema:\n{grounded_resp.text}",
                        config=_make_gen_config(
                            model_name,
                            response_mime_type="application/json",
                            response_schema=GeminiSearchResult,
                            temperature=0.0,
                        ),
                    )
                    return GeminiSearchResult.model_validate_json(struct_resp.text), grounded_urls, "gemini-google-search", model_name
                except genai_errors.ClientError as err2:
                    is_429_2, _ = _is_quota_or_400(err2)
                    if is_429_2:
                        _GROUNDING_COOLDOWN_UNTIL = time.time() + 600.0
                    else:
                        raise

    mode = "serper-live-grounded" if config.SERPER_API_KEY else ("store-api-hybrid" if has_live_evidence else "gemini-standard-quota-fallback")
    try:
        fb_resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=_make_gen_config(
                model_name,
                response_mime_type="application/json",
                response_schema=GeminiSearchResult,
                temperature=0.1,
            ),
        )
        return GeminiSearchResult.model_validate_json(fb_resp.text), [], mode, model_name
    except genai_errors.ClientError:
        fallback_model = "gemini-3.1-flash-lite"
        fb_resp = client.models.generate_content(
            model=fallback_model,
            contents=prompt,
            config=_make_gen_config(
                fallback_model,
                response_mime_type="application/json",
                response_schema=GeminiSearchResult,
                temperature=0.1,
            ),
        )
        return GeminiSearchResult.model_validate_json(fb_resp.text), [], mode, fallback_model


def _format_evidence_block(evidence_list: list[dict[str, Any]]) -> str:
    if not evidence_list:
        return "None (no external storefront hits for this product; rely on accurate current Dec 2026 street prices)."
    lines: list[str] = []
    for ev in evidence_list:
        price_str = f"{ev['priceCurrency']} {ev['priceValue']:.2f}" if ev.get("priceValue") else "See listing"
        rev_str = f"{ev['reviewCount']} reviews, {ev['rating']} stars" if ev.get("rating") else "n/a"
        deliv_str = ev.get("deliveryRaw") or "n/a"
        lines.append(
            f"[{ev['id']}] platform={ev['platform']} | seller=\"{ev['sellerName']}\" | "
            f"condition={ev['condition']} | price={price_str} | delivery=\"{deliv_str}\" | "
            f"rating={rev_str} | title=\"{ev['title'][:85]}\""
        )
    return "\n".join(lines)


async def search_retailers(req: SearchRequest) -> dict[str, Any]:
    """Stage 2: Fast concurrent live evidence + multi-seller synthesis with 24h SQLite caching."""
    dest_code = req.destination.upper() if req.destination.upper() in DESTINATIONS else "SG"
    dest_info = DESTINATIONS[dest_code]

    cand = req.candidate
    slug_raw = f"{cand.canonicalId}::{cand.name.strip().lower()}::{cand.variant.strip().lower()}"
    cache_key = hashlib.sha256(f"{slug_raw}::{dest_code}".encode("utf-8")).hexdigest()

    if not req.forceRefresh:
        cached = get_search_cache(cache_key)
        if cached is not None:
            increment_metric("search_hits")
            increment_metric("gemini_calls_saved")
            cached_copy = json.loads(json.dumps(cached))
            cached_copy["meta"]["cached"] = True
            cached_copy["meta"]["cacheNote"] = "Served from SQLite cache • 0 API calls"
            return cached_copy

    model_name = resolve_model()
    query_en = cand.queryEn or cand.name
    query_zh = cand.queryZh or cand.name

    # Fetch live store/Serper evidence and product thumbnail concurrently
    img_needed = not (cand.imageUrl and cand.imageUrl.startswith("http"))
    evidence_task = fetch_live_market_evidence(query_en, cand.brand, dest_code)
    img_task = (
        resolve_product_image(query_en, cand.brand)
        if img_needed
        else asyncio.sleep(0, result={"imageUrl": cand.imageUrl, "imageSource": cand.imageSource or "Retailer Listing"})
    )
    evidence_list, product_img = await asyncio.gather(evidence_task, img_task)

    # Prefer verified storefront/shopping image if resolve_product_image returned empty
    if not product_img.get("imageUrl"):
        for ev in evidence_list:
            if ev.get("imageUrl"):
                product_img = {"imageUrl": ev["imageUrl"], "imageSource": ev.get("sellerName") or "Retailer Listing"}
                break

    evidence_by_id = {ev["id"]: ev for ev in evidence_list}
    evidence_block = _format_evidence_block(evidence_list)

    prompt = f"""Today's date is December 2026. Build a fast, realistic multi-platform price comparison for:
- Product: {cand.name}
- Brand: {cand.brand}
- Variant/Specs: {cand.variant}
- English Query: {query_en}
- Simplified Chinese Query: {query_zh}
- Shipping Destination: {dest_info['name']} ({dest_code}), preferred local currency {dest_info['defaultCurrency']}

LIVE MARKET EVIDENCE (verified live storefront & search hits right now):
{evidence_block}

Strict Accuracy Rules:
1. Include 5 to 7 relevant platforms from: shopee, lazada, amazon, ebay, taobao, pinduoduo, aliexpress, jd, official.
2. Under EACH platform, list 2 distinct realistic sellers (3 when Live Market Evidence has multiple sellers for that platform).
3. ALWAYS incorporate relevant items from LIVE MARKET EVIDENCE first! For every seller backed by an evidence row `[id]`, set `evidenceId` to that integer `[id]` and match its EXACT `price` and `currency` (do NOT inflate to old launch MSRP!). If `condition=Pre-Owned`, label `(Pre-Owned)` in `listingTitle` and `sellerTier`. For sellers not in LIVE MARKET EVIDENCE, set `evidenceId = null` and reflect accurate CURRENT December 2026 street prices (e.g. a 2024 Samsung S24 FE or Sony WH-1000XM5 trades well below launch MSRP in Dec 2026).
4. Separate `itemPriceNative` (item price alone) and `deliveryFeeNative` (shipping fee to {dest_info['name']} in `nativeCurrency`; `0` if free shipping, `null` if `'No Direct Shipping'`).
5. Tag `deliveryStatus` strictly `'Listed'`, `'Estimated'`, or `'No Direct Shipping'`.
6. Include realistic `sellerReviewCount` (int) and `sellerStars` (float 1.0–5.0). Keep `note` short (<= 12 words).
7. For `reviewSummary`: explicitly list review source websites in `sources` and `reviewCount` (e.g. "4,200+ reviews across Shopee, Lazada, Taobao/Tmall, Amazon & eBay").
"""

    parsed, grounded_urls, search_mode, used_model = await asyncio.to_thread(
        _generate_search_synthesis_sync,
        model_name,
        prompt,
        bool(evidence_list),
    )
    increment_metric("gemini_calls_made")

    # Resolve redirect URLs if native Google Search grounding ran
    redirect_map = await _resolve_redirect_urls(grounded_urls) if grounded_urls else {}

    platforms_out: list[dict[str, Any]] = []
    direct_link_count = 0

    for plat_entry in parsed.platforms:
        plat_id = plat_entry.platform.strip().lower()
        if plat_id not in PLATFORMS_META:
            if "tmall" in plat_id:
                plat_id = "taobao"
            elif "official" in plat_id:
                plat_id = "official"
            else:
                continue

        meta = PLATFORMS_META[plat_id]
        sellers_out: list[dict[str, Any]] = []

        for idx, s in enumerate(plat_entry.sellers[:3]):
            ev = evidence_by_id.get(s.evidenceId) if s.evidenceId else None
            verified_url: Optional[str] = None
            is_direct = False

            if ev and ev.get("url"):
                verified_url = ev["url"]
                is_direct = bool(ev.get("isDirectUrl"))
            elif grounded_urls:
                # Try matching platform domain against grounded redirect targets
                for gu in grounded_urls:
                    real_u = redirect_map.get(gu, gu)
                    if plat_id != "official" and plat_id in real_u.lower():
                        verified_url = real_u
                        is_direct = True
                        break

            # Anchor item price directly to live evidence whenever available
            item_price = float(s.itemPriceNative)
            native_cur = (s.nativeCurrency or dest_info["defaultCurrency"]).upper()
            if ev and ev.get("priceValue"):
                item_price = float(ev["priceValue"])
                native_cur = (ev.get("priceCurrency") or native_cur).upper()

            listing_url = verified_url or build_seller_search_url(
                plat_id, query_en, query_zh, dest_code, s.sellerName
            )
            if is_direct:
                direct_link_count += 1

            stars = max(1.0, min(5.0, float(ev["rating"] if ev and ev.get("rating") else (s.sellerStars or 4.8))))
            rev_count = max(0, int(ev["reviewCount"] if ev and ev.get("reviewCount") else (s.sellerReviewCount or 0)))
            rev_summary = f"{rev_count:,} reviews, {stars:.1f} stars"

            sellers_out.append(
                {
                    "sellerId": f"{plat_id}-seller-{idx + 1}",
                    "platform": plat_id,
                    "sellerName": s.sellerName,
                    "sellerTier": s.sellerTier,
                    "sellerReviewCount": rev_count,
                    "sellerStars": round(stars, 1),
                    "sellerReviewSummary": rev_summary,
                    "listingTitle": s.listingTitle,
                    "itemPriceNative": item_price,
                    "nativeCurrency": native_cur,
                    "deliveryFeeNative": float(s.deliveryFeeNative) if s.deliveryFeeNative is not None else None,
                    "isCrossBorder": bool(s.isCrossBorder),
                    "deliveryStatus": s.deliveryStatus if s.deliveryStatus in {"Listed", "Estimated", "No Direct Shipping"} else "Estimated",
                    "shippingMethod": s.shippingMethod,
                    "eta": s.eta,
                    "dispatchOrigin": s.dispatchOrigin,
                    "dispatchCountryCode": (s.dispatchCountryCode or "SG").upper()[:2],
                    "note": s.note,
                    "imageUrl": (ev.get("imageUrl") if ev and ev.get("imageUrl") else product_img["imageUrl"]),
                    "listingUrl": listing_url,
                    "linkVerified": is_direct,
                }
            )

        if sellers_out:
            platforms_out.append(
                {
                    "platform": plat_id,
                    "platformName": meta["name"],
                    "platformAccent": meta["accent"],
                    "badgeBg": meta["badgeBg"],
                    "badgeText": meta["badgeText"],
                    "imageUrl": product_img["imageUrl"],
                    "imageSource": product_img["imageSource"],
                    "sellers": sellers_out,
                }
            )

    if search_mode == "serper-live-grounded":
        cache_note = (
            f"Live Serper Google Search + {used_model} ({direct_link_count} direct seller URLs) • Cached 24h"
        )
        conf_label = f"Verified Live Prices ({direct_link_count} Direct Pages)"
    elif search_mode == "store-api-hybrid":
        cache_note = (
            f"Direct Store APIs ({direct_link_count} live URLs) + {used_model} street estimates • Cached 24h"
        )
        conf_label = "Hybrid (Live Store APIs + Model Estimates)"
    elif search_mode == "gemini-google-search":
        cache_note = f"Live Gemini Grounded Search ({used_model}) • Cached 24h"
        conf_label = parsed.origin.confidence
    else:
        cache_note = f"Gemini ({used_model}) • Connect a free Serper key for direct Shopee/Lazada links • Cached 24h"
        conf_label = "Street-Price Estimate (Connect Serper for Live Marketplace URLs)"

    origin_dict = parsed.origin.model_dump()
    origin_dict["confidence"] = conf_label

    payload = {
        "product": {
            "canonicalId": cand.canonicalId,
            "name": cand.name,
            "brand": cand.brand,
            "variant": cand.variant,
            "imageUrl": product_img["imageUrl"],
            "imageSource": product_img["imageSource"],
            "queryEn": query_en,
            "queryZh": query_zh,
            "origin": origin_dict,
            "reviewSummary": parsed.reviewSummary.model_dump(),
        },
        "platforms": platforms_out,
        "meta": {
            "source": search_mode,
            "model": used_model,
            "liveEvidenceCount": len(evidence_list),
            "directLinkCount": direct_link_count,
            "groundedUrlsCount": len(grounded_urls),
            "cached": False,
            "cacheNote": cache_note,
        },
    }

    set_search_cache(cache_key, cand.name, dest_code, payload, SEARCH_TTL)
    return payload
