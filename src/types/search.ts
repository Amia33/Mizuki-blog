export type SearchResult = {
  url: string;
  meta?: { title?: string };
  excerpt: string;
};

export type PagefindModule = {
  options?: (options: { excerptLength: number }) => Promise<void> | void;
  search: (
    keyword: string,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] }>;
};

export type SearchWindow = Window & { pagefind?: PagefindModule };
