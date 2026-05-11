(function () {
  function initFeaturedCollection(root) {
    if (!root) return;

    const grid = root.querySelector("[data-product-list]");
    const loadMoreLink = root.querySelector("[data-load-more]");
    const status = root.querySelector("[data-collection-status]");
    const observerAnchor = root.querySelector("[data-pagination-anchor]");

    if (!grid) return;

    const perPage = Number.parseInt(root.dataset.perPage || "20", 10);
    const featuredLimit = Number.parseInt(root.dataset.featuredLimit || "15", 10);
    const defaultSort = root.dataset.defaultSort || "";
    const seenIds = new Set();
    const featuredCards = [];
    const regularQueue = [];

    let nextPageUrl = root.dataset.nextPage || "";
    let isLoading = false;
    let observer;
    let bootstrapped = false;

    function setStatus(message) {
      if (status) status.textContent = message;
    }

    function productNodes(scope) {
      return Array.from(scope.querySelectorAll("[data-product-card]"));
    }

    function isFeaturedCard(card) {
      return card.dataset.featured === "true";
    }

    function clearGrid() {
      grid.replaceChildren();
    }

    function appendCards(cards) {
      if (!cards.length) return;

      const fragment = document.createDocumentFragment();
      cards.forEach((card) => fragment.appendChild(card));
      grid.appendChild(fragment);
    }

    function updatePaginationControls() {
      const hasMoreProducts = Boolean(nextPageUrl) || regularQueue.length > 0;

      if (loadMoreLink) {
        loadMoreLink.hidden = !hasMoreProducts;
        loadMoreLink.href = nextPageUrl || "#";
      }

      if (observerAnchor) {
        observerAnchor.hidden = !hasMoreProducts;
      }

      if (!hasMoreProducts && observer) {
        observer.disconnect();
      }
    }

    function readCollectionMode() {
      const params = new URLSearchParams(window.location.search);
      const sortBy = params.get("sort_by");
      const page = params.get("page");
      const hasFilterParams = Array.from(params.keys()).some((key) => {
        return !["page", "sort_by", "section_id"].includes(key);
      });
      const hasCustomSort = Boolean(sortBy && sortBy !== defaultSort);
      const hasExplicitPage = Boolean(page && page !== "1");

      return {
        featuredMode: !hasFilterParams && !hasCustomSort && !hasExplicitPage
      };
    }

    function takeNextPageUrl(doc) {
      const nextRoot = doc.querySelector("[data-featured-collection-root]");
      nextPageUrl = nextRoot ? nextRoot.dataset.nextPage || "" : "";
      updatePaginationControls();
    }

    function registerSeenCard(card) {
      const productId = card.dataset.productId;
      if (!productId || seenIds.has(productId)) return false;

      seenIds.add(productId);
      return true;
    }

    function registerSeenCards(cards) {
      cards.forEach((card) => {
        registerSeenCard(card);
      });
    }

    function queueFeaturedModeCards(cards, allowFeaturedQueue) {
      cards.forEach((card) => {
        if (!registerSeenCard(card)) return;

        if (isFeaturedCard(card)) {
          if (allowFeaturedQueue) {
            featuredCards.push(card);
          }
          return;
        }

        regularQueue.push(card);
      });
    }

    function appendNativeModeCards(cards) {
      const pageCards = [];

      cards.forEach((card) => {
        if (!registerSeenCard(card)) return;
        pageCards.push(card);
      });

      appendCards(pageCards);
      return pageCards.length;
    }

    async function fetchPage(url) {
      const response = await fetch(url, {
        headers: {
          "X-Requested-With": "XMLHttpRequest"
        }
      });

      if (!response.ok) {
        throw new Error("Failed to fetch collection page");
      }

      const html = await response.text();
      const parser = new DOMParser();
      return parser.parseFromString(html, "text/html");
    }

    async function collectFeaturedBootstrap() {
      while (featuredCards.length < featuredLimit && nextPageUrl) {
        const doc = await fetchPage(nextPageUrl);
        const incomingGrid = doc.querySelector("[data-product-list]");
        if (!incomingGrid) {
          nextPageUrl = "";
          updatePaginationControls();
          break;
        }

        queueFeaturedModeCards(productNodes(incomingGrid), true);
        takeNextPageUrl(doc);
      }
    }

    async function fillRegularQueue(minimumCount) {
      while (regularQueue.length < minimumCount && nextPageUrl) {
        const doc = await fetchPage(nextPageUrl);
        const incomingGrid = doc.querySelector("[data-product-list]");
        if (!incomingGrid) {
          nextPageUrl = "";
          updatePaginationControls();
          break;
        }

        queueFeaturedModeCards(productNodes(incomingGrid), false);
        takeNextPageUrl(doc);
      }
    }

    function renderBootstrappedGrid() {
      clearGrid();

      const firstRegularCount = Math.max(0, perPage - featuredCards.length);
      const initialRegularCards = regularQueue.splice(0, firstRegularCount);

      appendCards(featuredCards);
      appendCards(initialRegularCards);
      updatePaginationControls();
    }

    async function bootstrapFeaturedMode() {
      queueFeaturedModeCards(productNodes(grid), true);
      clearGrid();
      setStatus("Collecting featured products...");

      await collectFeaturedBootstrap();
      renderBootstrappedGrid();
      bootstrapped = true;

      if (!featuredCards.length) {
        setStatus("No featured products found. Showing regular collection order.");
      } else {
        const regularCount = grid.querySelectorAll("[data-product-card]").length - featuredCards.length;
        setStatus(
          "Showing " +
            featuredCards.length +
            " featured products first and " +
            regularCount +
            " regular products."
        );
      }
    }

    async function loadFeaturedModePage() {
      await fillRegularQueue(perPage);

      const nextCards = regularQueue.splice(0, perPage);
      appendCards(nextCards);
      updatePaginationControls();

      if (!nextCards.length && !nextPageUrl) {
        setStatus("All products loaded.");
        return;
      }

      setStatus("Loaded " + nextCards.length + " more non-featured products.");
    }

    async function loadNativeModePage() {
      if (!nextPageUrl) return;

      const doc = await fetchPage(nextPageUrl);
      const incomingGrid = doc.querySelector("[data-product-list]");
      if (!incomingGrid) {
        nextPageUrl = "";
        updatePaginationControls();
        setStatus("No more products found.");
        return;
      }

      const appendedCount = appendNativeModeCards(productNodes(incomingGrid));
      takeNextPageUrl(doc);

      if (!appendedCount && !nextPageUrl) {
        setStatus("All products loaded.");
        return;
      }

      setStatus("Loaded " + appendedCount + " more products.");
    }

    async function handleLoadMore(event) {
      if (event) event.preventDefault();
      if (isLoading) return;

      isLoading = true;
      setStatus("Loading more products...");

      try {
        if (mode.featuredMode) {
          await loadFeaturedModePage();
        } else {
          await loadNativeModePage();
        }
      } catch (error) {
        console.error(error);
        setStatus("Something went wrong while loading more products.");
      } finally {
        isLoading = false;
      }
    }

    const mode = readCollectionMode();

    if (mode.featuredMode) {
      bootstrapFeaturedMode().catch((error) => {
        console.error(error);
        setStatus("Something went wrong while preparing featured products.");
      });
    } else {
      registerSeenCards(productNodes(grid));
      setStatus("Featured pinning is disabled while sorting or filtering is active.");
      updatePaginationControls();
      bootstrapped = true;
    }

    if (loadMoreLink) {
      loadMoreLink.addEventListener("click", handleLoadMore);
    }

    if ("IntersectionObserver" in window && observerAnchor) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && bootstrapped) {
              handleLoadMore();
            }
          });
        },
        { rootMargin: "240px 0px" }
      );

      observer.observe(observerAnchor);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-featured-collection-root]").forEach(initFeaturedCollection);
  });
})();
