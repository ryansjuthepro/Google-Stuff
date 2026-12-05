"""
Scoutly FastAPI Backend Entrypoint.
Exposes REST endpoints for health, FX rates, Stage 1 product identification,
Stage 2 grounded multi-retailer search, and SQLite cache inspection/clearing.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

import config  # noqa: F401  (initializes SSL certs & .env)
from cache import (
    clear_all_caches,
    clear_ungrounded_search_cache,
    get_cache_stats,
    init_db,
)
from fx_service import get_exchange_rates
from gemini_service import identify_product, reset_model_cache, resolve_model, search_retailers
from live_search import validate_serper_key
from schemas import IdentifyRequest, SearchRequest, SerperKeyRequest


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Scoutly Product & Price Intelligence API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    active_model = None
    if config.GEMINI_API_KEY:
        try:
            active_model = resolve_model()
        except Exception:
            active_model = None

    return {
        "status": "ok",
        "geminiConfigured": bool(config.GEMINI_API_KEY),
        "serperConfigured": bool(config.SERPER_API_KEY),
        "activeModel": active_model,
        "cacheStats": get_cache_stats(),
    }


@app.post("/api/config/serper")
async def api_save_serper(req: SerperKeyRequest):
    ok, msg = await validate_serper_key(req.serperApiKey)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    config.save_serper_api_key(req.serperApiKey)
    cleared = clear_ungrounded_search_cache()
    reset_model_cache()
    return {
        "status": "ok",
        "serperConfigured": True,
        "clearedUngroundedCache": cleared,
        "cacheStats": get_cache_stats(),
    }


@app.get("/api/rates")
async def rates():
    return await get_exchange_rates()


@app.post("/api/identify")
async def api_identify(req: IdentifyRequest):
    if not req.query.strip() and not req.imageDataUrl:
        raise HTTPException(status_code=400, detail="Provide either a product query or an image.")
    try:
        result = await identify_product(req)
        result["cacheStats"] = get_cache_stats()
        return result
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini identification failed: {exc}") from exc


@app.post("/api/search")
async def api_search(req: SearchRequest):
    if not req.candidate.name.strip():
        raise HTTPException(status_code=400, detail="Candidate product name is required.")
    try:
        result = await search_retailers(req)
        result["meta"]["cacheStats"] = get_cache_stats()
        return result
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini retailer search failed: {exc}") from exc


@app.get("/api/cache/stats")
async def api_cache_stats():
    return get_cache_stats()


@app.delete("/api/cache")
async def api_clear_cache():
    return clear_all_caches()


FRONTEND_DIR = config.BASE_DIR.parent / "frontend"
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
