import { campaignFromSearch } from "@/lib/campaigns";
import { ANALYTICS_CONSENT_KEY, browserPrivacyOptOut } from "@/lib/site-analytics";
import { HEATMAP_VERSION, viewportBucket, safeSelector, type HeatBatch, type HeatPoint } from "@/lib/first-party-heatmaps";

export function analyticsAllowed() {
  try { return localStorage.getItem(ANALYTICS_CONSENT_KEY) === "accepted" && !browserPrivacyOptOut(navigator) && window.self === window.top; }
  catch { return false; }
}
const PRIVATE = "form,input,textarea,select,[contenteditable],[data-heatmap-private],[data-ph-no-capture],.analytics-consent,.ph-no-capture,dialog";
export function pointFromClick(event: MouseEvent): HeatPoint | null {
  if (!event.isTrusted || !(event.target instanceof Element) || event.target.closest(PRIVATE)) return null;
  const target = event.target.closest("button,a,summary,[role=button],section") || event.target;
  const parts: string[] = [];
  let node: Element | null = target;
  while (node && node !== document.body && parts.length < 8) {
    const tag = node.localName;
    const siblings = node.parentElement ? [...node.parentElement.children].filter(e => e.localName === tag) : [node];
    parts.unshift(`${tag}:nth-of-type(${siblings.indexOf(node) + 1})`);
    node = node.parentElement;
  }
  const selector = parts.join(">");
  if (!safeSelector(selector)) return null;
  const rect = target.getBoundingClientRect();
  let fixed = false;
  for (let e: Element | null = target; e && e !== document.body; e = e.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(e).position)) fixed = true;
  const normalized = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 10000);
  const explicit = target.getAttribute("data-heatmap-label");
  return { x: normalized(event.clientX / innerWidth), y: normalized((event.clientY + (fixed ? 0 : scrollY)) / document.documentElement.scrollHeight), selector,
    rx: normalized((event.clientX - rect.left) / Math.max(1, rect.width)), ry: normalized((event.clientY - rect.top) / Math.max(1, rect.height)), fixed,
    label: explicit && /^[a-zA-Z0-9 /·_-]{1,80}$/.test(explicit) ? explicit : target.localName === "a" ? "Link" : target.localName === "button" ? "Button" : target.localName === "summary" ? "FAQ" : "Page area" };
}

export function startHeatmapCollector(path: string, allowed = analyticsAllowed) {
  let visit = crypto.randomUUID(), seq = 0, started = Date.now(), points: HeatPoint[] = [], depth = 0, maxHeight = 1;
  let stopped = false, ended = false, sending = false, failures = 0;
  const queue: HeatBatch[] = [];
  const width = viewportBucket(innerWidth);
  const campaign=campaignFromSearch(window.location?.search??"");
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  const measure = () => {
    maxHeight = Math.max(maxHeight, document.documentElement.scrollHeight);
    depth = Math.max(depth, Math.min(100, Math.floor((scrollY + innerHeight) / maxHeight * 20) * 5));
  };
  const deliver = async () => {
    if (sending || !queue.length || !allowed()) { if (!allowed()) queue.length = 0; return; }
    sending = true;
    const batch = queue[0];
    try {
      const response = await fetch("/api/analytics/heatmap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(batch), keepalive: true, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(String(response.status));
      queue.shift(); failures = 0;
    } catch {
      failures++;
      if (batch.failures < 3 && allowed()) {
        batch.failures++;
        retryTimer = setTimeout(() => { void deliver(); }, 1000 * 2 ** batch.failures);
      } else queue.shift();
    } finally { sending = false; }
    if (queue.length && failures === 0) void deliver();
  };
  const flush = (exit = false) => {
    if (ended || !allowed()) return;
    measure();
    if (queue.length < 4 && seq < 200) {
      queue.push({ visit, seq: ++seq, path, version: HEATMAP_VERSION, width, height: Math.min(100000, maxHeight), depth,
        duration: Math.min(7200000, Date.now() - started), exit, failures: 0, points: points.splice(0, 25), ...(campaign ? {campaign} : {}) });
      void deliver();
    }
    if (exit) ended = true;
  };
  const click = (event: MouseEvent) => { if (!allowed()) return; const p = pointFromClick(event); if (p && points.length < 50) points.push(p); if (points.length >= 25) flush(); };
  const visibility = () => { if (document.visibilityState === "hidden") flush(); };
  const finish = () => flush(true);
  const resume = (event: PageTransitionEvent) => { if (event.persisted && !stopped) { visit = crypto.randomUUID(); seq = 0; started = Date.now(); depth = 0; maxHeight = 1; points = []; ended = false; flush(); } };
  document.addEventListener("click", click, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("scroll", measure, { passive: true });
  window.addEventListener("pagehide", finish);
  window.addEventListener("pageshow", resume);
  window.addEventListener("online", deliver);
  const interval = setInterval(() => { if (document.visibilityState === "visible") flush(); }, 15000);
  flush();
  return () => {
    stopped = true; finish(); clearInterval(interval); if (!allowed()) clearTimeout(retryTimer);
    document.removeEventListener("click", click, true); document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("scroll", measure); window.removeEventListener("pagehide", finish); window.removeEventListener("pageshow", resume); window.removeEventListener("online", deliver);
  };
}
