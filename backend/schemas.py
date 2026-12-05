"""
Pydantic models for API requests and strict Gemini Structured Outputs.
"""

from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


# ---------- API Request Schemas ----------

class IdentifyRequest(BaseModel):
    query: str = ""
    imageDataUrl: Optional[str] = None
    imageName: Optional[str] = ""
    refinementHint: str = ""
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=6, ge=1, le=12)


class CandidateItem(BaseModel):
    canonicalId: str = "custom"
    confidence: int = 90
    name: str
    brand: str = ""
    variant: str = ""
    probableOrigin: str = ""
    queryEn: str = ""
    queryZh: str = ""
    imageUrl: Optional[str] = None
    imageSource: Optional[str] = None


class SearchRequest(BaseModel):
    candidate: CandidateItem
    destination: str = "SG"
    forceRefresh: bool = False


class SerperKeyRequest(BaseModel):
    serperApiKey: str


# ---------- Gemini Structured Output Schemas (Stage 1: Identify) ----------

class GeminiCandidate(BaseModel):
    canonicalId: str = Field(description="Lowercase hyphenated slug e.g. 'sony-wh-1000xm5'.")
    confidence: int = Field(description="Confidence score 1 to 100.")
    name: str = Field(description="Full consumer product name including brand and model.")
    brand: str = Field(description="Brand or manufacturer name.")
    variant: str = Field(description="Key edition, capacity, connectivity, or size specs.")
    probableOrigin: str = Field(description="Probable brand HQ and manufacturing origin, e.g. 'Japan (Brand) · Malaysia (Mfg)'.")
    queryEn: str = Field(description="Clean English marketplace search keywords.")
    queryZh: str = Field(description="Accurate Simplified Chinese marketplace search keywords for Taobao/Pinduoduo.")


class GeminiIdentifyResult(BaseModel):
    needs_confirmation: bool = Field(
        description="False ONLY if text-only input is already a specific, unambiguous brand+model name. True for descriptions, vague product families, or photos."
    )
    reason: str = Field(description="Brief user-facing explanation of why confirmation is needed or skipped.")
    candidates: list[GeminiCandidate] = Field(description="1 canonical candidate if needs_confirmation is False, else N distinct candidates.")


# ---------- Gemini Structured Output Schemas (Stage 2: Grounded Multi-Retailer Search) ----------

class GeminiOrigin(BaseModel):
    brandCountry: str = Field(description="Country where the brand is headquartered.")
    brandFlag: str = Field(description="Country flag emoji for brandCountry.")
    manufacturedIn: str = Field(description="Primary country/region where retail units are manufactured or dispatched.")
    mfgFlag: str = Field(description="Country flag emoji for manufacturedIn.")
    confidence: str = Field(description="Verification confidence label, e.g. 'Verified via Search Grounding'.")
    note: str = Field(description="Concise 1-2 sentence explanation of brand HQ and manufacturing/dispatch origin.")


class GeminiReviewDigest(BaseModel):
    overallRating: float = Field(description="Overall consensus rating out of 5.0.")
    reviewCount: str = Field(description="Summary string naming review volume AND source websites, e.g. '6,400+ reviews across Shopee, Lazada, Taobao/Tmall, Amazon & eBay'.")
    sources: list[str] = Field(description="List of websites/platforms where buyer reviews were synthesized from.")
    digest: str = Field(description="Concise 2-3 sentence synthesis of real buyer feedback across platforms.")
    pros: list[str] = Field(description="2 to 4 short bullet points of common buyer praise.")
    cons: list[str] = Field(description="2 to 3 short bullet points of common complaints or watch-outs.")


class GeminiSellerOffer(BaseModel):
    sellerName: str = Field(description="Storefront or seller name on this platform, e.g. 'Sony Official Store' or '百亿补贴品牌频道'.")
    sellerTier: str = Field(description="Seller badge/tier, e.g. 'Shopee Mall', 'Preferred+', 'Tmall Flagship', 'Top Rated Plus', 'FBA'.")
    sellerReviewCount: int = Field(description="Approximate number of reviews/ratings for this seller or listing.")
    sellerStars: float = Field(description="Seller/listing star rating out of 5.0 (e.g. 4.9).")
    listingTitle: str = Field(description="Listing title on this seller's storefront.")
    itemPriceNative: float = Field(description="Product item price alone (EXCLUDING shipping) in nativeCurrency.")
    nativeCurrency: str = Field(description="3-letter ISO currency code e.g. SGD, MYR, CNY, USD, EUR, GBP.")
    deliveryFeeNative: Optional[float] = Field(description="Delivery fee to destination in nativeCurrency (0 if free; null if no direct shipping).")
    isCrossBorder: bool = Field(description="True if shipped cross-border from overseas.")
    deliveryStatus: str = Field(description="Strictly one of: 'Listed', 'Estimated', or 'No Direct Shipping'.")
    shippingMethod: str = Field(description="Shipping method description, e.g. 'Shopee Mall Free Local Delivery' or 'Cainiao Direct Air'.")
    eta: str = Field(description="Estimated delivery window e.g. '2-4 business days'.")
    dispatchOrigin: str = Field(description="Dispatch city/country e.g. 'Shenzhen, China' or 'Local Warehouse'.")
    dispatchCountryCode: str = Field(description="2-letter ISO code of dispatch country e.g. 'CN', 'SG', 'US'.")
    note: str = Field(description="Short note (<= 12 words) about condition, warranty, or packaging.")
    evidenceId: Optional[int] = Field(description="1-based ID from LIVE MARKET EVIDENCE if this seller came from live evidence, else null.")


class GeminiPlatformEntry(BaseModel):
    platform: str = Field(description="Platform ID: one of 'shopee', 'lazada', 'taobao', 'pinduoduo', 'amazon', 'ebay', 'aliexpress', 'jd', 'official'.")
    sellers: list[GeminiSellerOffer] = Field(description="2 to 3 distinct sellers/storefronts selling this product on this platform.")


class GeminiSearchResult(BaseModel):
    origin: GeminiOrigin
    reviewSummary: GeminiReviewDigest
    platforms: list[GeminiPlatformEntry] = Field(description="6 to 8 relevant platforms with multiple sellers each.")
