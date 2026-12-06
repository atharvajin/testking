export type PosthogStatus = { state: "missing" | "unreachable" | "disabled" | "enabled"; captureUrls: string[] };

export async function getPosthogStatus(token: string | undefined, host: string | undefined): Promise<PosthogStatus> {
  if (!token) return { state: "missing", captureUrls: [] };
  const assetHost = host === "https://eu.i.posthog.com" ? "https://eu-assets.i.posthog.com" : "https://us-assets.i.posthog.com";
  try {
    const response = await fetch(`${assetHost}/array/${encodeURIComponent(token)}/config`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return { state: "unreachable", captureUrls: [] };
    const config = await response.json();
    const heatmaps = config.heatmaps;
    if (!heatmaps) return { state: "disabled", captureUrls: [] };
    if (heatmaps !== true && (typeof heatmaps !== "object" || Array.isArray(heatmaps))) return { state: "unreachable", captureUrls: [] };
    const captureUrls = Array.isArray(heatmaps.urlAllowlist) ? heatmaps.urlAllowlist.filter((url: unknown): url is string => typeof url === "string").slice(0, 20) : [];
    return { state: "enabled", captureUrls };
  } catch { return { state: "unreachable", captureUrls: [] }; }
}
