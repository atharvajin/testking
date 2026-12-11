import type { CaptureResult, PostHogConfig } from "posthog-js";

export const ANALYTICS_CONSENT_KEY = "ilovemocks:analytics-consent:v1";
export const ANALYTICS_CONSENT_EVENT = "ilovemocks:analytics-consent";
export type AnalyticsConsent = "accepted" | "declined" | null;

// The free project uses three URL rules: home, exam catalogue, and mock instructions.
export function analyticsPage(path: string): boolean {
  return /^\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*-mock-test$/.test(path) || path === "/" || path === "/exams" || /^\/(exams|tests)\/[a-z0-9-]{1,80}$/.test(path);
}

export function browserPrivacyOptOut(browser: { doNotTrack?: string | null; globalPrivacyControl?: boolean }): boolean {
  return browser.doNotTrack === "1" || browser.globalPrivacyControl === true;
}

export function analyticsHost(host: string | undefined): string {
  return host === "https://eu.i.posthog.com" ? host : "https://us.i.posthog.com";
}

export function analyticsProjectUrl(projectId: string | undefined, host: string | undefined): string | null {
  if (!projectId || !/^\d+$/.test(projectId)) return null;
  return `${analyticsHost(host) === "https://eu.i.posthog.com" ? "https://eu.posthog.com" : "https://us.posthog.com"}/project/${projectId}/heatmaps`;
}

export function filterAnalyticsEvent(event: CaptureResult, currentPath: string, origin: string): CaptureResult | null {
  if (!["$pageview", "$pageleave", "$autocapture", "$$heatmap"].includes(event.event)) return null;
  try {
    let url = new URL(String(event.properties.$current_url || origin + currentPath));
    const properties: CaptureResult["properties"] = { ...event.properties, $geoip_disable: true };
    const previousPath=typeof properties.$prev_pageview_pathname === "string" && analyticsPage(properties.$prev_pageview_pathname) ? properties.$prev_pageview_pathname : null;
    let eventName=event.event;
    // SPA navigation carries the previous page's scroll depth on the next pageview.
    // Attribute a public exit without sending the private destination page.
    if(eventName==="$pageview" && url.origin===origin && !analyticsPage(url.pathname) && previousPath){
      eventName="$pageleave";url=new URL(origin+previousPath);delete properties.$title;
    }
    if (event.event === "$$heatmap") {
      const data = event.properties.$heatmap_data;
      if (!data || typeof data !== "object" || Array.isArray(data)) return null;
      const clean: Record<string, unknown[]> = {};
      for (const [page, points] of Object.entries(data)) {
        try {
          const heatmapUrl = new URL(page);
          if (heatmapUrl.origin !== origin || !analyticsPage(heatmapUrl.pathname) || !Array.isArray(points)) continue;
          const pageKey = heatmapUrl.origin + heatmapUrl.pathname;
          clean[pageKey] = [...(clean[pageKey] || []), ...points];
        } catch { /* Unknown buffer keys are discarded. */ }
      }
      if (!Object.keys(clean).length) return null;
      properties.$heatmap_data = clean;
      // Public clicks may finish flushing after navigation to an excluded page.
      url = new URL(Object.keys(clean)[0]);
    }
    if (url.origin !== origin || !analyticsPage(url.pathname)) return null;
    properties.$current_url = url.origin + url.pathname;
    properties.$pathname = url.pathname;
    for (const key of Object.keys(properties)) {
      if (key.startsWith("$initial_") || /referr|utm_|gclid|fbclid/i.test(key) || ["email", "name", "$set", "$set_once", "$ip"].includes(key)
        || (/url|pathname/i.test(key) && !["$current_url", "$pathname"].includes(key))) delete properties[key];
      if(key.startsWith("$prev_pageview_")&&!previousPath)delete properties[key];
    }
    if(previousPath)properties.$prev_pageview_pathname=previousPath;
    const safe = { ...event, event:eventName, properties };
    delete safe.$set;
    delete safe.$set_once;
    return safe;
  } catch { return null; }
}

export function posthogOptions(host: string, beforeSend: NonNullable<PostHogConfig["before_send"]>): Partial<PostHogConfig> {
  return {
    api_host: analyticsHost(host),
    ui_host: analyticsHost(host) === "https://eu.i.posthog.com" ? "https://eu.posthog.com" : "https://us.posthog.com",
    defaults: "2026-08-30",
    persistence: "memory",
    person_profiles: "never",
    capture_pageview: "history_change",
    capture_pageleave: "if_capture_pageview",
    capture_heatmaps: true,
    autocapture: {
      dom_event_allowlist: ["click"],
      url_allowlist: [/^https?:\/\/[^/]+\/(?:exams(?:\/[a-z0-9-]{1,80})?|tests\/[a-z0-9-]{1,80})?(?:[?#].*)?$/],
      css_selector_ignorelist: ["input", "textarea", "select", "[contenteditable]", "form", "dialog", "[data-heatmap-private]", ".ph-no-capture", ".ph-no-autocapture", "[data-ph-no-autocapture]"],
      capture_copied_text: false,
    },
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_web_experiments: true,
    advanced_disable_feature_flags: true,
    capture_exceptions: false,
    capture_performance: false,
    capture_dead_clicks: false,
    rageclick: false,
    save_campaign_params: false,
    save_referrer: false,
    respect_dnt: true,
    before_send: beforeSend,
  };
}


