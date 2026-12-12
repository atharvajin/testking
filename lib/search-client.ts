import type { SearchResult } from "@/lib/search-results";
let cached: { at: number; entries: SearchResult[] } | null = null;
export async function loadPublicSearchIndex(signal: AbortSignal, refresh = false): Promise<SearchResult[]> {
  if (!refresh && cached && Date.now() - cached.at < 60000) return cached.entries;
  const response = await fetch("/api/search", { signal, credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("Search is temporarily unavailable.");
  const data: unknown = await response.json();
  const entries = (data as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(entries) || !entries.every(e => e && typeof e === "object" && ["title", "href", "description", "kind"].every(k => typeof e[k] === "string") && /^\/(?!\/)[a-z0-9/-]*$/.test(e.href) && (e.terms === undefined || typeof e.terms === "string"))) throw new Error("Search is temporarily unavailable.");
  cached = { at: Date.now(), entries };
  return entries;
}
