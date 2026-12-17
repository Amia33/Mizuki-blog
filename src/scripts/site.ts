import {
  AUTO_MODE,
  DARK_MODE,
  LIGHT_MODE,
  type ThemeMode,
} from "@constants/constants";
import {
  applyThemeToDocument,
  getStoredTheme,
  setTheme,
} from "@utils/setting-utils";

type PagefindResult = {
  url: string;
  meta?: { title?: string };
  excerpt: string;
  content?: string;
};

type PagefindModule = {
  search: (query: string) => Promise<{
    results: Array<{ data: () => Promise<PagefindResult> }>;
  }>;
  options?: (options: { excerptLength?: number }) => Promise<void>;
};

const fakeResults: PagefindResult[] = [
  {
    url: "/",
    meta: { title: "This Is a Fake Search Result" },
    excerpt:
      "Because the search cannot work in the <mark>dev</mark> environment.",
  },
  {
    url: "/",
    meta: { title: "If You Want to Test the Search" },
    excerpt: "Try running <mark>pnpm build && pnpm preview</mark> instead.",
  },
];

let documentListenersBound = false;
let mediaQueryBound = false;
let scrollBound = false;
let tocScrollHandler: (() => void) | null = null;
let photoswipeLightbox: { destroy?: () => void } | null = null;
let pagefindModule: PagefindModule | null = null;
let pagefindPromise: Promise<PagefindModule | null> | null = null;
let searchRequestId = 0;

function updateThemeUI(mode: ThemeMode) {
  document.querySelectorAll<HTMLElement>("[data-theme-icon]").forEach((el) => {
    el.hidden = el.dataset.themeIcon !== mode;
  });
  document.querySelectorAll<HTMLElement>("[data-theme-mode]").forEach((el) => {
    el.classList.toggle("btn-active", el.dataset.themeMode === mode);
  });
}

function cycleTheme() {
  const sequence: ThemeMode[] = [LIGHT_MODE, DARK_MODE, AUTO_MODE];
  const current = getStoredTheme();
  const next = sequence[(sequence.indexOf(current) + 1) % sequence.length];
  setTheme(next);
  updateThemeUI(next);
}

function openPanel(id: string) {
  document.getElementById(id)?.classList.remove("float-panel-closed");
}

function closePanel(id: string) {
  document.getElementById(id)?.classList.add("float-panel-closed");
}

function togglePanel(id: string): boolean {
  const panel = document.getElementById(id);
  if (!panel) return false;
  const closed = panel.classList.toggle("float-panel-closed");
  return !closed;
}

function renderSearchResults(results: PagefindResult[], keyword: string) {
  const container = document.getElementById("search-results");
  if (!container) return;
  container.replaceChildren();

  if (!keyword) {
    closePanel("search-panel");
    return;
  }

  if (results.length === 0) {
    const empty = document.createElement("div");
    empty.className = "px-3 py-2 text-sm text-base-content/60";
    empty.textContent = "No results.";
    container.appendChild(empty);
  }

  for (const item of results) {
    const link = document.createElement("a");
    link.href = item.url;
    link.className =
      "group block rounded-xl px-3 py-2 text-lg transition hover:bg-base-200 active:bg-base-300";

    const title = document.createElement("div");
    title.className =
      "text-90 inline-flex font-bold transition group-hover:text-primary";
    title.textContent = item.meta?.title || item.url;

    const excerpt = document.createElement("div");
    excerpt.className = "text-50 text-sm transition";
    excerpt.innerHTML = item.excerpt || "";

    link.appendChild(title);
    link.appendChild(excerpt);
    container.appendChild(link);
  }

  openPanel("search-panel");
}

async function loadPagefind(): Promise<PagefindModule | null> {
  if (import.meta.env.DEV) return null;
  if (pagefindModule) return pagefindModule;
  if (!pagefindPromise) {
    pagefindPromise = (async () => {
      try {
        const base = import.meta.env.BASE_URL.endsWith("/")
          ? import.meta.env.BASE_URL
          : `${import.meta.env.BASE_URL}/`;
        const scriptUrl = `${base}pagefind/pagefind.js`;
        const mod = (await import(
          /* @vite-ignore */ scriptUrl
        )) as PagefindModule;
        if (typeof mod.options === "function") {
          await mod.options({ excerptLength: 20 });
        }
        pagefindModule = mod;
        return mod;
      } catch (error) {
        console.error("Failed to load Pagefind:", error);
        return null;
      }
    })();
  }
  return pagefindPromise;
}

async function performSearch(keyword: string) {
  const query = keyword.trim();
  const requestId = ++searchRequestId;

  if (!query) {
    renderSearchResults([], "");
    return;
  }

  let results: PagefindResult[] = [];
  if (import.meta.env.DEV) {
    results = fakeResults;
  } else {
    const pf = await loadPagefind();
    if (pf) {
      try {
        const response = await pf.search(query);
        results = await Promise.all(
          response.results.map((item) => item.data()),
        );
      } catch (error) {
        console.error("Search error:", error);
      }
    }
  }

  if (requestId !== searchRequestId) return;
  renderSearchResults(results, query);
}

function initSearchInputs() {
  const desktop = document.getElementById(
    "search-input-desktop",
  ) as HTMLInputElement | null;
  if (desktop && desktop.dataset.bound !== "true") {
    desktop.dataset.bound = "true";
    desktop.addEventListener("input", () => {
      void performSearch(desktop.value);
    });
    desktop.addEventListener("focus", () => {
      if (desktop.value) void performSearch(desktop.value);
      else openPanel("search-panel");
    });
  }

  const mobile = document.getElementById(
    "search-input-mobile",
  ) as HTMLInputElement | null;
  if (mobile && mobile.dataset.bound !== "true") {
    mobile.dataset.bound = "true";
    mobile.addEventListener("input", () => {
      void performSearch(mobile.value);
    });
  }
}

function initArchive() {
  const posts = Array.from(
    document.querySelectorAll<HTMLElement>("[data-archive-post]"),
  );
  if (posts.length === 0) return;

  const params = new URLSearchParams(window.location.search);
  const tags = params.getAll("tag");
  const categories = params.getAll("category");
  const uncategorized = params.get("uncategorized");

  let matchedAny = false;
  for (const post of posts) {
    let visible = true;

    if (tags.length > 0) {
      let postTags: string[] = [];
      try {
        postTags = JSON.parse(post.dataset.tags || "[]");
      } catch {
        postTags = [];
      }
      visible = tags.some((tag) => postTags.includes(tag));
    }

    if (visible && categories.length > 0) {
      visible = categories.includes(post.dataset.category || "");
    }

    if (visible && uncategorized) {
      visible = !(post.dataset.category || "");
    }

    post.classList.toggle("hidden", !visible);
    if (visible) matchedAny = true;
  }

  document
    .querySelectorAll<HTMLElement>("[data-archive-year]")
    .forEach((group) => {
      const anyVisible = Array.from(
        group.querySelectorAll<HTMLElement>("[data-archive-post]"),
      ).some((post) => !post.classList.contains("hidden"));
      group.classList.toggle("hidden", !anyVisible);
    });

  document
    .getElementById("archive-empty")
    ?.classList.toggle("hidden", matchedAny);
}

function initTOC() {
  if (tocScrollHandler) {
    window.removeEventListener("scroll", tocScrollHandler);
    tocScrollHandler = null;
  }

  const links = Array.from(
    document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]"),
  );
  if (links.length === 0) return;

  const pairs = links
    .map((link) => {
      const id = decodeURIComponent(link.dataset.tocLink || "");
      return { link, heading: document.getElementById(id) };
    })
    .filter(
      (pair): pair is { link: HTMLAnchorElement; heading: HTMLElement } =>
        pair.heading instanceof HTMLElement,
    );

  if (pairs.length === 0) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    let active = pairs[0];
    for (const pair of pairs) {
      if (pair.heading.getBoundingClientRect().top <= 140) {
        active = pair;
      }
    }
    for (const pair of pairs) pair.link.classList.remove("toc-active");
    active?.link.classList.add("toc-active");
  };

  tocScrollHandler = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener("scroll", tocScrollHandler, { passive: true });
  update();
}

async function initPhotoSwipe() {
  if (photoswipeLightbox) {
    photoswipeLightbox.destroy?.();
    photoswipeLightbox = null;
  }

  if (!document.querySelector(".custom-md img, #post-cover img")) return;

  try {
    const [{ default: PhotoSwipeLightbox }, pswp] = await Promise.all([
      import("photoswipe/lightbox"),
      import("photoswipe"),
    ]);

    const lightbox = new PhotoSwipeLightbox({
      gallery: ".custom-md img, #post-cover img",
      pswpModule: () => pswp as never,
      padding: { top: 20, bottom: 20, left: 20, right: 20 },
      wheelToZoom: true,
      arrowPrev: false,
      arrowNext: false,
      imageClickAction: "close",
      tapAction: "close",
      doubleTapAction: "zoom",
    });

    lightbox.addFilter(
      "domItemData",
      (itemData: Record<string, unknown>, element: HTMLElement) => {
        if (element instanceof HTMLImageElement) {
          itemData.src = element.src;
          itemData.w = Number(element.naturalWidth || window.innerWidth);
          itemData.h = Number(element.naturalHeight || window.innerHeight);
          itemData.msrc = element.src;
        }
        return itemData;
      },
    );

    lightbox.init();
    photoswipeLightbox = lightbox;
  } catch (error) {
    console.error("PhotoSwipe init error:", error);
  }
}

function handleCopyButton(button: HTMLElement) {
  const pre = button.closest("pre");
  const code = pre?.querySelector("code");
  const lines = Array.from(
    code?.querySelectorAll(".code:not(summary *)") ?? [],
  );
  const text = lines.length
    ? lines
        .map((el) => el.textContent)
        .map((line) => (line === "\n" ? "" : line))
        .join("\n")
    : (code?.textContent ?? "");

  void navigator.clipboard.writeText(text);
  button.classList.add("success");

  const currentTimeout = button.dataset.timeoutId;
  if (currentTimeout) clearTimeout(Number(currentTimeout));
  const timeoutId = window.setTimeout(() => {
    button.classList.remove("success");
  }, 1000);
  button.dataset.timeoutId = String(timeoutId);
}

function updateScrollUI() {
  const button = document.getElementById("back-to-top-btn");
  if (!button) return;
  button.classList.toggle("hide", window.scrollY <= 300);
}

function initScroll() {
  if (!scrollBound) {
    scrollBound = true;
    window.addEventListener("scroll", updateScrollUI, { passive: true });
  }
  updateScrollUI();
}

function onDocumentClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const themeModeButton = target.closest<HTMLElement>("[data-theme-mode]");
  if (themeModeButton) {
    const mode = themeModeButton.dataset.themeMode as ThemeMode;
    setTheme(mode);
    updateThemeUI(mode);
    return;
  }

  if (target.closest("#scheme-switch")) {
    cycleTheme();
    return;
  }

  if (target.closest("#nav-menu-switch")) {
    togglePanel("nav-menu-panel");
    return;
  }

  if (target.closest("#search-switch")) {
    const opened = togglePanel("search-panel");
    if (opened) {
      (
        document.getElementById(
          "search-input-mobile",
        ) as HTMLInputElement | null
      )?.focus();
    }
    return;
  }

  if (target.closest("[data-back-to-top]")) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const copyButton = target.closest<HTMLElement>(".copy-btn");
  if (copyButton) {
    handleCopyButton(copyButton);
    return;
  }

  if (
    !target.closest("#nav-menu-panel") &&
    !target.closest("#nav-menu-switch")
  ) {
    closePanel("nav-menu-panel");
  }

  if (
    !target.closest("#search-panel") &&
    !target.closest("#search-switch") &&
    !target.closest("#search-bar")
  ) {
    closePanel("search-panel");
  }
}

function bindDocumentListeners() {
  if (documentListenersBound) return;
  documentListenersBound = true;
  document.addEventListener("click", onDocumentClick);
}

function bindMediaListener() {
  if (mediaQueryBound) return;
  mediaQueryBound = true;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", () => {
    if (getStoredTheme() === AUTO_MODE) {
      applyThemeToDocument(AUTO_MODE);
    }
  });
}

export function initSite() {
  bindDocumentListeners();
  bindMediaListener();

  const mode = getStoredTheme();
  applyThemeToDocument(mode);
  updateThemeUI(mode);

  initSearchInputs();
  initArchive();
  initTOC();
  void initPhotoSwipe();
  initScroll();
}
