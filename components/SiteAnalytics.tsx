"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { PostHog } from "posthog-js";
import { ANALYTICS_CONSENT_KEY, ANALYTICS_CONSENT_EVENT, analyticsPage, browserPrivacyOptOut, posthogOptions, filterAnalyticsEvent, type AnalyticsConsent } from "@/lib/site-analytics";

let client: PostHog | null = null;
let initializing: Promise<PostHog | null> | null = null;
let memoryConsent: AnalyticsConsent = null;

export function readAnalyticsConsent(): AnalyticsConsent {
  try { const value = localStorage.getItem(ANALYTICS_CONSENT_KEY); return value === "accepted" || value === "declined" ? value : null; }
  catch { return memoryConsent; }
}

export function chooseAnalyticsConsent(value: Exclude<AnalyticsConsent, null>) {
  memoryConsent = value;
  try { localStorage.setItem(ANALYTICS_CONSENT_KEY, value); } catch { /* The choice still applies to this page. */ }
  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: value }));
  // Keep a durable record for signed-in accounts; anonymous visitors stay local-only.
  void fetch("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ granted: value === "accepted" }), credentials: "same-origin" }).catch(() => {});
}

export default function SiteAnalytics() {
  const path = usePathname();
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [ready, setReady] = useState(false);
  const [optedOut, setOptedOut] = useState(true);
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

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
    const allowed = ready && !!key && analyticsPage(path) && consent === "accepted" && !optedOut;
    if (!allowed) {
      client?.opt_out_capturing();
      client?.set_config({ autocapture: false, capture_heatmaps: false, capture_pageview: false, capture_pageleave: false });
      return;
    }
    if (!initializing) initializing = import("posthog-js").then(({ default: posthog }) => {
      if (!analyticsPage(window.location.pathname) || browserPrivacyOptOut(navigator) || readAnalyticsConsent() !== "accepted") { initializing = null; return null; }
      const options = posthogOptions(host, event => browserPrivacyOptOut(navigator) || readAnalyticsConsent() !== "accepted" ? null : filterAnalyticsEvent(event, window.location.pathname, window.location.origin));
      posthog.init(key!, options);
      client = posthog;
      return posthog;
    }).catch(error => { initializing = null; throw error; });
    void initializing.then(posthog => {
      if (!posthog || disposed || !analyticsPage(window.location.pathname) || browserPrivacyOptOut(navigator) || readAnalyticsConsent() !== "accepted") return;
      const options = posthogOptions(host, event => browserPrivacyOptOut(navigator) || readAnalyticsConsent() !== "accepted" ? null : filterAnalyticsEvent(event, window.location.pathname, window.location.origin));
      const wasDisabled = posthog.has_opted_out_capturing();
      posthog.set_config(options);
      posthog.opt_in_capturing({ captureEventName: false });
      if (wasDisabled) posthog.capture("$pageview");
    }).catch(error => { console.warn("Heatmap analytics could not start", error); });
    return () => { disposed = true; };
  }, [path, consent, ready, optedOut, key, host]);

  if (!ready || !key || !analyticsPage(path) || optedOut || consent !== null) return null;
  return <aside className="analytics-consent" aria-label="Optional analytics" data-ph-no-capture>
    <div><b>Help improve ILoveMocks?</b><p>Allow optional click and scroll analytics on public pages. No exam answers, form values or session recordings are collected. <Link href="/analytics-preferences">Your choices</Link></p></div>
    <div className="cta-row"><button className="btn btn-pen btn-sm" onClick={() => chooseAnalyticsConsent("accepted")}>Allow analytics</button><button className="btn btn-ghost btn-sm" onClick={() => chooseAnalyticsConsent("declined")}>No thanks</button></div>
  </aside>;
}

