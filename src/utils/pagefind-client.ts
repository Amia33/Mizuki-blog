import type { PagefindModule, SearchWindow } from "@/types/search";

export const isPagefindDev = import.meta.env.MODE === "development";

let pagefindPromise: Promise<PagefindModule | null> | null = null;

export function loadPagefind(): Promise<PagefindModule | null> {
  if (isPagefindDev) return Promise.resolve(null);

  const win = window as SearchWindow;
  if (win.pagefind) return Promise.resolve(win.pagefind);

  if (!pagefindPromise) {
    pagefindPromise = (async () => {
      try {
        const base = import.meta.env.BASE_URL.replace(/\/$/, "");
        const pagefind = (await import(
          /* @vite-ignore */ `${base}/pagefind/pagefind.js`
        )) as PagefindModule;
        await pagefind.options?.({ excerptLength: 20 });
        win.pagefind = pagefind;
        return pagefind;
      } catch (error) {
        console.warn("Failed to load Pagefind:", error);
        pagefindPromise = null;
        return null;
      }
    })();
  }
  return pagefindPromise;
}
