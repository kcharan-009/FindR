const date = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDate = (iso: string) => date.format(new Date(iso));

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The sentence of an answer that holds a given citation marker, or null. */
export function claimFor(content: string, marker: number): string | null {
  const parts = content.split(/(?<=[.!?])\s+|\n+/);
  const hit = parts.find((p) => p.includes(`[${marker}]`));
  return hit ? hit.replace(/\s*\[\d+\]/g, '').trim() : null;
}
