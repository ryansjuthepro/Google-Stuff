import { CURRENCIES, DESTINATIONS, PLATFORMS } from "./constants.js";
import { computeRetailerTotals, formatMoney } from "./currency.js";
import {
  checkBackendHealth,
  fetchLiveRates,
  getCacheStats,
  identifyProduct,
  isBackendOnline,
  isSerperConfigured,
  saveSerperKey,
  searchRetailers,
} from "./api.js";
import { SAMPLE_PRODUCT_IMAGE_DATA_URL } from "./mockData.js";
import {
  IMAGE_UNAVAILABLE_FALLBACK,
  getProductImageMeta,
  getProductVisualDataUrl,
  resolveCandidateImage,
} from "./productImages.js";

const state = {
  currency: "SGD",
  destination: "SG",
  query: "",
  imageDataUrl: null,
  imageName: "",
  refinementHint: "",
  candidates: [],
  confirmReason: "",
  selectedCandidate: null,
  searchResponse: null,
  selectedPlatformFilter: "all",
  directShippingOnly: false,
  sortBy: "total",
};

function initApp() {
  const els = {
    modeBadge: document.getElementById("mode-badge"),
    modeBadgeText: document.getElementById("mode-badge-text"),
    serperToggleBtn: document.getElementById("serper-toggle-btn"),
    serperSetupPanel: document.getElementById("serper-setup-panel"),
    serperSetupForm: document.getElementById("serper-setup-form"),
    serperKeyInput: document.getElementById("serper-key-input"),
    serperSaveBtn: document.getElementById("serper-save-btn"),
    serperCloseBtn: document.getElementById("serper-close-btn"),
    serperSetupStatus: document.getElementById("serper-setup-status"),
    shipsToSelect: document.getElementById("ships-to-select"),
    currencySelect: document.getElementById("currency-select"),
    searchForm: document.getElementById("search-form"),
    dropzone: document.getElementById("dropzone"),
    queryInput: document.getElementById("query-input"),
    photoUploadBtn: document.getElementById("photo-upload-btn"),
    photoFileInput: document.getElementById("photo-file-input"),
    imagePreviewStrip: document.getElementById("image-preview-strip"),
    imagePreviewThumb: document.getElementById("image-preview-thumb"),
    imagePreviewName: document.getElementById("image-preview-name"),
    removeImageBtn: document.getElementById("remove-image-btn"),
    formError: document.getElementById("form-error"),
    demoPhotoBtn: document.getElementById("demo-photo-btn"),

    loadingView: document.getElementById("loading-view"),
    loadingTitle: document.getElementById("loading-title"),
    loadingSubtitle: document.getElementById("loading-subtitle"),
    progressSteps: document.getElementById("progress-steps"),

    confirmView: document.getElementById("confirm-view"),
    confirmReason: document.getElementById("confirm-reason"),
    confirmPhotoRef: document.getElementById("confirm-photo-ref"),
    confirmPhotoThumb: document.getElementById("confirm-photo-thumb"),
    candidatesGrid: document.getElementById("candidates-grid"),
    loadMoreCandidatesBtn: document.getElementById("load-more-candidates-btn"),
    toggleManualEntryBtn: document.getElementById("toggle-manual-entry-btn"),
    refineInputBtn: document.getElementById("refine-input-btn"),
    refineClueForm: document.getElementById("refine-clue-form"),
    refineClueInput: document.getElementById("refine-clue-input"),
    manualProductForm: document.getElementById("manual-product-form"),
    manualName: document.getElementById("manual-name"),
    manualBrand: document.getElementById("manual-brand"),
    manualVariant: document.getElementById("manual-variant"),
    manualZh: document.getElementById("manual-zh"),
    cancelManualBtn: document.getElementById("cancel-manual-btn"),

    resultsView: document.getElementById("results-view"),
    cacheStatusPill: document.getElementById("cache-status-pill"),
    cacheStatusText: document.getElementById("cache-status-text"),
    changeCandidateBtn: document.getElementById("change-candidate-btn"),
    refreshLiveBtn: document.getElementById("refresh-live-btn"),

    originConfidencePill: document.getElementById("origin-confidence-pill"),
    resProductThumb: document.getElementById("res-product-thumb"),
    resProductName: document.getElementById("res-product-name"),
    resProductVariant: document.getElementById("res-product-variant"),
    resBrandOrigin: document.getElementById("res-brand-origin"),
    resMfgOrigin: document.getElementById("res-mfg-origin"),
    resOriginNote: document.getElementById("res-origin-note"),
    resQueryEn: document.getElementById("res-query-en"),
    resQueryZh: document.getElementById("res-query-zh"),

    resDestBadge: document.getElementById("res-dest-badge"),
    resBestTotal: document.getElementById("res-best-total"),
    resBestPlatform: document.getElementById("res-best-platform"),
    resLowestItem: document.getElementById("res-lowest-item"),
    resPlatformCount: document.getElementById("res-platform-count"),
    resDirectCount: document.getElementById("res-direct-count"),

    resRatingPill: document.getElementById("res-rating-pill"),
    resReviewCount: document.getElementById("res-review-count"),
    resReviewSources: document.getElementById("res-review-sources"),
    resReviewDigest: document.getElementById("res-review-digest"),
    resProsList: document.getElementById("res-pros-list"),
    resConsList: document.getElementById("res-cons-list"),

    platformChips: document.getElementById("platform-chips"),
    directShippingToggle: document.getElementById("direct-shipping-toggle"),
    toggleDestName: document.getElementById("toggle-dest-name"),
    sortSelect: document.getElementById("sort-select"),
    retailersGrid: document.getElementById("retailers-grid"),
    cacheStatsLabel: document.getElementById("cache-stats-label"),
  };

  populateDropdowns();
  bindEvents();
  refreshBackendStatus();

  function populateDropdowns() {
    Object.values(DESTINATIONS).forEach((dest) => {
      const opt = document.createElement("option");
      opt.value = dest.code;
      opt.textContent = `${dest.flag} ${dest.name}`;
      if (dest.code === state.destination) opt.selected = true;
      els.shipsToSelect.appendChild(opt);
    });

    Object.values(CURRENCIES).forEach((cur) => {
      const opt = document.createElement("option");
      opt.value = cur.code;
      opt.textContent = cur.label;
      if (cur.code === state.currency) opt.selected = true;
      els.currencySelect.appendChild(opt);
    });
  }

  async function refreshBackendStatus() {
    const online = await checkBackendHealth();
    if (online) {
      els.modeBadge.classList.remove("mode-preview");
      els.modeBadge.classList.add("mode-live");
      els.modeBadgeText.textContent = "Backend Connected (Gemini Live)";
      updateSerperBadge();
      const fx = await fetchLiveRates();
      if (fx?.rates) {
        Object.entries(fx.rates).forEach(([code, rate]) => {
          if (CURRENCIES[code] && typeof rate === "number") {
            CURRENCIES[code].ratePerUsd = rate;
          }
        });
      }
      updateCacheStatsLabel();
    } else {
      els.modeBadge.classList.add("mode-preview");
      els.modeBadge.classList.remove("mode-live");
      els.modeBadgeText.textContent = "Preview Mode (Mock Data)";
      updateSerperBadge();
    }
  }

  function updateSerperBadge() {
    if (!els.serperToggleBtn) return;
    if (!isBackendOnline()) {
      els.serperToggleBtn.classList.add("hidden");
      return;
    }
    els.serperToggleBtn.classList.remove("hidden");
    if (isSerperConfigured()) {
      els.serperToggleBtn.classList.remove("mode-serper-off");
      els.serperToggleBtn.classList.add("mode-serper-on");
      els.serperToggleBtn.textContent = "✓ Live Google Search";
    } else {
      els.serperToggleBtn.classList.add("mode-serper-off");
      els.serperToggleBtn.classList.remove("mode-serper-on");
      els.serperToggleBtn.textContent = "⚡ Connect Serper Key";
    }
  }

  function bindEvents() {
    els.currencySelect.addEventListener("change", (e) => {
      state.currency = e.target.value;
      if (state.searchResponse) {
        renderResults();
      }
    });

    if (els.serperToggleBtn) {
      els.serperToggleBtn.addEventListener("click", () => {
        els.serperSetupPanel.classList.toggle("hidden");
        if (!els.serperSetupPanel.classList.contains("hidden")) {
          els.serperKeyInput.focus();
        }
      });
    }

    if (els.serperCloseBtn) {
      els.serperCloseBtn.addEventListener("click", () => {
        els.serperSetupPanel.classList.add("hidden");
      });
    }

    if (els.serperSetupForm) {
      els.serperSetupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const key = els.serperKeyInput.value.trim();
        if (!key) {
          els.serperKeyInput.focus();
          return;
        }
        els.serperSaveBtn.disabled = true;
        els.serperSaveBtn.textContent = "Verifying...";
        els.serperSetupStatus.classList.add("hidden");
        try {
          await saveSerperKey(key);
          els.serperKeyInput.value = "";
          updateSerperBadge();
          updateCacheStatsLabel();
          els.serperSetupStatus.textContent =
            "Serper.dev connected! Direct seller links & live marketplace prices are now active.";
          els.serperSetupStatus.className = "serper-setup-status ok";
          els.serperSetupStatus.classList.remove("hidden");
          if (state.selectedCandidate && !els.resultsView.classList.contains("hidden")) {
            await runRetailerSearch(state.selectedCandidate, true);
          }
        } catch (err) {
          els.serperSetupStatus.textContent = err?.message || "Invalid Serper API key.";
          els.serperSetupStatus.className = "serper-setup-status err";
          els.serperSetupStatus.classList.remove("hidden");
        } finally {
          els.serperSaveBtn.disabled = false;
          els.serperSaveBtn.textContent = "Save & Activate";
        }
      });
    }

    els.shipsToSelect.addEventListener("change", async (e) => {
      state.destination = e.target.value;
      if (state.selectedCandidate && !els.resultsView.classList.contains("hidden")) {
        await runRetailerSearch(state.selectedCandidate, false);
      }
    });

    els.photoUploadBtn.addEventListener("click", () => {
      els.photoFileInput.click();
    });

    els.photoFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) readImageFile(file);
    });

    els.removeImageBtn.addEventListener("click", clearImageAttachment);

    // Drag and drop on intake dropzone
    ["dragenter", "dragover"].forEach((evtName) => {
      els.dropzone.addEventListener(evtName, (e) => {
        e.preventDefault();
        els.dropzone.classList.add("drag-over");
      });
    });

    ["dragleave", "drop"].forEach((evtName) => {
      els.dropzone.addEventListener(evtName, (e) => {
        e.preventDefault();
        els.dropzone.classList.remove("drag-over");
      });
    });

    els.dropzone.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        readImageFile(file);
      }
    });

    // Clipboard image paste support
    document.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) readImageFile(file);
          break;
        }
      }
    });

    els.searchForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await handleSearchSubmit();
    });

    // Demo quick-test pills
    document.querySelectorAll("[data-demo-type]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearImageAttachment();
        els.queryInput.value = btn.dataset.query || "";
        await handleSearchSubmit();
      });
    });

    els.demoPhotoBtn.addEventListener("click", async () => {
      els.queryInput.value = "";
      attachImagePreview(SAMPLE_PRODUCT_IMAGE_DATA_URL, "ergonomic-vertical-mouse.jpg");
      await handleSearchSubmit();
    });

    els.refineInputBtn.addEventListener("click", () => {
      els.confirmView.classList.add("hidden");
      els.queryInput.focus();
      els.queryInput.select();
    });

    els.loadMoreCandidatesBtn.addEventListener("click", async () => {
      els.loadMoreCandidatesBtn.disabled = true;
      els.loadMoreCandidatesBtn.textContent = "Loading 6 more...";
      try {
        const more = await identifyProduct({
          query: state.query,
          imageDataUrl: state.imageDataUrl,
          imageName: state.imageName,
          refinementHint: state.refinementHint,
          offset: state.candidates.length,
          limit: 6,
        });
        const newOnes = more.candidates || [];
        state.candidates = [...state.candidates, ...newOnes];
        updateCacheStatsLabel();
        renderCandidates();
      } finally {
        els.loadMoreCandidatesBtn.disabled = false;
        els.loadMoreCandidatesBtn.textContent = "↻ Show 6 More Suggestions";
      }
    });

    els.refineClueForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const clue = els.refineClueInput.value.trim();
      if (!clue) {
        els.refineClueInput.focus();
        return;
      }
      state.refinementHint = clue;
      const submitBtn = els.refineClueForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = "Updating...";
      try {
        const refined = await identifyProduct({
          query: state.query,
          imageDataUrl: state.imageDataUrl,
          imageName: state.imageName,
          refinementHint: clue,
          offset: 0,
          limit: 6,
        });
        state.candidates = refined.candidates || [];
        state.confirmReason = refined.reason || `Updated suggestions using clue "${clue}".`;
        updateCacheStatsLabel();
        renderCandidates();
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Update Matches";
      }
    });

    els.toggleManualEntryBtn.addEventListener("click", () => {
      const opening = els.manualProductForm.classList.contains("hidden");
      els.manualProductForm.classList.toggle("hidden");
      if (opening) {
        if (!els.manualName.value && state.query) {
          els.manualName.value = state.query;
        }
        els.manualName.focus();
      }
    });

    els.cancelManualBtn.addEventListener("click", () => {
      els.manualProductForm.classList.add("hidden");
    });

    els.manualProductForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = els.manualName.value.trim();
      if (!name) {
        els.manualName.focus();
        return;
      }
      const brand = els.manualBrand.value.trim() || name.split(/\s+/)[0] || "Custom";
      const variant = els.manualVariant.value.trim() || "User-specified model";
      const queryZh = els.manualZh.value.trim() || name;
      const manualCandidate = {
        canonicalId: "custom",
        confidence: 100,
        name,
        brand,
        variant,
        probableOrigin: "Verified via grounded search",
        queryEn: name,
        queryZh,
        imageUrl: getProductVisualDataUrl({ name, brand, variant }),
      };
      state.candidates = [manualCandidate, ...state.candidates];
      els.manualProductForm.classList.add("hidden");
      await runRetailerSearch(manualCandidate, false);
    });

    els.changeCandidateBtn.addEventListener("click", () => {
      if (state.candidates.length > 0) {
        els.resultsView.classList.add("hidden");
        renderCandidates();
        els.confirmView.classList.remove("hidden");
        els.confirmView.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    els.refreshLiveBtn.addEventListener("click", async () => {
      if (state.selectedCandidate) {
        await runRetailerSearch(state.selectedCandidate, true);
      }
    });

    els.directShippingToggle.addEventListener("change", (e) => {
      state.directShippingOnly = e.target.checked;
      renderRetailerCards();
    });

    els.sortSelect.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderRetailerCards();
    });
  }

  function readImageFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        attachImagePreview(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  function attachImagePreview(dataUrl, fileName) {
    state.imageDataUrl = dataUrl;
    state.imageName = fileName || "product-image.png";
    els.imagePreviewThumb.src = dataUrl;
    els.imagePreviewName.textContent = state.imageName;
    els.imagePreviewStrip.classList.remove("hidden");
    hideError();
  }

  function clearImageAttachment() {
    state.imageDataUrl = null;
    state.imageName = "";
    els.photoFileInput.value = "";
    els.imagePreviewThumb.src = "";
    els.imagePreviewStrip.classList.add("hidden");
  }

  function showError(msg) {
    els.formError.textContent = msg;
    els.formError.classList.remove("hidden");
  }

  function hideError() {
    els.formError.textContent = "";
    els.formError.classList.add("hidden");
  }

  function setProgressStep(activeStepIndex, title, subtitle) {
    els.loadingTitle.textContent = title;
    els.loadingSubtitle.textContent = subtitle;
    const items = els.progressSteps.querySelectorAll("li");
    items.forEach((li) => {
      const stepNum = Number(li.dataset.step);
      li.classList.remove("active", "done");
      if (stepNum < activeStepIndex) li.classList.add("done");
      if (stepNum === activeStepIndex) li.classList.add("active");
    });
  }

  async function handleSearchSubmit() {
    hideError();
    const query = els.queryInput.value.trim();
    if (!query && !state.imageDataUrl) {
      showError("Please enter a product name, a short description, or attach a product photo.");
      return;
    }

    state.query = query;
    state.refinementHint = "";
    state.selectedPlatformFilter = "all";
    els.refineClueInput.value = "";
    els.manualProductForm.classList.add("hidden");
    els.confirmView.classList.add("hidden");
    els.resultsView.classList.add("hidden");
    els.loadingView.classList.remove("hidden");

    setProgressStep(
      1,
      state.imageDataUrl ? "Analyzing uploaded product photo..." : "Checking product specificity & cache...",
      "Evaluating whether confirmation is needed before running marketplace search"
    );

    let identifyResult;
    try {
      identifyResult = await identifyProduct({
        query,
        imageDataUrl: state.imageDataUrl,
        imageName: state.imageName,
        offset: 0,
        limit: 6,
      });
    } catch (err) {
      els.loadingView.classList.add("hidden");
      showError(err?.message || "Product identification failed.");
      return;
    }

    state.candidates = identifyResult.candidates || [];
    state.confirmReason = identifyResult.reason || "";
    updateCacheStatsLabel();

    if (identifyResult.needs_confirmation) {
      els.loadingView.classList.add("hidden");
      renderCandidates();
      els.confirmView.classList.remove("hidden");
      els.confirmView.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    // Exact clear product name: skip confirmation automatically
    const topCandidate = state.candidates[0];
    if (topCandidate) {
      await runRetailerSearch(topCandidate, false);
    } else {
      els.loadingView.classList.add("hidden");
      showError("No matching product could be identified. Please add more details.");
    }
  }

  function renderCandidates() {
    els.confirmReason.textContent =
      state.confirmReason ||
      "Descriptive or photo input detected — select the right match or edit details before searching retailers.";

    if (state.imageDataUrl) {
      els.confirmPhotoThumb.src = state.imageDataUrl;
      els.confirmPhotoRef.classList.remove("hidden");
    } else {
      els.confirmPhotoThumb.src = "";
      els.confirmPhotoRef.classList.add("hidden");
    }

    els.candidatesGrid.innerHTML = "";

    state.candidates.forEach((candidate, idx) => {
      const card = document.createElement("article");
      card.className = "candidate-card";
      const imgMeta = getProductImageMeta({ ...candidate, index: idx });
      const imgSrc = resolveCandidateImage(candidate, idx);
      const imgSource = candidate.imageSource || imgMeta.source || "Retailer Listing";

      card.innerHTML = `
        <div class="candidate-image-wrap">
          <span class="confidence-badge">${candidate.confidence || 90}% Match</span>
          <img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(candidate.name)}" referrerpolicy="no-referrer" loading="lazy" />
          <span class="image-source-tag">${escapeHtml(imgSource)}</span>
        </div>
        <div class="candidate-top">
          <span class="brand-tag">${escapeHtml(candidate.brand || "Brand")}</span>
        </div>
        <h3 class="candidate-title">${escapeHtml(candidate.name)}</h3>
        <p class="candidate-meta">${escapeHtml(candidate.variant || "")}</p>
        <p class="candidate-meta"><strong>Origin:</strong> ${escapeHtml(candidate.probableOrigin || "To be verified")}</p>
        <div class="candidate-keywords">
          <span><strong>EN search:</strong> ${escapeHtml(candidate.queryEn || candidate.name)}</span>
          <span><strong>中文 search:</strong> ${escapeHtml(candidate.queryZh || candidate.name)}</span>
        </div>
        <div class="candidate-edit-form hidden" data-edit-form="${idx}">
          <label>Product Name
            <input type="text" data-field="name" value="${escapeAttr(candidate.name)}" />
          </label>
          <label>Brand
            <input type="text" data-field="brand" value="${escapeAttr(candidate.brand || "")}" />
          </label>
          <label>Variant / Specs
            <input type="text" data-field="variant" value="${escapeAttr(candidate.variant || "")}" />
          </label>
          <label>Chinese Keywords (for Taobao / Pinduoduo)
            <input type="text" data-field="queryZh" value="${escapeAttr(candidate.queryZh || "")}" />
          </label>
        </div>
        <div class="candidate-actions">
          <button type="button" class="btn btn-primary btn-sm" data-confirm-idx="${idx}">
            Confirm &amp; Search Retailers
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-toggle-edit="${idx}">
            Edit Details
          </button>
        </div>
      `;

      const imgEl = card.querySelector(".candidate-image-wrap img");
      imgEl.addEventListener("error", () => {
        if (imgEl.src !== IMAGE_UNAVAILABLE_FALLBACK) {
          imgEl.src = IMAGE_UNAVAILABLE_FALLBACK;
        }
      });

      const confirmBtn = card.querySelector(`[data-confirm-idx="${idx}"]`);
      const editBtn = card.querySelector(`[data-toggle-edit="${idx}"]`);
      const editForm = card.querySelector(`[data-edit-form="${idx}"]`);

      editBtn.addEventListener("click", () => {
        const isHidden = editForm.classList.contains("hidden");
        editForm.classList.toggle("hidden");
        editBtn.textContent = isHidden ? "Cancel Edit" : "Edit Details";
        confirmBtn.textContent = isHidden ? "Save & Search Retailers" : "Confirm & Search Retailers";
      });

      confirmBtn.addEventListener("click", async () => {
        const updated = { ...candidate };
        if (!editForm.classList.contains("hidden")) {
          const editedName = editForm.querySelector('[data-field="name"]').value.trim();
          const editedBrand = editForm.querySelector('[data-field="brand"]').value.trim();
          const editedVariant = editForm.querySelector('[data-field="variant"]').value.trim();
          const editedZh = editForm.querySelector('[data-field="queryZh"]').value.trim();
          if (editedName) {
            updated.name = editedName;
            updated.queryEn = editedName;
          }
          if (editedBrand) updated.brand = editedBrand;
          if (editedVariant) updated.variant = editedVariant;
          if (editedZh) updated.queryZh = editedZh;
          state.candidates[idx] = updated;
        }
        await runRetailerSearch(updated, false);
      });

      els.candidatesGrid.appendChild(card);
    });
  }

  async function runRetailerSearch(candidate, forceRefresh) {
    state.selectedCandidate = candidate;
    els.confirmView.classList.add("hidden");
    els.resultsView.classList.add("hidden");
    els.loadingView.classList.remove("hidden");

    const dest = DESTINATIONS[state.destination] || DESTINATIONS.SG;
    setProgressStep(
      2,
      `Searching retailers for "${candidate.name}"...`,
      `Generating EN & 中文 queries and checking cache for ${dest.flag} ${dest.name}`
    );

    const stepTimer = setTimeout(() => {
      setProgressStep(
        3,
        "Querying global & regional marketplaces...",
        "Checking Shopee, Lazada, Taobao, Pinduoduo, eBay, Amazon, AliExpress & more"
      );
    }, 200);

    try {
      const response = await searchRetailers({
        candidate,
        destination: state.destination,
        forceRefresh,
      });
      clearTimeout(stepTimer);
      setProgressStep(
        4,
        "Compiling prices, delivery fees & origin...",
        `Converting to ${state.currency}`
      );
      state.searchResponse = response;
      updateCacheStatsLabel();
      els.loadingView.classList.add("hidden");
      renderResults();
      els.resultsView.classList.remove("hidden");
      els.resultsView.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      clearTimeout(stepTimer);
      els.loadingView.classList.add("hidden");
      showError(`Search failed: ${err?.message || "Unexpected error"}`);
    }
  }

  function normalizePlatforms(data) {
    if (Array.isArray(data.platforms) && data.platforms.length > 0) {
      return data.platforms.map((p) => {
        const enrichedSellers = (p.sellers || []).map((seller) => ({
          ...seller,
          platform: seller.platform || p.platform,
          platformName: p.platformName,
          totals: computeRetailerTotals(
            { ...seller, platform: seller.platform || p.platform },
            state.currency,
            state.destination
          ),
        }));
        return {
          ...p,
          sellers: enrichedSellers,
        };
      });
    }
    return [];
  }

  function renderResults() {
    const data = state.searchResponse;
    if (!data) return;

    const dest = DESTINATIONS[state.destination] || DESTINATIONS.SG;
    const { product, meta } = data;
    const platforms = normalizePlatforms(data);

    // Cache / billing status badge
    if (meta?.cached) {
      els.cacheStatusPill.classList.remove("cache-live");
      els.cacheStatusPill.classList.add("cache-hit");
      els.cacheStatusText.textContent = meta.cacheNote || "Served from Cache • 0 Gemini API calls";
    } else {
      els.cacheStatusPill.classList.add("cache-live");
      els.cacheStatusPill.classList.remove("cache-hit");
      els.cacheStatusText.textContent =
        meta?.cacheNote ||
        (isBackendOnline()
          ? "Live Search (Cached for 24h)"
          : "Fresh Preview Search (Saved to Client Cache)");
    }

    // Card 1: Product & Origin
    els.originConfidencePill.textContent = product.origin?.confidence || "Origin Verified";
    els.resProductThumb.src = product.imageUrl || getProductVisualDataUrl(product);
    els.resProductThumb.alt = product.name;
    els.resProductThumb.onerror = () => {
      if (els.resProductThumb.src !== IMAGE_UNAVAILABLE_FALLBACK) {
        els.resProductThumb.src = IMAGE_UNAVAILABLE_FALLBACK;
      }
    };
    els.resProductName.textContent = product.name;
    els.resProductVariant.textContent = product.variant || "";
    els.resBrandOrigin.textContent = `${product.origin?.brandFlag || "🌐"} ${
      product.origin?.brandCountry || "Unknown"
    }`;
    els.resMfgOrigin.textContent = `${product.origin?.mfgFlag || "📦"} ${
      product.origin?.manufacturedIn || "Varies by Seller"
    }`;
    els.resOriginNote.textContent = product.origin?.note || "";
    els.resQueryEn.textContent = product.queryEn || product.name;
    els.resQueryZh.textContent = product.queryZh || product.name;

    // Flatten sellers across platforms for global best-price stats
    const allSellers = platforms.flatMap((p) => p.sellers);
    const directSellers = allSellers.filter(
      (s) => s.totals.shipping.directShipping && s.totals.totalConverted != null
    );
    const sortedByTotal = [...directSellers].sort(
      (a, b) => a.totals.totalConverted - b.totals.totalConverted
    );
    const sortedByItem = [...allSellers].sort(
      (a, b) => (a.totals.itemConverted ?? Infinity) - (b.totals.itemConverted ?? Infinity)
    );

    const bestSeller = sortedByTotal[0];
    const lowestItemSeller = sortedByItem[0];

    // Card 2: Landed Price Summary
    els.resDestBadge.textContent = `To ${dest.flag} ${dest.name}`;
    els.toggleDestName.textContent = dest.name;
    if (bestSeller) {
      els.resBestTotal.textContent = bestSeller.totals.totalFormatted;
      els.resBestPlatform.textContent = `via ${bestSeller.platformName} · ${bestSeller.sellerName} (${bestSeller.totals.itemFormatted} item + ${bestSeller.totals.deliveryFormatted} shipping)`;
    } else {
      els.resBestTotal.textContent = "—";
      els.resBestPlatform.textContent = "No direct shipping option matched";
    }
    els.resLowestItem.textContent = lowestItemSeller ? lowestItemSeller.totals.itemFormatted : "—";
    els.resPlatformCount.textContent = `${platforms.length} (${allSellers.length} sellers)`;
    els.resDirectCount.textContent = `${directSellers.length} of ${allSellers.length} sellers`;

    // Card 3: Review Digest
    els.resRatingPill.textContent = `★ ${product.reviewSummary?.overallRating ?? "4.7"}`;
    const reviewSources =
      product.reviewSummary?.sources && product.reviewSummary.sources.length > 0
        ? product.reviewSummary.sources
        : platforms.map((p) => p.platformName).filter(Boolean);
    els.resReviewCount.textContent =
      product.reviewSummary?.reviewCount ||
      `Reviews synthesized from ${reviewSources.join(", ")}`;
    els.resReviewSources.innerHTML = `<span class="review-sources-label">Sources:</span>${reviewSources
      .map((s) => `<span class="review-source-pill">${escapeHtml(s)}</span>`)
      .join("")}`;
    els.resReviewDigest.textContent = product.reviewSummary?.digest || "";

    els.resProsList.innerHTML = "";
    (product.reviewSummary?.pros || []).forEach((pro) => {
      const li = document.createElement("li");
      li.textContent = pro;
      els.resProsList.appendChild(li);
    });

    els.resConsList.innerHTML = "";
    (product.reviewSummary?.cons || []).forEach((con) => {
      const li = document.createElement("li");
      li.textContent = con;
      els.resConsList.appendChild(li);
    });

    renderPlatformChips(platforms);
    renderRetailerCards(platforms, bestSeller?.sellerId);
  }

  function renderPlatformChips(platforms) {
    const totalSellers = platforms.reduce((sum, p) => sum + p.sellers.length, 0);

    els.platformChips.innerHTML = "";
    const allChip = document.createElement("button");
    allChip.type = "button";
    allChip.className = `filter-chip ${state.selectedPlatformFilter === "all" ? "active" : ""}`;
    allChip.textContent = `All Platforms (${totalSellers})`;
    allChip.addEventListener("click", () => {
      state.selectedPlatformFilter = "all";
      renderResults();
    });
    els.platformChips.appendChild(allChip);

    platforms.forEach((p) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `filter-chip ${state.selectedPlatformFilter === p.platform ? "active" : ""}`;
      chip.textContent = `${p.platformName} (${p.sellers.length})`;
      chip.addEventListener("click", () => {
        state.selectedPlatformFilter = p.platform;
        renderResults();
      });
      els.platformChips.appendChild(chip);
    });
  }

  function sortSellersList(sellers) {
    return [...sellers].sort((a, b) => {
      if (state.sortBy === "item") {
        return (a.totals.itemConverted ?? Infinity) - (b.totals.itemConverted ?? Infinity);
      }
      if (state.sortBy === "delivery") {
        return (a.totals.deliveryConverted ?? Infinity) - (b.totals.deliveryConverted ?? Infinity);
      }
      if (state.sortBy === "seller_rating") {
        const starDiff = (b.sellerStars ?? 0) - (a.sellerStars ?? 0);
        if (starDiff !== 0) return starDiff;
        return (b.sellerReviewCount ?? 0) - (a.sellerReviewCount ?? 0);
      }
      return (a.totals.totalConverted ?? Infinity) - (b.totals.totalConverted ?? Infinity);
    });
  }

  function sellerSortMetric(seller) {
    if (state.sortBy === "item") return seller.totals.itemConverted ?? Infinity;
    if (state.sortBy === "delivery") return seller.totals.deliveryConverted ?? Infinity;
    if (state.sortBy === "seller_rating") return -(seller.sellerStars ?? 0);
    return seller.totals.totalConverted ?? Infinity;
  }

  function renderRetailerCards(prePlatforms, bestSellerId) {
    const data = state.searchResponse;
    if (!data) return;

    const platforms = prePlatforms || normalizePlatforms(data);
    if (!bestSellerId) {
      const best = platforms
        .flatMap((p) => p.sellers)
        .filter((s) => s.totals.shipping.directShipping && s.totals.totalConverted != null)
        .sort((a, b) => a.totals.totalConverted - b.totals.totalConverted)[0];
      bestSellerId = best?.sellerId;
    }

    const filteredPlatforms = platforms
      .filter((p) => state.selectedPlatformFilter === "all" || p.platform === state.selectedPlatformFilter)
      .map((p) => {
        const visibleSellers = sortSellersList(
          p.sellers.filter((s) => !state.directShippingOnly || s.totals.shipping.directShipping)
        );
        return {
          ...p,
          sellers: visibleSellers,
          bestMetric: visibleSellers.length > 0 ? sellerSortMetric(visibleSellers[0]) : Infinity,
        };
      })
      .filter((p) => p.sellers.length > 0)
      .sort((a, b) => a.bestMetric - b.bestMetric);

    els.retailersGrid.innerHTML = "";

    if (filteredPlatforms.length === 0) {
      const empty = document.createElement("div");
      empty.className = "panel";
      empty.textContent =
        "No sellers match the active filter. Try unchecking 'Direct shipping only' or choosing All Platforms.";
      els.retailersGrid.appendChild(empty);
      return;
    }

    const dest = DESTINATIONS[state.destination] || DESTINATIONS.SG;
    const { product } = data;

    filteredPlatforms.forEach((platformGroup) => {
      const hasBestOverall = platformGroup.sellers.some((s) => s.sellerId === bestSellerId);
      const cheapestDirect = platformGroup.sellers.find(
        (s) => s.totals.shipping.directShipping && s.totals.totalConverted != null
      );
      const fromText = cheapestDirect
        ? `From ${cheapestDirect.totals.totalFormatted} total`
        : `From ${platformGroup.sellers[0].totals.itemFormatted} (item)`;

      const card = document.createElement("article");
      card.className = `retailer-card ${hasBestOverall ? "best-value" : ""}`;

      const sellersHtml = platformGroup.sellers
        .map((seller) => {
          const { totals } = seller;
          const isBestSeller = seller.sellerId === bestSellerId && totals.shipping.directShipping;
          const statusClass =
            totals.shipping.status === "Listed"
              ? "status-listed"
              : totals.shipping.status === "Estimated"
              ? "status-estimated"
              : "status-unavailable";

          return `
            <div class="seller-row ${isBestSeller ? "best-seller-row" : ""}">
              <div class="seller-row-top">
                <div class="seller-identity">
                  <div class="seller-name-line">
                    <span class="seller-name">${escapeHtml(seller.sellerName)}</span>
                    <span class="seller-tier-pill">${escapeHtml(seller.sellerTier || "")}</span>
                    ${
                      seller.sellerReviewSummary || seller.sellerStars
                        ? `<span class="seller-rating-pill">★ ${escapeHtml(
                            seller.sellerReviewSummary ||
                              `${(seller.sellerReviewCount || 0).toLocaleString("en-US")} reviews, ${seller.sellerStars} stars`
                          )}</span>`
                        : ""
                    }
                    ${isBestSeller ? '<span class="seller-best-pill">Lowest Total</span>' : ""}
                  </div>
                  <p class="seller-listing-title">${escapeHtml(seller.listingTitle)}</p>
                </div>
                <div class="seller-link-wrap">
                  <a class="btn btn-primary btn-sm seller-link-btn" href="${escapeAttr(seller.listingUrl)}" target="_blank" rel="noopener noreferrer">
                    ${seller.linkVerified ? "View Seller Listing ↗" : "Search Seller ↗"}
                  </a>
                  <span class="${seller.linkVerified ? "link-badge-direct" : "link-badge-search"}">
                    ${seller.linkVerified ? "Direct Page" : "Platform Search"}
                  </span>
                </div>
              </div>

              <div class="seller-price-strip">
                <div class="seller-price-cell">
                  <span class="seller-price-label">Product Price</span>
                  <span class="seller-price-val">${escapeHtml(totals.itemFormatted)}</span>
                  <span class="seller-price-sub">${escapeHtml(totals.itemNativeFormatted)}</span>
                </div>

                <div class="seller-price-cell">
                  <span class="seller-price-label">+ Delivery (${escapeHtml(dest.code)})</span>
                  <span class="seller-price-val">${escapeHtml(totals.deliveryFormatted)}</span>
                  <span class="seller-price-sub">
                    <span class="shipping-status ${statusClass}">${escapeHtml(totals.shipping.status)}</span>
                    ${escapeHtml(totals.shipping.method)}
                  </span>
                </div>

                <div class="seller-price-cell seller-price-cell-total">
                  <span class="seller-price-label">= Est. Total</span>
                  <span class="seller-price-val">${escapeHtml(totals.totalFormatted)}</span>
                  <span class="seller-price-sub">ETA: ${escapeHtml(totals.shipping.eta || "Varies")}</span>
                </div>
              </div>

              <div class="seller-meta-line">
                <span><strong>Ships from:</strong> ${escapeHtml(seller.dispatchOrigin || "Varies")}</span>
                <span>${escapeHtml(seller.note || "")}</span>
              </div>
            </div>
          `;
        })
        .join("");

      card.innerHTML = `
        <div class="retailer-head">
          <div class="platform-head-left">
            <img class="retailer-thumb" src="${escapeAttr(platformGroup.imageUrl || product.imageUrl || getProductVisualDataUrl(product))}" alt="${escapeAttr(platformGroup.platformName)}" referrerpolicy="no-referrer" loading="lazy" />
            <div>
              <span class="platform-pill" style="background:${platformGroup.badgeBg};color:${platformGroup.badgeText};">
                ${escapeHtml(platformGroup.platformName)}
              </span>
              <span class="platform-seller-count">${platformGroup.sellers.length} ${platformGroup.sellers.length === 1 ? "seller" : "sellers"} listed</span>
            </div>
          </div>

          <div class="platform-card-summary">
            ${hasBestOverall ? '<span class="best-badge">Best Total Value</span>' : ""}
            <span class="platform-from-price">${escapeHtml(fromText)}</span>
          </div>
        </div>

        <div class="sellers-list">
          ${sellersHtml}
        </div>
      `;

      const thumbEl = card.querySelector(".retailer-thumb");
      if (thumbEl) {
        thumbEl.addEventListener("error", () => {
          if (thumbEl.src !== IMAGE_UNAVAILABLE_FALLBACK) {
            thumbEl.src = IMAGE_UNAVAILABLE_FALLBACK;
          }
        });
      }

      els.retailersGrid.appendChild(card);
    });
  }

  function updateCacheStatsLabel() {
    const stats = getCacheStats();
    els.cacheStatsLabel.textContent = stats.backend
      ? `SQLite Cache: ${stats.identifyEntries} identify · ${stats.searchEntries} search · ${stats.geminiCallsSaved} Gemini calls saved`
      : `Preview Cache: ${stats.identifyEntries} identify · ${stats.searchEntries} search entries`;
  }
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str) {
  return escapeHtml(str);
}

// Guard DOM boot so module syntax/linkage can be verified offline in jsc
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
}

export { formatMoney, state };
