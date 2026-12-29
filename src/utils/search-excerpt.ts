function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizePagefindExcerpt(html: string): string {
  const parts = html.split(/(<mark>|<\/mark>)/g);
  const allowed = new Set<number>();
  const open: number[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part === "<mark>") {
      open.push(index);
    } else if (part === "</mark>" && open.length > 0) {
      allowed.add(open.pop()!);
      allowed.add(index);
    }
  }
  return parts
    .map((part, index) => (allowed.has(index) ? part : escapeHtml(part)))
    .join("");
}
