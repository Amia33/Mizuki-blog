export type DateFormatPreset = {
  locale: string;
  options: Intl.DateTimeFormatOptions;
};

export type SiteDateParts = {
  year: number;
  month: number;
  day: number;
  key: string;
};
