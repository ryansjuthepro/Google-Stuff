import { buildMockSearchResponse, classifyInput } from "./mockData.js";

function resolveApiBase() {
  if (typeof window === "undefined" || !window.location) {
    return "http://127.0.0.1:8000/api";
  }
  const { hostname, port } = window.location;
  const isLocalHost = hostname === "localhost" || hostname === "127.0.0.1";
  if (isLocalHost && port && port !== "8000" && port !== "8080") {
    return "http://127.0.0.1:8000/api";
  }
  return "/api";
}

const API_BASE = resolveApiBase();

// In-memory client fallback cache when running in Preview Mode without the FastAPI backend.
// When FastAPI is online, persistent SQLite caching on the backend handles all caching & metrics.
const identifyCache = new Map();
const searchCache = new Map();

let backendOnline = false;
let serperConfigured = false;
let latestBackendStats = null;

export async function checkBackendHealth() {
  if (typeof fetch !== "function" || typeof AbortController === "undefined") {
    backendOnline = false;
    serperConfigured = false;
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    if (res.ok) {
      const data = await res.json();
      backendOnline = true;
      serperConfigured = Boolean(data.serperConfigured);
      latestBackendStats = data.cacheStats || null;
      return true;
    }
    backendOnline = false;
    serperConfigured = false;
  } catch {
    backendOnline = false;
    serperConfigured = false;
  } finally {
    clearTimeout(timer);
  }
  return backendOnline;
}

export function isBackendOnline() {
  return backendOnline;
}

export function isSerperConfigured() {
  return serperConfigured;
}

export async function saveSerperKey(serperApiKey) {
  const res = await fetch(`${API_BASE}/config/serper`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serperApiKey }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || `Failed to save Serper key (${res.status})`);
  }
  serperConfigured = Boolean(data.serperConfigured);
  if (data.cacheStats) latestBackendStats = data.cacheStats;
  return data;
}

export async function fetchLiveRates() {
  if (!backendOnline || typeof fetch !== "function") return null;
  try {
    const res = await fetch(`${API_BASE}/rates`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function identifyProduct({
  query,
  imageDataUrl,
  imageName,
  refinementHint = "",
  offset = 0,
  limit = 6,
}) {
  if (!backendOnline) {
    await checkBackendHealth();
  }

  if (backendOnline && typeof fetch === "function") {
    const res = await fetch(`${API_BASE}/identify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, imageDataUrl, imageName, refinementHint, offset, limit }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `Identification error (${res.status})`);
    }
    if (data.cacheStats) latestBackendStats = data.cacheStats;
    return { ...data, cacheHit: Boolean(data.cached) };
  }

  // Preview mode fallback
  const normalizedQuery = (query || "").trim().toLowerCase();
  const normalizedHint = (refinementHint || "").trim().toLowerCase();
  const imageSig = imageDataUrl ? `${imageName || "img"}:${imageDataUrl.length}` : "noimg";
  const cacheKey = `${normalizedQuery}::${imageSig}::${normalizedHint}::${offset}::${limit}`;

  if (identifyCache.has(cacheKey)) {
    return { ...identifyCache.get(cacheKey), cacheHit: true };
  }

  await delay(340);
  const result = classifyInput({
    query,
    hasImage: Boolean(imageDataUrl),
    imageName,
    refinementHint,
    offset,
    limit,
  });
  identifyCache.set(cacheKey, result);
  return { ...result, cacheHit: false };
}

export async function searchRetailers({ candidate, destination, forceRefresh = false }) {
  if (!backendOnline) {
    await checkBackendHealth();
  }

  if (backendOnline && typeof fetch === "function") {
    const res = await fetch(`${API_BASE}/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidate, destination, forceRefresh }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `Retailer search error (${res.status})`);
    }
    if (data.meta?.cacheStats) latestBackendStats = data.meta.cacheStats;
    return data;
  }

  // Preview mode fallback
  const productSlug = `${candidate.canonicalId || "custom"}::${(candidate.name || "")
    .trim()
    .toLowerCase()}::${(candidate.variant || "").trim().toLowerCase()}`;
  const cacheKey = `${productSlug}::${destination}`;

  if (!forceRefresh && searchCache.has(cacheKey)) {
    const cachedPayload = searchCache.get(cacheKey);
    return {
      ...cachedPayload,
      meta: {
        ...cachedPayload.meta,
        cached: true,
        cacheNote: "Served from client cache • 0 API calls",
      },
    };
  }

  await delay(forceRefresh ? 650 : 520);
  const freshPayload = buildMockSearchResponse(candidate, destination);
  freshPayload.meta.cached = false;
  freshPayload.meta.cacheNote = "Fresh preview search (saved to client cache)";
  searchCache.set(cacheKey, freshPayload);
  return freshPayload;
}

export function getCacheStats() {
  if (backendOnline && latestBackendStats) {
    return {
      backend: true,
      identifyEntries: latestBackendStats.identifyEntries ?? 0,
      searchEntries: latestBackendStats.searchEntries ?? 0,
      geminiCallsSaved: latestBackendStats.geminiCallsSaved ?? 0,
    };
  }
  return {
    backend: false,
    identifyEntries: identifyCache.size,
    searchEntries: searchCache.size,
    geminiCallsSaved: 0,
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
