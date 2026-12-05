import { PLATFORMS } from "./constants.js";
import { convertAmount } from "./currency.js";
import { getProductImageMeta, getProductVisualDataUrl } from "./productImages.js";

/**
 * Real e-commerce product photograph used for the "Try Sample Product Photo" quick demo.
 */
export const SAMPLE_PRODUCT_IMAGE_DATA_URL =
  "https://cdn.shopify.com/s/files/1/0835/9706/6540/files/24549-STCCM-Keychron-M5-Wireless-Vertical-Mouse.jpg?v=1744747986";

const PRODUCT_CATALOG = {
  "sony-wh-1000xm5": {
    canonicalId: "sony-wh-1000xm5",
    name: "Sony WH-1000XM5 Wireless Noise-Canceling Headphones",
    brand: "Sony",
    variant: "Over-Ear Bluetooth 5.2 · 30h Battery · Black / Silver",
    origin: {
      brandCountry: "Japan",
      brandFlag: "🇯🇵",
      manufacturedIn: "Malaysia",
      mfgFlag: "🇲🇾",
      confidence: "Verified Brand & Packaging Spec",
      note: "Sony Corporation (Tokyo, Japan). Consumer units for global/APAC retail are primarily manufactured in Malaysia.",
    },
    queryEn: "Sony WH-1000XM5",
    queryZh: "索尼 WH-1000XM5 头戴式降噪耳机",
    weightKg: 0.72,
    reviewSummary: {
      overallRating: 4.8,
      reviewCount: "18,400+ reviews across Amazon, Shopee, Lazada, Taobao/Tmall, eBay & AliExpress",
      sources: ["Amazon", "Shopee", "Lazada", "Taobao / Tmall", "Pinduoduo", "eBay", "AliExpress"],
      digest:
        "Consistently praised for industry-leading active noise cancellation, clear call microphones, and lightweight comfort. Main complaints focus on the non-folding hinge design (large carrying case) and warm earpads in humid climates.",
      pros: [
        "Top-tier ANC for commuting and flights",
        "Natural multipoint Bluetooth + 30-hour battery",
        "Noticeably lighter headband than XM4",
      ],
      cons: [
        "Ear cups do not fold inward compactly",
        "Not water/sweat rated (no IPX rating)",
      ],
    },
    offers: [
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo 百亿补贴 (Subsidy)",
        listingTitle: "Sony/索尼 WH-1000XM5 国行正品 头戴式无线降噪耳机",
        itemPriceNative: 1799,
        nativeCurrency: "CNY",
        itemPriceUsd: 248,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shenzhen / Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Best mainland discount via 10B Subsidy; verify official seal on arrival.",
        verifiedUrl: null,
        hasDirectUrl: false,
      },
      {
        platform: "taobao",
        sellerTier: "Tmall Sony Flagship Store",
        listingTitle: "【官方旗舰店】索尼 WH-1000XM5 无线降噪头戴式耳机",
        itemPriceNative: 1999,
        nativeCurrency: "CNY",
        itemPriceUsd: 276,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Buyers praise Tmall official warranty packaging and fast dispatch.",
        verifiedUrl: "https://s.taobao.com/search?q=%E7%B4%A2%E5%B0%BC+WH-1000XM5",
        hasDirectUrl: true,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall · Sony Official",
        listingTitle: "Sony WH-1000XM5 Wireless Noise Canceling Headphones (Local Warranty)",
        itemPriceNative: 389,
        nativeCurrency: "SGD",
        itemPriceUsd: 290,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse (SG/MY)",
        dispatchCountryCode: "SG",
        reviewSnippet: "Fast 2-day local delivery; vouchers often drop price by S$20–S$35.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall · Audio Flagship",
        listingTitle: "Sony WH-1000XM5 Bluetooth ANC Over-Ear Headphones + Case",
        itemPriceNative: 399,
        nativeCurrency: "SGD",
        itemPriceUsd: 298,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse (SG/MY)",
        dispatchCountryCode: "SG",
        reviewSnippet: "LazMall authenticity guarantee with easy 15-day local returns.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon Official Store",
        listingTitle: "Sony WH-1000XM5 The Best Wireless Noise Canceling Headphones",
        itemPriceNative: 298,
        nativeCurrency: "USD",
        itemPriceUsd: 298,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Fulfillment Center",
        dispatchCountryCode: "US",
        reviewSnippet: "Reliable warranty support and hassle-free returns on Prime.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay Top Rated Plus",
        listingTitle: "Sony WH-1000XM5 Wireless ANC Headphones - Brand New Sealed",
        itemPriceNative: 269,
        nativeCurrency: "USD",
        itemPriceUsd: 269,
        deliveryStatus: "Listed",
        dispatchOrigin: "New Jersey, United States",
        dispatchCountryCode: "US",
        reviewSnippet: "Lower base price from authorized liquidators; check seller warranty terms.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
      {
        platform: "aliexpress",
        sellerTier: "AliExpress Brand Choice",
        listingTitle: "Original Sony WH-1000XM5 Wireless Noise Cancelling Headset",
        itemPriceNative: 279,
        nativeCurrency: "USD",
        itemPriceUsd: 279,
        deliveryStatus: "Listed",
        dispatchOrigin: "Hong Kong / Mainland China",
        dispatchCountryCode: "HK",
        reviewSnippet: "Good global shipping coverage; box may arrive with Chinese/HK manual.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
      {
        platform: "official",
        sellerTier: "Sony Store Official",
        listingTitle: "Sony WH-1000XM5 Direct Retail",
        itemPriceNative: 429,
        nativeCurrency: "SGD",
        itemPriceUsd: 320,
        deliveryFeeNative: 0,
        deliveryStatus: "Listed",
        shippingMethod: "Official Brand Courier (Free)",
        dispatchOrigin: "Authorized Regional Hub",
        dispatchCountryCode: "SG",
        reviewSnippet: "Full MSRP, includes full local manufacturer warranty & color choice.",
        verifiedUrl: null,
        hasDirectUrl: true,
      },
    ],
  },

  "apple-airpods-pro-2": {
    canonicalId: "apple-airpods-pro-2",
    name: "Apple AirPods Pro (2nd Generation, USB-C MagSafe Case)",
    brand: "Apple",
    variant: "H2 Chip · USB-C · IP54 Dust & Sweat Resistant",
    origin: {
      brandCountry: "United States",
      brandFlag: "🇺🇸",
      manufacturedIn: "Vietnam / China",
      mfgFlag: "🇻🇳",
      confidence: "Verified Brand & Assembly Info",
      note: "Designed by Apple in California (USA). USB-C AirPods Pro 2 units are assembled primarily in Vietnam and China.",
    },
    queryEn: "Apple AirPods Pro 2 USB-C",
    queryZh: "苹果 AirPods Pro 二代 USB-C",
    weightKg: 0.28,
    reviewSummary: {
      overallRating: 4.9,
      reviewCount: "42,000+ reviews across Amazon, Shopee, Lazada, JD.com, Taobao/Tmall & eBay",
      sources: ["Amazon", "Shopee", "Lazada", "JD.com", "Taobao / Tmall", "Pinduoduo", "eBay"],
      digest:
        "Benchmarked as the easiest everyday ANC earbuds for iPhone users, with crisp Adaptive Audio and seamless switching. Caution: high counterfeit risk on unverified third-party listings—always prefer Mall / Flagship / Authorized badges.",
      pros: [
        "Effortless Apple ecosystem switching & Find My speaker case",
        "Strong transparency mode and compact pocketable case",
        "Dust/sweat resistant (IP54) for workouts",
      ],
      cons: [
        "Frequent third-party clones on open marketplaces",
        "Lossless features limited to Apple Vision Pro",
      ],
    },
    offers: [
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo 百亿补贴 (Authorized)",
        listingTitle: "Apple AirPods Pro 第二代 USB-C接口 无线降噪耳机",
        itemPriceNative: 1399,
        nativeCurrency: "CNY",
        itemPriceUsd: 193,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Heavily subsidized mainland pricing; verify Apple serial number on unboxing.",
        hasDirectUrl: false,
      },
      {
        platform: "jd",
        sellerTier: "JD Apple Self-Operated",
        listingTitle: "Apple AirPods Pro (第二代) 配 MagSafe 充电盒 (USB-C)",
        itemPriceNative: 1499,
        nativeCurrency: "CNY",
        itemPriceUsd: 207,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Guangzhou, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Authorized Apple reseller in China with next-day domestic dispatch.",
        hasDirectUrl: true,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall · Apple Authorized",
        listingTitle: "Apple AirPods Pro (2nd Gen) with MagSafe Charging Case (USB-C)",
        itemPriceNative: 279,
        nativeCurrency: "SGD",
        itemPriceUsd: 208,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse (SG/MY)",
        dispatchCountryCode: "SG",
        reviewSnippet: "Trusted authorized seller; buyers confirm valid AppleCare+ eligibility.",
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall · Apple Flagship",
        listingTitle: "Apple AirPods Pro (2nd generation) USB-C",
        itemPriceNative: 289,
        nativeCurrency: "SGD",
        itemPriceUsd: 215,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Authorized Hub",
        dispatchCountryCode: "SG",
        reviewSnippet: "Official LazMall flagship store with sealed Apple box.",
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon Direct",
        listingTitle: "Apple AirPods Pro (2nd Gen) Wireless Earbuds, USB-C",
        itemPriceNative: 189,
        nativeCurrency: "USD",
        itemPriceUsd: 189,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Fulfillment",
        dispatchCountryCode: "US",
        reviewSnippet: "Frequent $189 promotion; fulfilled directly by Amazon.",
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay Certified Refurb / New",
        listingTitle: "Apple AirPods Pro 2nd Gen (USB-C) Brand New Sealed",
        itemPriceNative: 179,
        nativeCurrency: "USD",
        itemPriceUsd: 179,
        deliveryStatus: "Listed",
        dispatchOrigin: "California, United States",
        dispatchCountryCode: "US",
        reviewSnippet: "Competitive pricing, though buyers advise sticking to high-feedback sellers.",
        hasDirectUrl: true,
      },
      {
        platform: "taobao",
        sellerTier: "Tmall Apple Official",
        listingTitle: "Apple/苹果 AirPods Pro (第二代) USB-C 无线蓝牙降噪耳机",
        itemPriceNative: 1599,
        nativeCurrency: "CNY",
        itemPriceUsd: 221,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Official Apple Store on Tmall with guaranteed authenticity.",
        hasDirectUrl: true,
      },
    ],
  },

  "jisulife-neck-fan-pro1s": {
    canonicalId: "jisulife-neck-fan-pro1s",
    name: "JISULIFE Portable Bladeless Neck Fan Pro1S (5000mAh)",
    brand: "JISULIFE",
    variant: "USB-C Fast Charge · LED Display · 100-Speed Turbine",
    origin: {
      brandCountry: "China",
      brandFlag: "🇨🇳",
      manufacturedIn: "Shenzhen, China",
      mfgFlag: "🇨🇳",
      confidence: "Verified Manufacturer Info",
      note: "JISULIFE (Shenzhen Jisu Technology) designs and manufactures personal cooling fans in Guangdong, China.",
    },
    queryEn: "JISULIFE Portable Neck Fan Pro1S USB-C",
    queryZh: "几素 挂脖风扇 Pro1S 无叶 USB-C",
    weightKg: 0.42,
    reviewSummary: {
      overallRating: 4.7,
      reviewCount: "9,200+ reviews across Shopee, Lazada, Taobao/Tmall, Pinduoduo, Amazon & AliExpress",
      sources: ["Shopee", "Lazada", "Taobao / Tmall", "Pinduoduo", "Amazon", "AliExpress", "eBay"],
      digest:
        "Popular outdoor cooling fan praised for strong airflow, hair-safe bladeless vents, and accurate battery percentage screen. Note that at speeds above 70%, motor hum is noticeable in quiet indoor rooms.",
      pros: [
        "100-step dial lets you balance noise vs breeze",
        "True 5000mAh cell lasts 4–14 hours depending on speed",
        "Hair-safe concealed turbine intakes",
      ],
      cons: [
        "Audible turbine whirr above 75% power",
        "Slightly heavier on neck than 3000mAh budget fans",
      ],
    },
    offers: [
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo Brand Flagship",
        listingTitle: "几素挂脖风扇Pro1S 便携无叶充电制冷小风扇 5000毫安",
        itemPriceNative: 138,
        nativeCurrency: "CNY",
        itemPriceUsd: 19.1,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Cheapest factory-direct origin price in China; quick local courier.",
        hasDirectUrl: false,
      },
      {
        platform: "taobao",
        sellerTier: "Tmall JISULIFE Flagship",
        listingTitle: "几素挂脖风扇无叶静音便携式随身小型电风扇Pro1S",
        itemPriceNative: 159,
        nativeCurrency: "CNY",
        itemPriceUsd: 22.0,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Dongguan, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Includes upgraded USB-C cable and 1-year official replacement policy.",
        hasDirectUrl: true,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall · JISULIFE Official",
        listingTitle: "JISULIFE Neck Fan Pro1S 5000mAh Bladeless Portable USB-C",
        itemPriceNative: 42.9,
        nativeCurrency: "SGD",
        itemPriceUsd: 32.0,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse (SG/MY)",
        dispatchCountryCode: "SG",
        reviewSnippet: "Very fast delivery; popular for outdoor festivals and theme parks.",
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall · JISULIFE Store",
        listingTitle: "JISULIFE Portable Neck Fan Pro1S LED Display Rechargeable",
        itemPriceNative: 44.5,
        nativeCurrency: "SGD",
        itemPriceUsd: 33.2,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Solid build quality; reviewers love the metallic finish.",
        hasDirectUrl: true,
      },
      {
        platform: "aliexpress",
        sellerTier: "AliExpress Official Store",
        listingTitle: "JISULIFE Neck Fan Pro1S Bladeless 5000mAh USB-C Personal Fan",
        itemPriceNative: 27.9,
        nativeCurrency: "USD",
        itemPriceUsd: 27.9,
        deliveryStatus: "Listed",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Choice shipping keeps delivery free to most countries.",
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon JISULIFE Direct",
        listingTitle: "JISULIFE Portable Neck Fan Pro1S, 5000mAh Bladeless Personal Fan",
        itemPriceNative: 36.99,
        nativeCurrency: "USD",
        itemPriceUsd: 36.99,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Local Fulfillment",
        dispatchCountryCode: "US",
        reviewSnippet: "Higher retail price, compensated by fast Prime delivery & returns.",
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay PowerSeller",
        listingTitle: "JISULIFE Bladeless Neck Fan 5000mAh USB-C Rechargeable",
        itemPriceNative: 34.5,
        nativeCurrency: "USD",
        itemPriceUsd: 34.5,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Hong Kong",
        dispatchCountryCode: "HK",
        reviewSnippet: "Multiple sellers; double-check Pro1S (5000mAh) vs older FA14 model.",
        hasDirectUrl: true,
      },
    ],
  },

  "torras-coolify-cyber": {
    canonicalId: "torras-coolify-cyber",
    name: "TORRAS COOLiFY Cyber Neck Air Conditioner",
    brand: "TORRAS",
    variant: "Peltier Cooling Plates · App Control · 6000mAh USB-C",
    origin: {
      brandCountry: "China",
      brandFlag: "🇨🇳",
      manufacturedIn: "Shenzhen, China",
      mfgFlag: "🇨🇳",
      confidence: "Verified Brand Spec",
      note: "TORRAS (Shenzhen Lanhe Technologies) produces premium semiconductor cooling neck wearables in China.",
    },
    queryEn: "TORRAS COOLiFY Cyber Neck Air Conditioner",
    queryZh: "图拉斯 COOLiFY Cyber 挂脖空调",
    weightKg: 0.65,
    reviewSummary: {
      overallRating: 4.7,
      reviewCount: "3,800+ reviews across Taobao/Tmall, Shopee, Lazada, Pinduoduo, Amazon & eBay",
      sources: ["Taobao / Tmall", "Shopee", "Lazada", "Pinduoduo", "Amazon", "eBay"],
      digest:
        "True semiconductor Peltier cooling plates actually chill the skin rather than only blowing warm air. Premium flagship price and ~495g weight are the main trade-offs.",
      pros: [
        "Active cooling + heating modes via smartphone app",
        "Fast 20W USB-C charging while in use",
      ],
      cons: [
        "Costs 4–5x more than standard bladeless neck fans",
        "Cooling mode drains battery in ~2.5 hours",
      ],
    },
    offers: [
      {
        platform: "taobao",
        sellerTier: "Tmall TORRAS Flagship",
        listingTitle: "图拉斯 COOLiFY Cyber 挂脖空调 半导体制冷风扇",
        itemPriceNative: 1099,
        nativeCurrency: "CNY",
        itemPriceUsd: 151.8,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Official flagship with travel hard case included.",
        hasDirectUrl: true,
      },
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo Brand Channel",
        listingTitle: "图拉斯挂脖空调 COOLiFY Cyber 制冷小风扇",
        itemPriceNative: 989,
        nativeCurrency: "CNY",
        itemPriceUsd: 136.6,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Guangdong, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Lowest price during seasonal coupon promos.",
        hasDirectUrl: false,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall · TORRAS",
        listingTitle: "TORRAS COOLiFY Cyber Smart Neck Air Conditioner",
        itemPriceNative: 249,
        nativeCurrency: "SGD",
        itemPriceUsd: 185.8,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Rapid local dispatch with 1-year warranty.",
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall · TORRAS Official",
        listingTitle: "TORRAS COOLiFY Cyber Wearable Neck Conditioner",
        itemPriceNative: 255,
        nativeCurrency: "SGD",
        itemPriceUsd: 190.3,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Strong cooling performance praised by commuters.",
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon TORRAS Store",
        listingTitle: "TORRAS COOLiFY Cyber Neck Air Conditioner",
        itemPriceNative: 219,
        nativeCurrency: "USD",
        itemPriceUsd: 219,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Fulfillment",
        dispatchCountryCode: "US",
        reviewSnippet: "Frequent clip-on Amazon coupons reduce price by $30.",
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay Brand Outlet",
        listingTitle: "TORRAS COOLiFY Cyber Personal Neck Cooler Fan",
        itemPriceNative: 199,
        nativeCurrency: "USD",
        itemPriceUsd: 199,
        deliveryStatus: "Listed",
        dispatchOrigin: "United States",
        dispatchCountryCode: "US",
        reviewSnippet: "Open-box and new deals available.",
        hasDirectUrl: true,
      },
    ],
  },

  "logitech-mx-vertical": {
    canonicalId: "logitech-mx-vertical",
    name: "Logitech MX Vertical Wireless Ergonomic Mouse",
    brand: "Logitech",
    variant: "57° Ergonomic Angle · USB-C · Bluetooth + Logi Bolt/Unifying",
    origin: {
      brandCountry: "Switzerland",
      brandFlag: "🇨🇭",
      manufacturedIn: "Suzhou, China",
      mfgFlag: "🇨🇳",
      confidence: "Verified Brand & Factory Origin",
      note: "Logitech International (Lausanne, Switzerland). Retail units are manufactured in Suzhou, China.",
    },
    queryEn: "Logitech MX Vertical Wireless Ergonomic Mouse",
    queryZh: "罗技 MX Vertical 垂直人体工学无线鼠标",
    weightKg: 0.35,
    reviewSummary: {
      overallRating: 4.7,
      reviewCount: "14,100+ reviews across Amazon, Shopee, Lazada, Taobao/Tmall, eBay & AliExpress",
      sources: ["Amazon", "Shopee", "Lazada", "Taobao / Tmall", "Pinduoduo", "eBay", "AliExpress"],
      digest:
        "Gold standard 57° handshake-grip mouse for reducing wrist pronation. Suits medium-to-large hands best; users with smaller hands often prefer the Logitech Lift instead.",
      pros: [
        "Significantly reduces forearm strain within 1 week",
        "USB-C rechargeable + multi-device Flow switching",
      ],
      cons: [
        "Rubberized grip can show wear after 2+ years",
        "Too tall for smaller hands",
      ],
    },
    offers: [
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo Brand Subsidy",
        listingTitle: "罗技 MX Vertical 垂直无线鼠标 人体工学 USB-C",
        itemPriceNative: 429,
        nativeCurrency: "CNY",
        itemPriceUsd: 59.3,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Suzhou / Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Substantial savings compared to international MSRP.",
        hasDirectUrl: false,
      },
      {
        platform: "taobao",
        sellerTier: "Tmall Logitech Official",
        listingTitle: "Logitech罗技 MX Vertical 无线垂直人体工学鼠标",
        itemPriceNative: 489,
        nativeCurrency: "CNY",
        itemPriceUsd: 67.5,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Official China warranty; identical global hardware.",
        hasDirectUrl: true,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall · Logitech Official",
        listingTitle: "Logitech MX Vertical Advanced Ergonomic Wireless Mouse",
        itemPriceNative: 119,
        nativeCurrency: "SGD",
        itemPriceUsd: 88.8,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Next-day dispatch + 1-year local Logitech distributor warranty.",
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall · Logitech",
        listingTitle: "Logitech MX Vertical Wireless Mouse USB-C",
        itemPriceNative: 122,
        nativeCurrency: "SGD",
        itemPriceUsd: 91.0,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Authentic sealed stock with LazMall guarantee.",
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon Direct",
        listingTitle: "Logitech MX Vertical Wireless Mouse – Ergonomic 57° Angle",
        itemPriceNative: 84.99,
        nativeCurrency: "USD",
        itemPriceUsd: 84.99,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Fulfillment",
        dispatchCountryCode: "US",
        reviewSnippet: "Most popular ergonomic mouse on Amazon with Prime returns.",
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay Top Rated",
        listingTitle: "Logitech MX Vertical Ergonomic Wireless Mouse New",
        itemPriceNative: 76.5,
        nativeCurrency: "USD",
        itemPriceUsd: 76.5,
        deliveryStatus: "Listed",
        dispatchOrigin: "United States",
        dispatchCountryCode: "US",
        reviewSnippet: "Good deals on new and open-box corporate stock.",
        hasDirectUrl: true,
      },
      {
        platform: "aliexpress",
        sellerTier: "AliExpress Tech Global",
        listingTitle: "Original Logitech MX Vertical 4000DPI Wireless Mouse",
        itemPriceNative: 69.9,
        nativeCurrency: "USD",
        itemPriceUsd: 69.9,
        deliveryStatus: "Listed",
        dispatchOrigin: "Mainland China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Genuine Chinese-market retail box with English software support.",
        hasDirectUrl: true,
      },
    ],
  },
};

const MOUSE_POOL = [
  {
    canonicalId: "logitech-mx-vertical",
    confidence: 93,
    name: "Logitech MX Vertical Wireless Ergonomic Mouse",
    brand: "Logitech",
    variant: "57° Angle · USB-C · Large/Medium Hand",
    probableOrigin: "Switzerland (Brand) · China (Mfg)",
    queryEn: "Logitech MX Vertical Wireless Ergonomic Mouse",
    queryZh: "罗技 MX Vertical 垂直无线鼠标",
  },
  {
    canonicalId: "logitech-lift",
    confidence: 82,
    name: "Logitech Lift Vertical Ergonomic Mouse",
    brand: "Logitech",
    variant: "57° Angle · Silent Clicks · Small/Medium Hand",
    probableOrigin: "Switzerland (Brand) · China (Mfg)",
    queryEn: "Logitech Lift Vertical Ergonomic Mouse",
    queryZh: "罗技 Lift 垂直人体工学鼠标",
  },
  {
    canonicalId: "anker-vertical",
    confidence: 71,
    name: "Anker 2.4G Wireless Vertical Ergonomic Mouse",
    brand: "Anker",
    variant: "Budget 800/1200/1600 DPI · USB Receiver",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "Anker 2.4G Wireless Vertical Ergonomic Mouse",
    queryZh: "安克 无线垂直人体工学鼠标",
  },
  {
    canonicalId: "razer-pro-click",
    confidence: 66,
    name: "Razer Pro Click Wireless Ergonomic Mouse",
    brand: "Razer",
    variant: "Sculpted White/Grey · Bluetooth + 2.4GHz · 16K DPI",
    probableOrigin: "Singapore/USA (Brand) · China (Mfg)",
    queryEn: "Razer Pro Click Wireless Ergonomic Mouse",
    queryZh: "雷蛇 Pro Click 无线人体工学鼠标",
  },
  {
    canonicalId: "keychron-m6",
    confidence: 61,
    name: "Keychron M6 Wireless Ergonomic Mouse",
    brand: "Keychron",
    variant: "Dual Scroll Wheels · 2.4GHz + BT · USB-C",
    probableOrigin: "Hong Kong (Brand) · China (Mfg)",
    queryEn: "Keychron M6 Wireless Ergonomic Mouse",
    queryZh: "Keychron M6 无线人体工学鼠标",
  },
  {
    canonicalId: "protoarc-em11",
    confidence: 55,
    name: "ProtoArc EM11 Vertical Wireless Ergonomic Mouse",
    brand: "ProtoArc",
    variant: "Tri-Mode BT + USB · Rechargeable · RGB Trim",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "ProtoArc EM11 Vertical Wireless Mouse",
    queryZh: "ProtoArc EM11 垂直无线鼠标",
  },
];

const NECK_FAN_POOL = [
  {
    canonicalId: "jisulife-neck-fan-pro1s",
    confidence: 91,
    name: "JISULIFE Portable Bladeless Neck Fan Pro1S (5000mAh)",
    brand: "JISULIFE",
    variant: "USB-C · 100-Speed Turbine · LED Display",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "JISULIFE Portable Neck Fan Pro1S USB-C",
    queryZh: "几素 挂脖风扇 Pro1S 无叶 USB-C",
  },
  {
    canonicalId: "torras-coolify-cyber",
    confidence: 80,
    name: "TORRAS COOLiFY Cyber Neck Air Conditioner",
    brand: "TORRAS",
    variant: "Active Semiconductor Cooling · 6000mAh USB-C",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "TORRAS COOLiFY Cyber Neck Air Conditioner",
    queryZh: "图拉斯 COOLiFY Cyber 挂脖空调",
  },
  {
    canonicalId: "baseus-foldable-neck-fan",
    confidence: 72,
    name: "JISULIFE Neck Fan Life3 (Foldable Bladeless)",
    brand: "JISULIFE",
    variant: "Flexible Foldable Collar · 4000mAh · USB-C",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "JISULIFE Neck Fan Life3 Foldable USB-C",
    queryZh: "几素 Life3 折叠无叶挂脖风扇 USB-C",
  },
  {
    canonicalId: "jisulife-fa42",
    confidence: 65,
    name: "JISULIFE Neck Fan Life4 / FA42 Bladeless",
    brand: "JISULIFE",
    variant: "Lightweight 5000mAh · 5-Speed · USB-C",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "JISULIFE Neck Fan Life4 FA42 USB-C",
    queryZh: "几素 Life4 FA42 挂脖风扇",
  },
  {
    canonicalId: "ranvoo-aice-lite",
    confidence: 59,
    name: "RANVOO AICE Lite Plus Wearable Neck Cooler",
    brand: "RANVOO",
    variant: "Dual Cooling Plates · Smart Temp Control · 6000mAh",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "RANVOO AICE Lite Plus Neck Air Conditioner",
    queryZh: "锐舞 AICE Lite Plus 挂脖空调",
  },
  {
    canonicalId: "xiaomi-mijia-fan",
    confidence: 52,
    name: "JISULIFE Neck Fan Life5 Turbo Portable",
    brand: "JISULIFE",
    variant: "Compact USB-C · High-Airflow · 4000mAh",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "JISULIFE Neck Fan Life5 USB-C",
    queryZh: "几素 Life5 挂脖风扇 USB-C",
  },
];

const AUDIO_POOL = [
  {
    canonicalId: "sony-wh-1000xm5",
    confidence: 90,
    name: "Sony WH-1000XM5 Wireless Noise-Canceling Headphones",
    brand: "Sony",
    variant: "Over-Ear Bluetooth 5.2 · 30h Battery",
    probableOrigin: "Japan (Brand) · Malaysia (Mfg)",
    queryEn: "Sony WH-1000XM5",
    queryZh: "索尼 WH-1000XM5 头戴式降噪耳机",
  },
  {
    canonicalId: "apple-airpods-pro-2",
    confidence: 82,
    name: "Apple AirPods Pro (2nd Generation, USB-C MagSafe)",
    brand: "Apple",
    variant: "In-Ear ANC · H2 Chip · IP54",
    probableOrigin: "USA (Brand) · Vietnam/China (Mfg)",
    queryEn: "Apple AirPods Pro 2 USB-C",
    queryZh: "苹果 AirPods Pro 二代 USB-C",
  },
  {
    canonicalId: "bose-qc-ultra",
    confidence: 76,
    name: "Bose QuietComfort Ultra Wireless Headphones",
    brand: "Bose",
    variant: "Over-Ear Spatial Audio · Folding Hinge · USB-C",
    probableOrigin: "USA (Brand) · China/Malaysia (Mfg)",
    queryEn: "Bose QuietComfort Ultra Headphones",
    queryZh: "Bose QuietComfort Ultra 消噪耳机",
  },
  {
    canonicalId: "sennheiser-momentum-4",
    confidence: 69,
    name: "Sennheiser Momentum 4 Wireless Headphones",
    brand: "Sennheiser",
    variant: "60h Battery · aptX Adaptive · Over-Ear",
    probableOrigin: "Germany (Brand) · China (Mfg)",
    queryEn: "Sennheiser Momentum 4 Wireless",
    queryZh: "森海塞尔 Momentum 4 无线耳机",
  },
  {
    canonicalId: "soundcore-space-q45",
    confidence: 62,
    name: "Soundcore Space Q45 Adaptive ANC Headphones",
    brand: "Soundcore (Anker)",
    variant: "Budget LDAC · 50h Battery · USB-C",
    probableOrigin: "China (Brand & Mfg)",
    queryEn: "Soundcore Space Q45 Headphones",
    queryZh: "声阔 Space Q45 降噪耳机",
  },
  {
    canonicalId: "sony-wh-ch720n",
    confidence: 54,
    name: "Sony WH-CH720N Lightweight ANC Headphones",
    brand: "Sony",
    variant: "Mid-Range 35h Battery · Lightweight 192g",
    probableOrigin: "Japan (Brand) · Vietnam (Mfg)",
    queryEn: "Sony WH-CH720N Wireless Headphones",
    queryZh: "索尼 WH-CH720N 头戴式降噪耳机",
  },
];

function enrichCandidateImages(candidates, offset = 0) {
  return candidates.map((c, idx) => {
    const imgMeta = getProductImageMeta({ ...c, index: offset + idx });
    return {
      ...c,
      imageUrl: c.imageUrl || imgMeta.url,
      imageSource: c.imageSource || imgMeta.source,
    };
  });
}

function applyRefinementClue(pool, baseQuery, refinementHint) {
  const hint = refinementHint.trim();
  if (!hint) return pool;
  const hintLower = hint.toLowerCase();
  const tokens = hintLower.split(/\s+/).filter((t) => t.length > 1);

  const scored = pool.map((c) => {
    const hay = `${c.name} ${c.brand} ${c.variant} ${c.queryEn}`.toLowerCase();
    const score = tokens.reduce((acc, t) => (hay.includes(t) ? acc + 1 : acc), 0);
    return { candidate: c, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matched = scored.filter((s) => s.score > 0).map((s) => s.candidate);
  const rest = scored.filter((s) => s.score === 0).map((s) => s.candidate);

  const combinedQuery = `${baseQuery ? `${baseQuery} ` : ""}${hint}`.trim();
  const customClueCandidate = {
    canonicalId: "custom",
    confidence: 92,
    name: `${combinedQuery} (Refined Match)`,
    brand: inferBrand(hint) || inferBrand(baseQuery),
    variant: `Matched with clue: "${hint}"`,
    probableOrigin: "To be verified during grounded search",
    queryEn: combinedQuery,
    queryZh: combinedQuery,
  };

  if (matched.length > 0) {
    return [
      ...matched.map((m, i) => ({
        ...m,
        confidence: Math.min(97, (m.confidence || 80) + 12 - i * 3),
      })),
      customClueCandidate,
      ...rest,
    ];
  }

  return [
    customClueCandidate,
    ...buildCandidatesFromHint(combinedQuery, 0, 5),
  ];
}

function paginatePool(pool, baseHint, offset = 0, limit = 6) {
  let fullPool = [...pool];
  while (fullPool.length < offset + limit) {
    const extraBatch = buildExtraVariants(baseHint || "Product", fullPool.length, 6);
    fullPool = fullPool.concat(extraBatch);
  }
  const slice = enrichCandidateImages(fullPool.slice(offset, offset + limit), offset);
  return {
    candidates: slice,
    totalAvailable: fullPool.length,
    hasMore: true,
  };
}

/**
 * Determine whether user input is clear enough to skip confirmation or needs Human-in-the-Loop review.
 * Rules per user requirement:
 * - Photo input OR descriptive/ambiguous text => needs_confirmation = true
 * - Clear, specific product name (brand + model identifier) => needs_confirmation = false
 */
export function classifyInput({
  query = "",
  hasImage = false,
  imageName = "",
  refinementHint = "",
  offset = 0,
  limit = 6,
}) {
  const clean = query.trim();
  const lower = clean.toLowerCase();
  const hintClean = refinementHint.trim();

  // Case 1: Image uploaded / pasted -> ALWAYS ask user to confirm candidate
  if (hasImage) {
    const looksLikeMouse =
      !clean || lower.includes("mouse") || lower.includes("ergonomic") || imageName.toLowerCase().includes("mouse");
    if (looksLikeMouse) {
      const pool = applyRefinementClue(MOUSE_POOL, clean || "ergonomic wireless mouse", hintClean);
      const page = paginatePool(pool, clean || "Vertical Ergonomic Mouse", offset, limit);
      return {
        needs_confirmation: true,
        reason: hintClean
          ? `Updated visual matches using clue "${hintClean}" — select a model or specify your own below.`
          : "Product photo detected — confirm the exact model or edit details before searching retailers.",
        ...page,
      };
    }

    const combinedPool = applyRefinementClue(buildCandidatesFromHint(clean, 0, 6), clean, hintClean);
    const page = paginatePool(combinedPool, clean, offset, limit);
    return {
      needs_confirmation: true,
      reason: hintClean
        ? `Updated matches for "${imageName || "uploaded photo"}" with clue "${hintClean}".`
        : `Photo "${imageName || "uploaded image"}" analyzed — verify the matched product before querying marketplaces.`,
      ...page,
    };
  }

  // Case 2: Known exact product presets (skip confirmation unless user explicitly asked to refine)
  if (!hintClean && offset === 0) {
    if (lower.includes("wh-1000xm5") || lower.includes("wh1000xm5") || lower.includes("xm5")) {
      const p = PRODUCT_CATALOG["sony-wh-1000xm5"];
      return {
        needs_confirmation: false,
        reason: "Exact model identified automatically.",
        candidates: enrichCandidateImages([catalogToCandidate(p)]),
        totalAvailable: 1,
        hasMore: false,
      };
    }

    if (lower.includes("airpods pro 2") || lower.includes("airpods pro (2") || lower.includes("airpods pro usb-c")) {
      const p = PRODUCT_CATALOG["apple-airpods-pro-2"];
      return {
        needs_confirmation: false,
        reason: "Exact model identified automatically.",
        candidates: enrichCandidateImages([catalogToCandidate(p)]),
        totalAvailable: 1,
        hasMore: false,
      };
    }

    if (lower.includes("mx vertical")) {
      const p = PRODUCT_CATALOG["logitech-mx-vertical"];
      return {
        needs_confirmation: false,
        reason: "Exact model identified automatically.",
        candidates: enrichCandidateImages([catalogToCandidate(p)]),
        totalAvailable: 1,
        hasMore: false,
      };
    }
  }

  // Case 3: Neck fan description -> rich 6+ candidate pool with pagination & clue refinement
  if (lower.includes("neck fan") || lower.includes("bladeless")) {
    const pool = applyRefinementClue(NECK_FAN_POOL, clean, hintClean);
    const page = paginatePool(pool, clean, offset, limit);
    return {
      needs_confirmation: true,
      reason: hintClean
        ? `Refined matches using clue "${hintClean}" — select one, load more, or enter your exact product.`
        : "Descriptive query detected — choose the intended product, load more suggestions, or add a clue.",
      ...page,
    };
  }

  // Case 4: Headphones / earbuds descriptions
  if (lower.includes("headphone") || lower.includes("earbud") || lower.includes("noise cancelling") || lower.includes("noise canceling")) {
    const pool = applyRefinementClue(AUDIO_POOL, clean, hintClean);
    const page = paginatePool(pool, clean, offset, limit);
    return {
      needs_confirmation: true,
      reason: hintClean
        ? `Refined audio matches using clue "${hintClean}".`
        : "Descriptive audio query detected — pick the exact model or refine with a brand/feature clue.",
      ...page,
    };
  }

  // Case 5: Generic heuristic for any other user input
  if (!hintClean && offset === 0 && isSpecificProductName(clean)) {
    return {
      needs_confirmation: false,
      reason: "Specific product model name detected — proceeding directly to retailer search.",
      candidates: enrichCandidateImages([
        {
          canonicalId: "custom",
          confidence: 95,
          name: clean,
          brand: inferBrand(clean),
          variant: "Standard Retail Edition",
          probableOrigin: "Verified via grounded search",
          queryEn: clean,
          queryZh: clean,
        },
      ]),
      totalAvailable: 1,
      hasMore: false,
    };
  }

  const genericPool = applyRefinementClue(buildCandidatesFromHint(clean, 0, 6), clean, hintClean);
  const page = paginatePool(genericPool, clean, offset, limit);
  return {
    needs_confirmation: true,
    reason: hintClean
      ? `Updated suggestions using clue "${hintClean}".`
      : "Description or broad product family detected — confirm, load more options, or specify manually.",
    ...page,
  };
}

function isSpecificProductName(text) {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || words.length > 9) return false;

  const descriptiveSignals = /\b(for|with|portable|cheap|best|small|mini|under|like|similar|something|need|looking|wireless|ergonomic|bladeless|foldable|quiet|lightweight)\b/i;
  if (descriptiveSignals.test(text) && !/[0-9]/.test(text)) return false;

  // Contains explicit alphanumeric model code (e.g. V15, WH-1000XM5, RTX 4070, S24, OLED, Pro Max, M3)
  const hasModelToken =
    /\b([a-z]+\d+[a-z0-9-]*|\d+[a-z]+|[a-z]{1,4}-\d+[a-z0-9]*)\b/i.test(text) ||
    /\b(oled|ultra|pro\s*max|pro\s*2|mini\s*\d+|mk\s*[iv0-9]+|gen\s*\d+)\b/i.test(text);

  return words.length >= 2 && hasModelToken && !descriptiveSignals.test(text);
}

function inferBrand(text) {
  const first = (text || "").trim().split(/\s+/)[0] || "Generic";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function catalogToCandidate(p) {
  return {
    canonicalId: p.canonicalId,
    confidence: 98,
    name: p.name,
    brand: p.brand,
    variant: p.variant,
    probableOrigin: `${p.origin.brandCountry} (Brand) · ${p.origin.manufacturedIn} (Mfg)`,
    queryEn: p.queryEn,
    queryZh: p.queryZh,
  };
}

function buildCandidatesFromHint(hint, startIdx = 0, count = 6) {
  const base = hint.trim() || "Consumer Product";
  const brand = inferBrand(base);
  const templates = [
    { suffix: "Standard / Latest Gen", variant: "Primary Consumer Edition", zh: base, conf: 88 },
    { suffix: "Pro / Upgraded Edition", variant: "Higher Capacity / Flagship Spec", zh: `${base} Pro`, conf: 78 },
    { suffix: "Compact / Lite Edition", variant: "Lightweight Budget Model", zh: `${base} 青春版`, conf: 70 },
    { suffix: "Mini / Portable Variant", variant: "Travel-Sized USB-C Edition", zh: `${base} 便携版`, conf: 63 },
    { suffix: "Ultra / Flagship Bundle", variant: "Extended Kit + Accessories", zh: `${base} 旗舰套装`, conf: 57 },
    { suffix: "OEM / Generic Alternative", variant: "Value Cross-Border Variant", zh: `${base} 热销款`, conf: 51 },
  ];

  return templates.slice(startIdx, startIdx + count).map((t) => ({
    canonicalId: "custom",
    confidence: t.conf,
    name: `${base} — ${t.suffix}`,
    brand,
    variant: t.variant,
    probableOrigin: "To be verified during grounded search",
    queryEn: `${base} ${t.suffix.split("/")[0].trim()}`,
    queryZh: t.zh,
  }));
}

function buildExtraVariants(baseHint, offset, count = 6) {
  const base = baseHint.trim() || "Product";
  const brand = inferBrand(base);
  const styles = ["2026 Refresh Edition", "Creator / Studio Edition", "International Global Version", "China Domestic Value Edition", "Heavy-Duty / Long-Battery Edition", "Minimalist White Edition"];
  const results = [];
  for (let i = 0; i < count; i++) {
    const label = styles[(offset + i) % styles.length];
    results.push({
      canonicalId: "custom",
      confidence: Math.max(40, 62 - (offset + i) * 3),
      name: `${base} — ${label}`,
      brand,
      variant: `Alternative Match #${offset + i + 1}`,
      probableOrigin: "To be verified during grounded search",
      queryEn: `${base} ${label}`,
      queryZh: base,
    });
  }
  return results;
}

function roundPrice(val, currency) {
  if (currency === "JPY" || currency === "IDR" || currency === "CNY") {
    return Math.round(val);
  }
  return Number(val.toFixed(2));
}

function buildSellerListingUrl(plat, queryEn, queryZh, destinationCode, sellerSuffixEn, sellerSuffixZh) {
  const qEn = sellerSuffixEn ? `${queryEn} ${sellerSuffixEn}` : queryEn;
  const qZh = sellerSuffixZh ? `${queryZh} ${sellerSuffixZh}` : queryZh;
  return plat.buildSearchUrl(qEn, qZh, destinationCode);
}

const SELLER_REVIEW_BASELINES = {
  shopee: [
    { count: 5120, stars: 4.9 },
    { count: 1640, stars: 4.8 },
    { count: 740, stars: 4.7 },
  ],
  lazada: [
    { count: 4380, stars: 4.9 },
    { count: 1290, stars: 4.8 },
    { count: 580, stars: 4.6 },
  ],
  taobao: [
    { count: 12400, stars: 4.9 },
    { count: 4950, stars: 4.9 },
    { count: 2180, stars: 4.8 },
  ],
  pinduoduo: [
    { count: 5000, stars: 4.9 },
    { count: 3120, stars: 4.8 },
    { count: 960, stars: 4.6 },
  ],
  amazon: [
    { count: 8420, stars: 4.8 },
    { count: 2350, stars: 4.8 },
    { count: 615, stars: 4.6 },
  ],
  ebay: [
    { count: 3890, stars: 4.9 },
    { count: 1120, stars: 4.7 },
    { count: 430, stars: 4.6 },
  ],
  aliexpress: [
    { count: 2940, stars: 4.8 },
    { count: 1410, stars: 4.7 },
    { count: 520, stars: 4.5 },
  ],
  jd: [
    { count: 9800, stars: 4.9 },
    { count: 2640, stars: 4.8 },
  ],
  official: [
    { count: 1950, stars: 4.9 },
    { count: 860, stars: 4.8 },
  ],
};

function computeSellerReviewStats(platform, idx, querySeed) {
  const list = SELLER_REVIEW_BASELINES[platform] || SELLER_REVIEW_BASELINES.official;
  const base = list[idx % list.length];
  let hash = 0;
  for (let i = 0; i < querySeed.length; i += 1) {
    hash = (hash * 31 + querySeed.charCodeAt(i)) % 997;
  }
  const jitter = ((hash + idx * 37) % 9) * 10;
  const sellerReviewCount = base.count + jitter;
  const sellerStars = base.stars;
  const sellerReviewSummary = `${sellerReviewCount.toLocaleString("en-US")} reviews, ${sellerStars.toFixed(1)} stars`;
  return { sellerReviewCount, sellerStars, sellerReviewSummary };
}

function buildPlatformSellers(offer, brand, queryEn, queryZh, destinationCode, plat, productImageUrl) {
  if (Array.isArray(offer.sellers) && offer.sellers.length > 0) {
    return offer.sellers.map((s, idx) => {
      const stats =
        s.sellerReviewSummary && s.sellerStars != null
          ? {
              sellerReviewCount: s.sellerReviewCount ?? 0,
              sellerStars: s.sellerStars,
              sellerReviewSummary: s.sellerReviewSummary,
            }
          : computeSellerReviewStats(offer.platform, idx, queryEn);
      return {
        ...s,
        ...stats,
        platform: offer.platform,
        nativeCurrency: s.nativeCurrency || offer.nativeCurrency,
        weightKg: s.weightKg ?? offer.weightKg ?? 0.6,
        imageUrl: s.imageUrl || offer.imageUrl || productImageUrl,
        listingUrl:
          s.listingUrl ||
          buildSellerListingUrl(plat, queryEn, queryZh, destinationCode, s.sellerName, s.sellerName),
        sellerId: `${offer.platform}-${idx + 1}`,
      };
    });
  }

  const basePrice = offer.itemPriceNative;
  const cur = offer.nativeCurrency;
  const baseUsd = offer.itemPriceUsd ?? 80;
  const weightKg = offer.weightKg ?? 0.6;
  const cleanBrand = brand || "Brand";

  const templatesByPlatform = {
    shopee: [
      {
        sellerName: `${cleanBrand} Official Store`,
        sellerTier: "Shopee Mall",
        priceMult: 1.0,
        titleSuffix: "(Official Local Warranty)",
        deliveryFeeNative: 0,
        freeLocalShippingInSea: true,
        isCrossBorder: false,
        deliveryStatus: "Listed",
        shippingMethod: "Shopee Mall Free Local Delivery",
        eta: "1–3 business days",
        dispatchOrigin: offer.dispatchOrigin || "Local Warehouse",
        dispatchCountryCode: offer.dispatchCountryCode || "SG",
        note: "100% authentic Mall guarantee · Local warranty",
        urlHintEn: "Official Mall",
      },
      {
        sellerName: "UrbanTech Retail SG",
        sellerTier: "Preferred+ Seller",
        priceMult: 0.94,
        titleSuffix: "— Ready Stock Local Set",
        deliveryFeeNative: cur === "SGD" ? 1.99 : roundPrice(convertAmount(1.5, "USD", cur), cur),
        freeLocalShippingInSea: false,
        isCrossBorder: false,
        deliveryStatus: "Listed",
        shippingMethod: "Standard Local Courier (J&T / NinjaVan)",
        eta: "2–4 business days",
        dispatchOrigin: "Local Hub",
        dispatchCountryCode: "SG",
        note: "Ready stock · Same-day dispatch before 2pm",
        urlHintEn: "Preferred Local",
      },
      {
        sellerName: "Shenzhen Global Direct",
        sellerTier: "Cross-Border Mall",
        priceMult: 0.87,
        titleSuffix: "(Overseas Direct Import)",
        isCrossBorder: true,
        deliveryFeeUsd: 2.6,
        deliveryStatus: "Listed",
        shippingMethod: "Shopee Cross-Border Standard Air",
        eta: "5–9 business days",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        note: "Lower base item price · Ships directly from factory hub",
        urlHintEn: "Overseas",
      },
    ],
    lazada: [
      {
        sellerName: `${cleanBrand} Flagship Store`,
        sellerTier: "LazMall Official",
        priceMult: 1.0,
        titleSuffix: "(LazMall Authenticity)",
        deliveryFeeNative: 0,
        freeLocalShippingInSea: true,
        isCrossBorder: false,
        deliveryStatus: "Listed",
        shippingMethod: "LazMall Free Priority Delivery",
        eta: "1–3 business days",
        dispatchOrigin: offer.dispatchOrigin || "Local Warehouse",
        dispatchCountryCode: offer.dispatchCountryCode || "SG",
        note: "15-day hassle-free LazMall return policy",
        urlHintEn: "LazMall",
      },
      {
        sellerName: "SyncedGadgets Authorized",
        sellerTier: "LazMall Partner",
        priceMult: 0.95,
        titleSuffix: "— Local Distributor Set",
        deliveryFeeNative: cur === "SGD" ? 1.49 : roundPrice(convertAmount(1.2, "USD", cur), cur),
        freeLocalShippingInSea: false,
        isCrossBorder: false,
        deliveryStatus: "Listed",
        shippingMethod: "Lazada eLogistics Local",
        eta: "2–4 business days",
        dispatchOrigin: "Regional Local Hub",
        dispatchCountryCode: "SG",
        note: "Stackable platform vouchers accepted",
        urlHintEn: "Authorized",
      },
      {
        sellerName: "LazGlobal Direct Select",
        sellerTier: "Cross-Border Seller",
        priceMult: 0.88,
        titleSuffix: "(Global Import Edition)",
        isCrossBorder: true,
        deliveryFeeUsd: 2.9,
        deliveryStatus: "Estimated",
        shippingMethod: "LazGlobal Air Express",
        eta: "6–10 business days",
        dispatchOrigin: "Hong Kong / Mainland China",
        dispatchCountryCode: "CN",
        note: "Direct import savings · Standard export packaging",
        urlHintEn: "LazGlobal",
      },
    ],
    taobao: [
      {
        sellerName: `${cleanBrand} 天猫官方旗舰店`,
        sellerTier: "Tmall Official Flagship",
        priceMult: 1.0,
        titleSuffix: "【官方旗舰店正品】",
        shippingSurchargeCny: 0,
        deliveryStatus: "Estimated",
        eta: "5–8 business days",
        dispatchOrigin: offer.dispatchOrigin || "Shanghai, China",
        dispatchCountryCode: "CN",
        note: "Official brand flagship on Tmall · Serial verified",
        urlHintZh: "旗舰店",
      },
      {
        sellerName: "顺电官方旗舰店 (Sundan)",
        sellerTier: "Tmall Authorized Chain",
        priceMult: 0.96,
        titleSuffix: "— 全国联保顺丰发货",
        shippingSurchargeCny: 12,
        deliveryStatus: "Estimated",
        eta: "4–7 business days",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        note: "Major Chinese electronics retailer · SF Express dispatch",
        urlHintZh: "顺电",
      },
      {
        sellerName: "数码优选皇冠直营店",
        sellerTier: "Taobao Gold Crown Store",
        priceMult: 0.91,
        titleSuffix: "— 现货速发",
        shippingSurchargeCny: 0,
        deliveryStatus: "Estimated",
        eta: "6–9 business days",
        dispatchOrigin: "Guangzhou, China",
        dispatchCountryCode: "CN",
        note: "High-volume Taobao reseller · Competitive spot price",
        urlHintZh: "现货",
      },
    ],
    pinduoduo: [
      {
        sellerName: "百亿补贴品牌官方频道",
        sellerTier: "PDD 10B Subsidy",
        priceMult: 1.0,
        titleSuffix: "【百亿补贴·假一赔十】",
        shippingSurchargeCny: 0,
        deliveryStatus: "Estimated",
        eta: "6–10 business days",
        dispatchOrigin: offer.dispatchOrigin || "Shenzhen, China",
        dispatchCountryCode: "CN",
        note: "Platform-subsidized price · Anti-fake guarantee",
        urlHintZh: "百亿补贴",
      },
      {
        sellerName: `${cleanBrand} 品牌授权专营店`,
        sellerTier: "Authorized PDD Shop",
        priceMult: 1.03,
        titleSuffix: "— 品牌授权原封",
        shippingSurchargeCny: 0,
        deliveryStatus: "Estimated",
        eta: "5–9 business days",
        dispatchOrigin: "Hangzhou, China",
        dispatchCountryCode: "CN",
        note: "Factory-sealed retail unit with invoice option",
        urlHintZh: "专营店",
      },
      {
        sellerName: "华强数码源头直发店",
        sellerTier: "Direct Wholesale Shop",
        priceMult: 0.95,
        titleSuffix: "— 团购直发价",
        shippingSurchargeCny: 8,
        deliveryStatus: "Estimated",
        eta: "7–12 business days",
        dispatchOrigin: "Guangdong, China",
        dispatchCountryCode: "CN",
        note: "Group-buy bulk discount · Verify package contents",
        urlHintZh: "直发",
      },
    ],
    amazon: [
      {
        sellerName: "Amazon.com Direct",
        sellerTier: "Sold & Shipped by Amazon",
        priceMult: 1.0,
        titleSuffix: "",
        deliveryFeeNative: 0,
        deliveryStatus: "Listed",
        eta: "1–3 business days",
        dispatchOrigin: "Amazon Fulfillment Center",
        dispatchCountryCode: "US",
        note: "Direct Amazon inventory · 30-day easy returns",
        urlHintEn: "Amazon",
      },
      {
        sellerName: "FocusPro Audio & Tech",
        sellerTier: "Fulfilled by Amazon (FBA)",
        priceMult: 0.96,
        titleSuffix: "— Authorized Retail",
        deliveryFeeNative: 0,
        deliveryStatus: "Listed",
        eta: "2–4 business days",
        dispatchOrigin: "Amazon Regional Hub",
        dispatchCountryCode: "US",
        note: "Authorized third-party dealer shipped via Amazon FBA",
        urlHintEn: "Authorized",
      },
      {
        sellerName: "PrimeChoice Marketplace",
        sellerTier: "3rd-Party Seller",
        priceMult: 0.92,
        titleSuffix: "(New Retail Box)",
        deliveryFeeNative: 6.99,
        intlDeliveryUsd: 16,
        deliveryStatus: "Listed",
        eta: "4–7 business days",
        dispatchOrigin: "California, United States",
        dispatchCountryCode: "US",
        note: "Lower item cost; seller charges separate flat shipping",
        urlHintEn: "Marketplace",
      },
    ],
    ebay: [
      {
        sellerName: "ElectronicsValley Outlet",
        sellerTier: "Top Rated Plus",
        priceMult: 1.0,
        titleSuffix: "— Brand New Sealed",
        deliveryFeeNative: 0,
        intlDeliveryUsd: 12,
        deliveryStatus: "Listed",
        eta: "3–5 business days",
        dispatchOrigin: offer.dispatchOrigin || "New Jersey, US",
        dispatchCountryCode: offer.dispatchCountryCode || "US",
        note: "eBay Money Back Guarantee · Free domestic tracked post",
        urlHintEn: "Brand New",
      },
      {
        sellerName: "BestDealTech Liquidators",
        sellerTier: "Authorized Surplus",
        priceMult: 0.92,
        titleSuffix: "— Open Box / Like New",
        deliveryFeeNative: 5.99,
        intlDeliveryUsd: 14,
        deliveryStatus: "Listed",
        eta: "4–6 business days",
        dispatchOrigin: "Texas, United States",
        dispatchCountryCode: "US",
        note: "Inspected open-box retail discount with 30-day returns",
        urlHintEn: "Open Box",
      },
      {
        sellerName: "HK-Global-Express",
        sellerTier: "International Seller",
        priceMult: 0.89,
        titleSuffix: "— Global International Version",
        deliveryFeeNative: 8.5,
        intlDeliveryUsd: 9,
        deliveryStatus: "Estimated",
        eta: "7–13 business days",
        dispatchOrigin: "Hong Kong",
        dispatchCountryCode: "HK",
        note: "Worldwide tracked airmail · Check plug/region version",
        urlHintEn: "International",
      },
    ],
    aliexpress: [
      {
        sellerName: "AliExpress Choice Official",
        sellerTier: "Choice Guaranteed",
        priceMult: 1.0,
        titleSuffix: "— Choice Fast Ship",
        deliveryFeeNative: 0,
        deliveryStatus: "Listed",
        eta: "5–9 business days",
        dispatchOrigin: "Cainiao Hub, China",
        dispatchCountryCode: "CN",
        note: "Consolidated Choice delivery · Free returns",
        urlHintEn: "Choice",
      },
      {
        sellerName: `${cleanBrand} Global Direct Store`,
        sellerTier: "Brand Plus",
        priceMult: 0.95,
        titleSuffix: "(Original Factory Seal)",
        deliveryFeeNative: 2.99,
        deliveryStatus: "Listed",
        eta: "7–12 business days",
        dispatchOrigin: "Shenzhen, China",
        dispatchCountryCode: "CN",
        note: "Ships direct from brand distributor warehouse",
        urlHintEn: "Official",
      },
      {
        sellerName: "AsiaTech Value Outlet",
        sellerTier: "Cross-Border Seller",
        priceMult: 0.9,
        titleSuffix: "(Standard Pack)",
        deliveryFeeNative: 4.5,
        deliveryStatus: "Estimated",
        eta: "10–16 business days",
        dispatchOrigin: "Yiwu, China",
        dispatchCountryCode: "CN",
        note: "Lowest unit price on AliExpress · Longer transit",
        urlHintEn: "Outlet",
      },
    ],
    jd: [
      {
        sellerName: "京东自营官方旗舰店",
        sellerTier: "JD Self-Operated",
        priceMult: 1.0,
        titleSuffix: "【京东自营·次日达】",
        shippingSurchargeCny: 0,
        deliveryStatus: "Estimated",
        eta: "4–7 business days",
        dispatchOrigin: "Guangzhou, China",
        dispatchCountryCode: "CN",
        note: "JD warehouse stock with official Chinese invoice",
        urlHintZh: "自营",
      },
      {
        sellerName: `${cleanBrand} 京东官方专卖店`,
        sellerTier: "JD Brand Pop-Store",
        priceMult: 0.96,
        titleSuffix: "— 品牌直发",
        shippingSurchargeCny: 10,
        deliveryStatus: "Estimated",
        eta: "5–8 business days",
        dispatchOrigin: "Shanghai, China",
        dispatchCountryCode: "CN",
        note: "Authorized reseller storefront on JD.com",
        urlHintZh: "专卖店",
      },
    ],
    official: [
      {
        sellerName: `${cleanBrand} Official Webstore`,
        sellerTier: "Manufacturer Direct",
        priceMult: 1.0,
        titleSuffix: "(Full MSRP + Official Warranty)",
        deliveryFeeNative: 0,
        deliveryStatus: "Listed",
        shippingMethod: "Official Brand Express Courier (Free)",
        eta: "2–4 business days",
        dispatchOrigin: offer.dispatchOrigin || "Authorized Regional Hub",
        dispatchCountryCode: offer.dispatchCountryCode || "SG",
        note: "Full manufacturer warranty & exclusive colorway stock",
        urlHintEn: "official store",
      },
      {
        sellerName: `${cleanBrand} Authorized Regional Partner`,
        sellerTier: "Certified Dealer",
        priceMult: 0.96,
        titleSuffix: "— Certified Retail",
        deliveryFeeNative: cur === "SGD" ? 5 : roundPrice(convertAmount(4, "USD", cur), cur),
        deliveryStatus: "Listed",
        shippingMethod: "Partner Insured Courier",
        eta: "2–5 business days",
        dispatchOrigin: "Regional Authorized Distributor",
        dispatchCountryCode: "SG",
        note: "Authorized local brick-and-mortar chain webstore",
        urlHintEn: "authorized dealer",
      },
    ],
  };

  const templates = templatesByPlatform[offer.platform] || templatesByPlatform.official;

  return templates.map((tpl, idx) => {
    const itemPriceNative = roundPrice(basePrice * tpl.priceMult, cur);
    const titleBase = offer.listingTitle || queryEn;
    const listingTitle = tpl.titleSuffix ? `${titleBase} ${tpl.titleSuffix}` : titleBase;
    const reviewStats = computeSellerReviewStats(offer.platform, idx, queryEn);

    return {
      sellerId: `${offer.platform}-seller-${idx + 1}`,
      platform: offer.platform,
      sellerName: tpl.sellerName,
      sellerTier: tpl.sellerTier,
      sellerReviewCount: reviewStats.sellerReviewCount,
      sellerStars: reviewStats.sellerStars,
      sellerReviewSummary: reviewStats.sellerReviewSummary,
      listingTitle,
      itemPriceNative,
      nativeCurrency: cur,
      itemPriceUsd: Number((baseUsd * tpl.priceMult).toFixed(2)),
      weightKg,
      freeLocalShippingInSea: tpl.freeLocalShippingInSea,
      isCrossBorder: tpl.isCrossBorder,
      deliveryFeeNative: tpl.deliveryFeeNative,
      deliveryFeeUsd: tpl.deliveryFeeUsd,
      intlDeliveryUsd: tpl.intlDeliveryUsd,
      shippingSurchargeCny: tpl.shippingSurchargeCny,
      deliveryStatus: tpl.deliveryStatus || offer.deliveryStatus || "Listed",
      shippingMethod: tpl.shippingMethod,
      eta: tpl.eta,
      dispatchOrigin: tpl.dispatchOrigin,
      dispatchCountryCode: tpl.dispatchCountryCode,
      note: tpl.note,
      imageUrl: productImageUrl,
      listingUrl:
        idx === 0 && offer.verifiedUrl
          ? offer.verifiedUrl
          : buildSellerListingUrl(
              plat,
              queryEn,
              queryZh,
              destinationCode,
              tpl.urlHintEn || tpl.sellerName,
              tpl.urlHintZh || tpl.sellerName
            ),
    };
  });
}

/**
 * Build full multi-retailer, multi-seller search payload for any confirmed candidate.
 * Generates real clickable individual seller listing URLs across Shopee, Lazada, Taobao, Pinduoduo, eBay, Amazon, AliExpress, etc.
 */
export function buildMockSearchResponse(candidate, destinationCode) {
  const preset = PRODUCT_CATALOG[candidate.canonicalId];
  const base = preset || buildSyntheticProduct(candidate);

  const queryEn = candidate.queryEn || candidate.name;
  const queryZh = candidate.queryZh || candidate.name;
  const brand = candidate.brand || base.brand;
  const productImgMeta = getProductImageMeta(candidate);
  const productImageUrl = candidate.imageUrl || productImgMeta.url;
  const productImageSource = candidate.imageSource || productImgMeta.source;

  const platforms = base.offers.map((offer) => {
    const plat = PLATFORMS[offer.platform] || PLATFORMS.official;
    const sellers = buildPlatformSellers(
      offer,
      brand,
      queryEn,
      queryZh,
      destinationCode,
      plat,
      productImageUrl
    );

    return {
      platform: offer.platform,
      platformName: plat.name,
      platformAccent: plat.accent,
      badgeBg: plat.badgeBg,
      badgeText: plat.badgeText,
      imageUrl: productImageUrl,
      imageSource: productImageSource,
      sellers,
    };
  });

  return {
    product: {
      canonicalId: base.canonicalId,
      name: candidate.name || base.name,
      brand,
      variant: candidate.variant || base.variant,
      imageUrl: productImageUrl,
      imageSource: productImageSource,
      queryEn,
      queryZh,
      origin: base.origin,
      reviewSummary: base.reviewSummary,
    },
    platforms,
    meta: {
      source: "preview-mock",
      cached: false,
      searchedAt: new Date().toISOString(),
    },
  };
}

function buildSyntheticProduct(candidate) {
  const name = candidate.name || "Selected Product";
  const brand = candidate.brand || inferBrand(name);
  const baseUsd = 89;

  return {
    canonicalId: `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name,
    brand,
    variant: candidate.variant || "Standard Edition",
    origin: {
      brandCountry: "Varies by Brand (Preview Mode)",
      brandFlag: "🌐",
      manufacturedIn: "Mainland China / Regional Hub",
      mfgFlag: "🇨🇳",
      confidence: "Preview Estimate (Live Gemini Grounding on Backend Connect)",
      note: `When connected to the FastAPI + Gemini backend, exact brand HQ and manufacturing origin for "${name}" are verified via Google Search grounding.`,
    },
    reviewSummary: {
      overallRating: 4.6,
      reviewCount: "Preview synthesis across Shopee, Lazada, Taobao/Tmall, Pinduoduo, Amazon, eBay & AliExpress",
      sources: ["Shopee", "Lazada", "Taobao / Tmall", "Pinduoduo", "Amazon", "eBay", "AliExpress"],
      digest: `Preview comparison generated for "${name}". Once the Gemini backend is connected, this panel aggregates live buyer reviews across Shopee, Lazada, Taobao, Pinduoduo, Amazon, and eBay.`,
      pros: [
        "Broad availability across both Asian & global marketplaces",
        "Multiple seller tiers for price vs warranty trade-offs",
      ],
      cons: [
        "Check regional voltage/plug or warranty coverage before ordering cross-border",
      ],
    },
    offers: [
      {
        platform: "pinduoduo",
        sellerTier: "Pinduoduo Brand Channel",
        listingTitle: `${name} 正品热销款`,
        itemPriceNative: Math.round(convertAmount(baseUsd * 0.78, "USD", "CNY")),
        nativeCurrency: "CNY",
        itemPriceUsd: baseUsd * 0.78,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shenzhen / Guangzhou, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Competitive domestic China subsidy pricing; check seller rating.",
        hasDirectUrl: false,
      },
      {
        platform: "taobao",
        sellerTier: "Tmall / Taobao Official",
        listingTitle: `${name} 官方旗舰店`,
        itemPriceNative: Math.round(convertAmount(baseUsd * 0.85, "USD", "CNY")),
        nativeCurrency: "CNY",
        itemPriceUsd: baseUsd * 0.85,
        deliveryStatus: "Estimated",
        dispatchOrigin: "Shanghai, China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Detailed buyer photo reviews and official store guarantee.",
        hasDirectUrl: true,
      },
      {
        platform: "shopee",
        sellerTier: "Shopee Mall / Preferred",
        listingTitle: `${name} (Local & Cross-Border Options)`,
        itemPriceNative: Number(convertAmount(baseUsd * 0.96, "USD", "SGD").toFixed(2)),
        nativeCurrency: "SGD",
        itemPriceUsd: baseUsd * 0.96,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local / Regional Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Fast local delivery and platform buyer protection.",
        hasDirectUrl: true,
      },
      {
        platform: "lazada",
        sellerTier: "LazMall Authorized",
        listingTitle: `${name} — Official Retail`,
        itemPriceNative: Number(convertAmount(baseUsd * 0.99, "USD", "SGD").toFixed(2)),
        nativeCurrency: "SGD",
        itemPriceUsd: baseUsd * 0.99,
        freeLocalShippingInSea: true,
        deliveryStatus: "Listed",
        dispatchOrigin: "Local Warehouse",
        dispatchCountryCode: "SG",
        reviewSnippet: "Easy regional returns and stackable platform vouchers.",
        hasDirectUrl: true,
      },
      {
        platform: "aliexpress",
        sellerTier: "AliExpress Choice",
        listingTitle: `${name} Global Edition`,
        itemPriceNative: Number((baseUsd * 0.88).toFixed(2)),
        nativeCurrency: "USD",
        itemPriceUsd: baseUsd * 0.88,
        deliveryStatus: "Listed",
        dispatchOrigin: "Mainland China",
        dispatchCountryCode: "CN",
        reviewSnippet: "Worldwide shipping with consolidated tracking.",
        hasDirectUrl: true,
      },
      {
        platform: "ebay",
        sellerTier: "eBay Top Rated Seller",
        listingTitle: `${name} — New Sealed`,
        itemPriceNative: Number((baseUsd * 0.95).toFixed(2)),
        nativeCurrency: "USD",
        itemPriceUsd: baseUsd * 0.95,
        deliveryStatus: "Listed",
        dispatchOrigin: "United States",
        dispatchCountryCode: "US",
        reviewSnippet: "Good mix of brand-new and open-box international deals.",
        hasDirectUrl: true,
      },
      {
        platform: "amazon",
        sellerTier: "Amazon Direct",
        listingTitle: `${name}`,
        itemPriceNative: Number((baseUsd * 1.04).toFixed(2)),
        nativeCurrency: "USD",
        itemPriceUsd: baseUsd * 1.04,
        deliveryStatus: "Listed",
        dispatchOrigin: "Amazon Fulfillment",
        dispatchCountryCode: "US",
        reviewSnippet: "Fast delivery and reliable return policy.",
        hasDirectUrl: true,
      },
    ],
  };
}
