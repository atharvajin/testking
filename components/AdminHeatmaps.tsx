"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { HEATMAP_VERSION, heatReach, viewportBucket, type HeatReport, type HeatPoint } from "@/lib/first-party-heatmaps";

type Anchors = Record<string, { x: number; y: number; width: number; height: number }>;
function HeatCanvas({ points, width, height, anchors }: { points: (HeatPoint & { count: number })[]; width: number; height: number; anchors: Anchors }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext("2d", { willReadFrequently: true });
    if (!el || !ctx) return;
    const scale = Math.min(1, 1200 / width, 10000 / height);
    el.width = Math.ceil(width * scale); el.height = Math.ceil(height * scale);
    const max = Math.max(1, ...points.map(p => p.count));
    for (const p of points) {
      const anchor = anchors[p.selector];
      const x = (anchor ? anchor.x + anchor.width * p.rx / 10000 : p.x / 10000 * width) * scale;
      const y = (anchor ? anchor.y + anchor.height * p.ry / 10000 : p.y / 10000 * height) * scale;
      const r = Math.max(10, 28 * scale), gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, `rgba(0,0,0,${.25 + .65 * Math.sqrt(p.count / max)})`); gradient.addColorStop(1, "transparent");
      ctx.fillStyle = gradient; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const pixels = ctx.getImageData(0, 0, el.width, el.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const heat = pixels.data[i + 3] / 255;
      pixels.data[i] = Math.round(Math.min(1, heat * 2) * 255); pixels.data[i + 1] = Math.round(Math.max(0, 1 - Math.abs(heat - .45) * 2) * 220);
      pixels.data[i + 2] = Math.round(Math.max(0, 1 - heat * 3) * 255); pixels.data[i + 3] = Math.round(heat * 220);
    }
    ctx.putImageData(pixels, 0, 0);
  }, [points, width, height, anchors]);
  return <canvas className="hm-overlay" ref={canvas} role="img" aria-label="Click density over the current page. Warm colours show more clicks."/>;
}
function LivePreview({ path, width, points, scroll, view, version }: { path: string; width: number; points: HeatReport["clicks"]; scroll: HeatReport["scroll"]; view: string; version: string }) {
  const frame = useRef<HTMLIFrameElement>(null), container = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(width), [height, setHeight] = useState(900), [anchors, setAnchors] = useState<Anchors>({}), [loaded, setLoaded] = useState(false), [error, setError] = useState(false);
  const scale = Math.min(1, available / width);
  const selectors = [...new Set(points.map(p => p.selector))].slice(0, 500);
  const selectorsKey = selectors.join("|");
  const requestAnchors = () => frame.current?.contentWindow?.postMessage({ type: "heatmap-anchors", selectors }, location.origin);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setAvailable(entries[0].contentRect.width));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== "heatmap-preview") return;
      if (event.data.version !== version) { setError(true); return; }
      if (typeof event.data.height !== "number" || event.data.height < 1 || event.data.height > 100000) return;
      clearTimeout(timer);
      setHeight(event.data.height); setAnchors(event.data.anchors || {}); setLoaded(true); setError(false);
    };
    window.addEventListener("message", receive);
    timer = setTimeout(() => setError(true), 20000);
    return () => { window.removeEventListener("message", receive); clearTimeout(timer); };
  }, [version]);
  useEffect(() => { requestAnchors(); }, [selectorsKey, loaded]); // Refresh anchors when newly arrived clicks add targets.
  return <div ref={container}>
    {!loaded && <p role="status">{error ? "Live preview could not load. Refresh this page to try again." : "Loading current page preview…"}</p>}
    {error && loaded && <p role="status">The website layout changed. Choose the current layout to refresh the preview.</p>}
    <div className="hm-preview-scroll" aria-label="Live page preview">
      <div className="hm-live-preview" style={{ width: width * scale, height: height * scale }}>
        <iframe ref={frame} src={`${path}?_heatmap_preview=1`} title={`Public page preview: ${path}`} style={{ width, height, transform: `scale(${scale})` }} tabIndex={-1} onLoad={requestAnchors}/>
        {loaded && !error && view === "click" && <HeatCanvas points={points} width={width} height={height} anchors={anchors}/>}
        {loaded && !error && view === "scroll" && scroll.length > 0 && <div className="hm-scroll-overlay" role="img" aria-label="Scroll reach over the current page">{Array.from({ length: 20 }, (_, i) => <div key={i} style={{ background: `hsla(${240 - heatReach(scroll, i * 5) * 2.4},90%,50%,.36)` }} title={`${heatReach(scroll, i * 5)}% reached ${i * 5}% of the page`}/>)}</div>}
      </div>
    </div>
  </div>;
}
type Selection = { path: string; version: string; width: number; days: number };
const selectionKey = ({ path, version, width, days }: Selection) => new URLSearchParams({ path, version, width: String(width), days: String(days) }).toString();
const timestamp = (value: string | null | undefined) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "No data yet";
export default function AdminHeatmaps({ initialData, initialError, initialSelection, initialCheckedAt }: { initialData: HeatReport | null; initialError: string; initialSelection: Selection; initialCheckedAt: string }) {
  const [path, setPath] = useState(initialSelection.path), [version, setVersion] = useState(initialSelection.version), [width, setWidth] = useState(initialSelection.width);
  const [days, setDays] = useState(initialSelection.days), [view, setView] = useState("click"), [pages, setPages] = useState(initialData?.pages || []), [currentVersion, setCurrentVersion] = useState(HEATMAP_VERSION);
  // Keep the server report paired with its exact filters. No second request is
  // needed on hydration; filter changes and the 30-second refresh still fetch.
  const seed = initialData ? { selection: selectionKey(initialSelection), data: initialData } : null;
  const [received, setReceived] = useState<{ selection: string; data: HeatReport } | null>(seed), [error, setError] = useState(initialError), [loading, setLoading] = useState(!seed), [refresh, setRefresh] = useState(0), [updated, setUpdated] = useState<string | null>(initialData ? initialCheckedAt : null);
  const selection = new URLSearchParams({ path, version, width: String(width), days: String(days) }).toString();
  const data = received?.selection === selection ? received.data : null;
  useEffect(() => {
    if (seed && refresh === 0 && selection === seed.selection) {
      setReceived(seed); setLoading(false); return;
    }
    const controller = new AbortController(); setLoading(true); setError("");
    void fetch(`/api/admin/heatmaps?${selection}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]), cache: "no-store" }).then(async r => {
      const body = await r.json(); if (!r.ok) throw new Error(body.error || "Heatmaps are temporarily unavailable."); return body;
    }).then(body => { if (!controller.signal.aborted) {
      setReceived({ selection, data: body }); setPages(body.pages);
      if (!pages.length && body.pages.length) {
        const discovered = body.pages.find((p: HeatReport["pages"][number]) => p.version === body.currentVersion) || body.pages[0];
        setPath(discovered.path); setWidth(discovered.width);
      }
      if (body.currentVersion && body.currentVersion !== currentVersion && version === currentVersion) setVersion(body.currentVersion);
      setCurrentVersion(body.currentVersion || HEATMAP_VERSION); setUpdated(body.checkedAt);
    } })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.name === "TimeoutError" ? "Heatmap refresh timed out. Try again." : reason.message || "Heatmaps are temporarily unavailable."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selection, refresh]);
  useEffect(() => {
    const reload = () => { if (document.visibilityState === "visible") setRefresh(n => n + 1); };
    const timer = setInterval(reload, 30000); document.addEventListener("visibilitychange", reload);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", reload); };
  }, []);
  const paths = [...new Set([path, ...pages.map(p => p.path)])];
  const versions = [...new Set([currentVersion, version, ...pages.filter(p => p.path === path).map(p => p.version)])];
  const widths = [...new Set([width, ...pages.filter(p => p.path === path && p.version === version).map(p => p.width)])].sort((a, b) => a - b);
  const changePage = (nextPath: string) => {
    setPath(nextPath);
    const next = pages.find(p => p.path === nextPath && p.version === currentVersion) || pages.find(p => p.path === nextPath);
    setVersion(next?.version || currentVersion); setWidth(next?.width || viewportBucket(innerWidth));
  };
  const health = data?.health || initialData?.health;
  const targets = new Map<string, { label: string; count: number }>(); data?.clicks.forEach(p => targets.set(p.selector, { label: p.label, count: (targets.get(p.selector)?.count || 0) + p.count }));
  return <>
    <div className="hm-stats" aria-label="Heatmap diagnostics">
      <div className="sheet"><span>Page views</span><strong>{data ? data.totals.views.toLocaleString() : "—"}</strong></div>
      <div className="sheet"><span>Clicks</span><strong>{data ? data.totals.clicks.toLocaleString() : "—"}</strong></div>
      <div className="sheet"><span>Reached halfway</span><strong>{data ? `${heatReach(data.scroll, 50)}%` : "—"}</strong></div>
      <div className="sheet"><span>Last successful collection</span><strong className="hm-time">{timestamp(health?.last_success)}</strong></div>
    </div>
    <section className="sheet hm-workspace" aria-label="Visitor heatmaps">
      <FieldGroup className="hm-native-filters">
        <Field><FieldLabel htmlFor="hm-page">Page</FieldLabel><select id="hm-page" value={path} onChange={e => changePage(e.target.value)}>{paths.map(p => <option key={p} value={p}>{p === "/" ? "Home" : p}</option>)}</select></Field>
        <Field><FieldLabel htmlFor="hm-layout">Layout</FieldLabel><select id="hm-layout" value={version} onChange={e => setVersion(e.target.value)}>{versions.map(v => <option key={v} value={v}>{v === currentVersion ? "Current design" : `Previous · ${timestamp(pages.find(p => p.path === path && p.version === v)?.last_seen)}`}</option>)}</select></Field>
        <Field><FieldLabel htmlFor="hm-width">Screen size</FieldLabel><select id="hm-width" value={width} onChange={e => setWidth(Number(e.target.value))}>{widths.map(w => <option key={w} value={w}>{w < 768 ? "Mobile" : w < 1024 ? "Tablet" : "Desktop"} · {w}px</option>)}</select></Field>
        <Field><FieldLabel htmlFor="hm-period">Period</FieldLabel><select id="hm-period" value={days} onChange={e => setDays(Number(e.target.value))}>{[1, 7, 30].map(d => <option key={d} value={d}>{d === 1 ? "Today" : `Last ${d} days`}</option>)}</select></Field>
        <Field><FieldLabel htmlFor="hm-view">View</FieldLabel><select id="hm-view" value={view} onChange={e => setView(e.target.value)}><option value="click">Click heatmap</option><option value="scroll">Scroll heatmap</option></select></Field>
        <Button variant="outline" disabled={loading} onClick={() => setRefresh(n => n + 1)}>{loading ? "Updating…" : "Refresh"}</Button>
      </FieldGroup>
      <div className="hm-viewbar"><p className="muted">{new Set(pages.map(p => p.path)).size} discovered {new Set(pages.map(p => p.path)).size === 1 ? "page" : "pages"} · Updates every 30 seconds</p><span className="muted">Updated {timestamp(updated)}</span></div>
      {error && <p className="hm-state" role="alert">{error}</p>}
      {!error && data && data.totals.views === 0 && <p className="hm-state" role="status">No consenting visits match these filters yet. New pages appear automatically after their first accepted visit.</p>}
      {view === "scroll" && data && <div className="hm-depths">{[25, 50, 75, 100].map(percent => <div key={percent}><strong>{heatReach(data.scroll, percent)}%</strong><span>reached {percent}% of the page</span></div>)}</div>}
      <div className="hm-key"><span>{view === "click" ? "Fewer clicks" : "Fewer visitors reached"}</span><i/><span>{view === "click" ? "More clicks" : "More visitors reached"}</span></div>
      {version === currentVersion ? <LivePreview key={`${path}:${width}:${version}`} path={path} width={width} version={version} points={data?.clicks || []} scroll={data?.scroll || []} view={view}/> : <p className="hm-state">This is a previous layout. Its totals and scroll reach are available above. Old click positions are not overlaid on today's design.</p>}
      <p className="hm-footnote">Public preview · Interactions disabled · Positions are approximate for nearby screen sizes. Visit counts are page visits, not unique students.</p>
    </section>
    <div className="hm-details-grid">
      <section className="sheet pad"><h2>Collection health</h2><dl className="hm-health"><div><dt>Accepted batches</dt><dd>{health?.accepted.toLocaleString() || "0"}</dd></div><div><dt>Ingestion failures</dt><dd>{((health?.failures || 0) + (health?.rejected || 0)).toLocaleString()}</dd></div><div><dt>Reported delivery retries</dt><dd>{health?.retries.toLocaleString() || "0"}</dd></div><div><dt>Last failure</dt><dd>{timestamp(health?.last_failure)}</dd></div></dl>{health?.last_error && <p className="muted">{({ consent_unavailable: "Analytics could not start because consent acknowledgement failed.", invalid_batch: "An invalid event batch was rejected.", invalid_request: "An unreadable event request was rejected.", too_large: "An oversized batch was rejected.", collection_unavailable: "A batch could not be stored." } as Record<string, string>)[health.last_error] || health.last_error}</p>}<p className="muted">Consent and browser privacy opt-outs are respected. Requests blocked before reaching the server cannot appear in these diagnostics. Aggregate data is retained for 30 days.</p></section>
      <section className="sheet pad"><h2>Clicked controls</h2>{targets.size ? <ul className="hm-targets">{[...targets].sort((a, b) => b[1].count - a[1].count).slice(0, 10).map(([key, target]) => <li key={key}><span>{target.label}</span><strong>{target.count.toLocaleString()}</strong></li>)}</ul> : <p className="muted">Control counts will appear after the first clicks.</p>}</section>
    </div>
    <section className="sheet pad space-top" aria-labelledby="campaign-summary-title"><h2 id="campaign-summary-title">Campaign visits</h2><p className="muted small">All tracked public pages in the selected period. Counts are consenting page visits, not unique students. Page, layout and screen-size filters above do not apply to this summary.</p>{data?.campaignsAvailable===false?<p role="status">Campaign summaries are unavailable. Existing heatmaps are unaffected.</p>:data?.campaigns?.length?<div className="table-wrap"><table className="data stack"><thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th>Visits</th></tr></thead><tbody>{data.campaigns.map(row=><tr key={JSON.stringify([row.source,row.medium,row.campaign])}><td data-label="Source">{row.source}</td><td data-label="Medium">{row.medium}</td><td data-label="Campaign">{row.campaign||"Not specified"}</td><td data-label="Visits">{row.visits.toLocaleString()}</td></tr>)}</tbody></table></div>:<p>No campaign visits in this period. Links can use utm_source, utm_medium and utm_campaign; visits are counted only after analytics is allowed.</p>}</section>
  </>;
}
