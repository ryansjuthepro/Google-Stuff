import { CURRENCIES, DESTINATIONS } from "./constants.js";

/**
 * Convert an amount from one currency to another via USD pivot rates.
 */
export function convertAmount(amount, fromCurrency, toCurrency) {
  if (amount == null || Number.isNaN(Number(amount))) return null;
  const from = CURRENCIES[fromCurrency] || CURRENCIES.USD;
  const to = CURRENCIES[toCurrency] || CURRENCIES.USD;
  if (from.code === to.code) return Number(amount);
  const usdValue = Number(amount) / from.ratePerUsd;
  return usdValue * to.ratePerUsd;
}

/**
 * Format numeric money cleanly with currency symbol and proper decimal precision.
 */
export function formatMoney(amount, currencyCode) {
  if (amount == null || Number.isNaN(Number(amount))) return "—";
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const decimals = cfg.decimals;
  const rounded = decimals === 0 ? Math.round(amount) : Number(amount.toFixed(decimals));
  const formattedNumber = rounded.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${cfg.symbol}${formattedNumber}`;
}

/**
 * Resolve realistic destination-aware delivery fee, status, and shipping note.
 * Keeps item price separate from delivery fee while adapting to the user's "Ships To" selection.
 */
export function resolveDestinationShipping(offer, destinationCode) {
  const dest = DESTINATIONS[destinationCode] || DESTINATIONS.SG;
  const platform = offer.platform;
  const weightKg = offer.weightKg ?? 0.6;

  // Live backend offers explicitly set linkVerified and exact destination shipping from Gemini
  if (offer.linkVerified !== undefined) {
    if (offer.deliveryStatus === "No Direct Shipping" || offer.deliveryFeeNative == null) {
      return {
        feeAmount: null,
        feeCurrency: offer.nativeCurrency || "USD",
        status: "No Direct Shipping",
        method: offer.shippingMethod || `Direct shipping unavailable to ${dest.name}`,
        eta: offer.eta || "Freight forwarder",
        directShipping: false,
      };
    }
    return {
      feeAmount: Number(offer.deliveryFeeNative),
      feeCurrency: offer.nativeCurrency || "USD",
      status: offer.deliveryStatus || "Estimated",
      method: offer.shippingMethod || `Shipping to ${dest.name}`,
      eta: offer.eta || "3–10 business days",
      directShipping: true,
    };
  }

  // Regional SEA platforms (Shopee / Lazada)
  if (platform === "shopee" || platform === "lazada") {
    if (!dest.supportsShopeeLazada) {
      return {
        feeAmount: null,
        feeCurrency: offer.nativeCurrency,
        status: "No Direct Shipping",
        method: `${platform === "shopee" ? "Shopee" : "Lazada"} operates regionally in SEA/TW; forwarder needed to ${dest.name}`,
        eta: "Freight forwarder",
        directShipping: false,
      };
    }

    if (offer.isCrossBorder) {
      const feeUsd = offer.deliveryFeeUsd ?? 2.4 + weightKg * 1.1;
      const feeLocal = convertAmount(feeUsd, "USD", dest.defaultCurrency);
      return {
        feeAmount: feeLocal,
        feeCurrency: dest.defaultCurrency,
        status: offer.deliveryStatus || "Listed",
        method: offer.shippingMethod || `Cross-Border Standard Delivery to ${dest.name}`,
        eta: offer.eta || "5–9 business days",
        directShipping: true,
      };
    }

    if (dest.shippingRegion === "SEA_HUB") {
      const hasExplicitFee = offer.deliveryFeeNative != null;
      const feeLocal = hasExplicitFee
        ? convertAmount(offer.deliveryFeeNative, offer.nativeCurrency || "SGD", dest.defaultCurrency)
        : offer.freeLocalShippingInSea === false
        ? convertAmount(2.9, "SGD", dest.defaultCurrency)
        : 0;
      return {
        feeAmount: feeLocal,
        feeCurrency: dest.defaultCurrency,
        status: offer.deliveryStatus || "Listed",
        method:
          feeLocal === 0
            ? offer.shippingMethod || `Free Local Delivery (${dest.name} warehouse)`
            : offer.shippingMethod || `Standard Local Courier (${dest.name})`,
        eta: offer.eta || "1–3 business days",
        directShipping: true,
      };
    }

    // SEA outer (PH, TH, ID)
    const feeUsd = offer.deliveryFeeUsd ?? 2.2 + weightKg * 1.5;
    const feeLocal = convertAmount(feeUsd, "USD", dest.defaultCurrency);
    return {
      feeAmount: feeLocal,
      feeCurrency: dest.defaultCurrency,
      status: offer.deliveryStatus || "Estimated",
      method: offer.shippingMethod || `Regional / Cross-Border Express to ${dest.name}`,
      eta: offer.eta || "4–8 business days",
      directShipping: true,
    };
  }

  // China domestic platforms (Taobao / Pinduoduo / JD)
  if (platform === "taobao" || platform === "pinduoduo" || platform === "jd") {
    const surcharge = offer.shippingSurchargeCny ?? 0;

    if (dest.code === "CN") {
      return {
        feeAmount: surcharge,
        feeCurrency: "CNY",
        status: "Listed",
        method: surcharge === 0 ? "Mainland Free Express (包邮)" : "Mainland Express Courier (顺丰/快递)",
        eta: offer.eta || "1–3 business days",
        directShipping: true,
      };
    }

    if (platform === "pinduoduo" && !dest.cainiaoDirect) {
      return {
        feeAmount: null,
        feeCurrency: "CNY",
        status: "No Direct Shipping",
        method: `Pinduoduo focuses on China domestic orders; requires 3rd-party forwarder to ${dest.name}`,
        eta: "10–18 days via forwarder",
        directShipping: false,
      };
    }

    if (dest.code === "HK") {
      const feeCny = 18 + Math.ceil(weightKg) * 8 + surcharge;
      return {
        feeAmount: feeCny,
        feeCurrency: "CNY",
        status: "Estimated",
        method: offer.shippingMethod || "Cainiao Direct Cross-Border to Hong Kong",
        eta: offer.eta || "2–4 business days",
        directShipping: true,
      };
    }

    if (dest.cainiaoDirect) {
      const baseCny = dest.shippingRegion === "SEA_HUB" ? 28 : 42;
      const feeCny = baseCny + Math.round(weightKg * 26) + surcharge;
      return {
        feeAmount: feeCny,
        feeCurrency: "CNY",
        status: "Estimated",
        method:
          offer.shippingMethod ||
          (platform === "pinduoduo"
            ? `Pinduoduo Direct / Consolidated Air to ${dest.name}`
            : `Cainiao Direct Air Shipping to ${dest.name}`),
        eta: offer.eta || (dest.shippingRegion === "SEA_HUB" ? "5–8 business days" : "7–12 business days"),
        directShipping: true,
      };
    }

    // Taobao / JD to US, GB, DE via official air or forwarder
    const intlCny = 95 + Math.round(weightKg * 55) + surcharge;
    return {
      feeAmount: intlCny,
      feeCurrency: "CNY",
      status: "Estimated",
      method: offer.shippingMethod || `International Air Consolidation to ${dest.name}`,
      eta: offer.eta || "9–15 business days",
      directShipping: true,
    };
  }

  // Global platforms (Amazon, eBay, AliExpress, Official Store)
  if (platform === "aliexpress") {
    const feeUsd = offer.deliveryFeeNative != null
      ? convertAmount(offer.deliveryFeeNative, offer.nativeCurrency || "USD", "USD")
      : offer.itemPriceUsd == null || offer.itemPriceUsd >= 10
      ? 0
      : 2.99;
    return {
      feeAmount: feeUsd,
      feeCurrency: "USD",
      status: offer.deliveryStatus || "Listed",
      method:
        offer.shippingMethod ||
        (feeUsd === 0
          ? `AliExpress Choice Free Shipping to ${dest.name}`
          : `AliExpress Standard Shipping to ${dest.name}`),
      eta: offer.eta || "6–12 business days",
      directShipping: true,
    };
  }

  if (platform === "ebay") {
    const sameRegion =
      (dest.code === "US" && offer.dispatchCountryCode === "US") ||
      (dest.code === "GB" && offer.dispatchCountryCode === "GB") ||
      (dest.code === "AU" && offer.dispatchCountryCode === "AU");

    const feeUsd = sameRegion
      ? offer.deliveryFeeNative ?? 0
      : offer.intlDeliveryUsd ?? 12 + Math.round(weightKg * 9);
    return {
      feeAmount: feeUsd,
      feeCurrency: "USD",
      status: offer.deliveryStatus || (sameRegion ? "Listed" : "Estimated"),
      method:
        offer.shippingMethod ||
        (sameRegion
          ? `Domestic Tracked Shipping (${dest.name})`
          : `eBay International Tracked Shipping to ${dest.name}`),
      eta: offer.eta || (sameRegion ? "3–5 business days" : "8–14 business days"),
      directShipping: true,
    };
  }

  if (platform === "amazon") {
    const localAmazon = ["SG", "US", "GB", "AU", "JP", "DE", "FR", "ES", "PT", "IT", "NL"].includes(dest.code);
    const feeUsd = localAmazon
      ? offer.deliveryFeeNative ?? 0
      : offer.intlDeliveryUsd ?? 14 + Math.round(weightKg * 10);
    return {
      feeAmount: feeUsd,
      feeCurrency: "USD",
      status: localAmazon ? offer.deliveryStatus || "Listed" : "Estimated",
      method:
        offer.shippingMethod ||
        (localAmazon
          ? `Amazon ${dest.name} Prime / Standard Delivery`
          : `AmazonGlobal Priority Shipping to ${dest.name}`),
      eta: offer.eta || (localAmazon ? "1–3 business days" : "6–10 business days"),
      directShipping: true,
    };
  }

  // Official Store fallback
  return {
    feeAmount: offer.deliveryFeeNative ?? 0,
    feeCurrency: offer.nativeCurrency,
    status: offer.deliveryStatus || "Listed",
    method: offer.shippingMethod || `Authorized Store Courier (${dest.name})`,
    eta: offer.eta || "2–5 business days",
    directShipping: true,
  };
}

/**
 * Compute converted item price, delivery fee, and total landed price for UI rendering & sorting.
 */
export function computeRetailerTotals(offer, targetCurrency, destinationCode) {
  const shipping = resolveDestinationShipping(offer, destinationCode);
  const itemConverted = convertAmount(offer.itemPriceNative, offer.nativeCurrency, targetCurrency);
  const deliveryConverted =
    shipping.feeAmount != null
      ? convertAmount(shipping.feeAmount, shipping.feeCurrency, targetCurrency)
      : null;
  const totalConverted =
    itemConverted != null && deliveryConverted != null ? itemConverted + deliveryConverted : null;

  return {
    itemConverted,
    itemFormatted: formatMoney(itemConverted, targetCurrency),
    itemNativeFormatted: `${formatMoney(offer.itemPriceNative, offer.nativeCurrency)} (${offer.nativeCurrency})`,
    deliveryConverted,
    deliveryFormatted:
      deliveryConverted == null
        ? "Forwarder Req."
        : deliveryConverted === 0
        ? `Free (${formatMoney(0, targetCurrency)})`
        : formatMoney(deliveryConverted, targetCurrency),
    deliveryNativeFormatted:
      shipping.feeAmount == null
        ? "Direct shipping unavailable"
        : shipping.feeAmount === 0
        ? "Free shipping"
        : `${formatMoney(shipping.feeAmount, shipping.feeCurrency)} (${shipping.feeCurrency})`,
    totalConverted,
    totalFormatted:
      totalConverted != null ? formatMoney(totalConverted, targetCurrency) : "Item Only + Forwarder",
    shipping,
  };
}
