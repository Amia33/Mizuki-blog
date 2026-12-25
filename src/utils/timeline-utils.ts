import { getCollection } from "astro:content";
import path from "node:path";
import type { TimelineEntry } from "@/types/content";

export function getTimelineFolderName(entry: TimelineEntry): string {
  const id = entry.id.replace(/\/index$/i, "").replace(/^index$/i, "");
  if (/^\d{10,13}$/.test(id)) return id;

  const filePath = (entry as TimelineEntry & { filePath?: string }).filePath;
  if (filePath) {
    return path.basename(path.dirname(filePath));
  }
  return "";
}

export function validateTimelineEntry(entry: TimelineEntry): void {
  const folder = getTimelineFolderName(entry);
  if (!/^\d{10}$/.test(entry.data.slug)) {
    throw new Error(
      `[timeline] Invalid slug "${entry.data.slug}" in ${entry.id}. Use a 10-digit Unix epoch folder name.`,
    );
  }
  if (folder !== entry.data.slug) {
    throw new Error(
      `[timeline] Slug "${entry.data.slug}" does not match folder "${folder}" in ${entry.id}.`,
    );
  }
}

export function timelineAnchor(slug: string): string {
  return `timeline-${slug}`;
}

export function timelinePlainText(entry: TimelineEntry): string {
  return (entry.body ?? "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_`~[\]()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function timelineSearchText(entry: TimelineEntry): string {
  return [timelinePlainText(entry), entry.data.location ?? ""]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
}

export async function getTimelineEntries(): Promise<TimelineEntry[]> {
  const entries = await getCollection("timeline");
  for (const entry of entries) validateTimelineEntry(entry);
  return entries.sort((a, b) => {
    if (a.data.pinned !== b.data.pinned) return a.data.pinned ? -1 : 1;
    const publishedDiff =
      b.data.published.getTime() - a.data.published.getTime();
    if (publishedDiff !== 0) return publishedDiff;
    return a.data.slug.localeCompare(b.data.slug);
  });
}
