export type SearchSubResult = {
  url: string;
  title?: string;
  excerpt?: string;
  plain_excerpt?: string;
};

export type SearchResult = {
  url: string;
  meta?: { title?: string };
  excerpt: string;
  plain_excerpt?: string;
  sub_results?: SearchSubResult[];
};

export type SearchOptions = {
  filters?: Record<string, string | string[]>;
};

export type PagefindModule = {
  options?: (options: { excerptLength: number }) => Promise<void> | void;
  search: (
    keyword: string,
    options?: SearchOptions,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] }>;
};

export type SearchWindow = Window & { pagefind?: PagefindModule };
