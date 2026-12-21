"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ANALYTICS_CONSENT_KEY, ANALYTICS_CONSENT_EVENT, analyticsPage, browserPrivacyOptOut, type AnalyticsConsent } from "@/lib/site-analytics";

let consentSync: Promise<boolean> | null = null;

let memoryConsent: AnalyticsConsent = null;

export function readAnalyticsConsent(): AnalyticsConsent {
  try {
    const value = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (value === "accepted" || value === "declined") return value;
    // Keep previous refusals; expanded collection requires fresh acceptance.
    return ["ilovemocks:analytics-consent:v1", "ilovemocks:analytics-consent:v2"].some(key=>localStorage.getItem(key) === "declined") ? "declined" : null;
  }
  catch { return memoryConsent; }
}

export function chooseAnalyticsConsent(value: Exclude<AnalyticsConsent, null>) {
  memoryConsent = value;
  try { localStorage.setItem(ANALYTICS_CONSENT_KEY, value); } catch { /* The choice still applies to this page. */ }
  consentSync = syncConsent(value);
  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: value }));
}

async function syncConsent(value: Exclude<AnalyticsConsent, null>) {
  try {
    if (value === "accepted") {
      const status = await fetch("/api/consent", { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(8000) });
      if (status.ok && (await status.json()).granted === true) return true;
    }
    const response = await fetch('/api/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ granted: value === 'accepted' }), credentials: 'same-origin', signal: AbortSignal.timeout(12000) });
    return response.ok && (await response.json()).granted === true;
  } catch { return false; }
}

export default function SiteAnalytics() {
  const path = usePathname();
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [ready, setReady] = useState(false);
  const [optedOut, setOptedOut] = useState(true);



  useEffect(() => {
    setConsent(readAnalyticsConsent());
    setOptedOut(browserPrivacyOptOut(navigator));
    setReady(true);
    const sync = (event: Event) => setConsent(event instanceof CustomEvent ? event.detail : readAnalyticsConsent());
    window.addEventListener(ANALYTICS_CONSENT_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(ANALYTICS_CONSENT_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);

  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const allowed = () => readAnalyticsConsent() === "accepted" && !browserPrivacyOptOut(navigator) && window.self === window.top;
    if (ready && analyticsPage(path) && consent === "accepted" && !optedOut && window.self === window.top) {
      const start = () => {
        attempts++;
        consentSync ??= syncConsent("accepted");
        void consentSync.then(async ok => {
          if (!ok) consentSync = null;
          if (disposed || !allowed()) return;
          if (ok) {
            const { startHeatmapCollector } = await import("@/lib/heatmap-collector");
            if (!disposed && allowed()) stop = startHeatmapCollector(path, allowed);
          }
          else if (attempts < 3) retry = setTimeout(start, 3000 * attempts);
        }).catch(() => {
          if (!disposed && allowed() && attempts < 3) retry = setTimeout(start, 3000 * attempts);
        });
      };
      start();
    }
    return () => { disposed = true; clearTimeout(retry); stop?.(); };
  }, [path, consent, ready, optedOut]);
  if (!ready || !analyticsPage(path) || optedOut || consent !== null || window.self !== window.top) return null;
  return <aside className="analytics-consent" aria-label="Optional analytics" data-ph-no-capture>
    <div><b>Optional analytics</b><p>Click, scroll, campaign and loading-performance summaries help us improve practice pages. We exclude answers, form values and session recordings. <Link href="/analytics-preferences">Privacy choices</Link></p></div>
    <div className="analytics-consent-actions"><button onClick={() => chooseAnalyticsConsent("declined")}>No thanks</button><button onClick={() => chooseAnalyticsConsent("accepted")}>Allow analytics</button></div>
  </aside>;
}

