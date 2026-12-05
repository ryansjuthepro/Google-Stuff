# Scoutly — Global Price, Shipping & Origin Scout

Compare product prices, separate delivery fees, product origins, buyer reviews, and multiple sellers per e-commerce site in one place.

## Features

- **Multimodal Product Input:** Search by exact product name (skips confirmation for instant comparison), short description, or uploaded/pasted product photo.
- **Conditional Human-in-the-Loop Confirmation:** Displays **6 visual product candidates** with real retailer photos only when an input is descriptive or photo-based, with inline editing, clue refinement, and manual entry.
- **Multi-Seller Platform Breakdown:** Compares multiple storefronts across Shopee, Lazada, Taobao/Tmall, Pinduoduo, Amazon, eBay, AliExpress, JD.com, and Official Stores — with per-seller review summaries, separated product price vs. delivery fee, and individual listing links.
- **Destination & Currency Controls:** Supports 17 shipping destinations (including Singapore, Malaysia, US, UK, Australia, Asian markets, and popular EU countries) and 12 currencies backed by cached FX rates (`open.er-api.com`) with 0 extra Gemini API calls.
- **Live Market Evidence & Caching:** Combines `google-genai` (`gemini-3.5-flash`), Serper Google Search/Shopping (`SERPER_API_KEY`), and ungated public storefront JSON APIs with a 4-table SQLite WAL cache (`identify_cache`, `search_cache`, `fx_cache`, `image_cache`).

## Architecture

- `frontend/` — Vanilla ES Modules + custom CSS single-page app (`index.html`, `css/`, `js/`).
- `backend/` — FastAPI service (`main.py`, `gemini_service.py`, `live_search.py`, `image_resolver.py`, `fx_service.py`, `cache.py`, `schemas.py`, `config.py`).

## Local Development

1. Configure environment variables in `backend/.env` (see `backend/.env.example`):
   ```ini
   GEMINI_API_KEY=your_gemini_api_key
   SERPER_API_KEY=your_serper_api_key
   ```
2. Install dependencies & run the FastAPI backend:
   ```bash
   python3 -m venv backend/.venv
   backend/.venv/bin/pip install -r backend/requirements.txt
   backend/.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000 --app-dir backend
   ```
3. Open `http://127.0.0.1:8000` (unified mode) or serve `frontend/` separately on `http://localhost:5173`.

## Cloud Run Deployment

The root `Dockerfile` packages both `backend/` and `frontend/` into one FastAPI service listening on `$PORT` (default `8080`):

```bash
gcloud run deploy scoutly \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=...,SERPER_API_KEY=...
```
