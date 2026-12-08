"use client";
import { useEffect } from "react";
import { HEATMAP_VERSION, safeSelector } from "@/lib/first-party-heatmaps";

export default function HeatmapPreview() {
  useEffect(() => {
    if (window.parent === window) return;
    let selectors: string[] = [], frame = 0;
    const send = () => {
      frame = 0;
      const anchors: Record<string, { x: number; y: number; width: number; height: number }> = {};
      for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height) anchors[selector] = { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
      }
      parent.postMessage({ type: "heatmap-preview", version: HEATMAP_VERSION, height: Math.min(100000, document.documentElement.scrollHeight), anchors }, location.origin);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(send); };
    const receive = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== location.origin || event.data?.type !== "heatmap-anchors") return;
      selectors = Array.isArray(event.data.selectors) ? event.data.selectors.filter(safeSelector).slice(0, 500) : [];
      schedule();
    };
    const resize = new ResizeObserver(schedule); resize.observe(document.body);
    window.addEventListener("message", receive);
    document.fonts.ready.then(schedule);
    send();
    return () => { resize.disconnect(); window.removeEventListener("message", receive); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
