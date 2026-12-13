"use client";
import { useEffect, useState } from "react";
import { browserPrivacyOptOut, type AnalyticsConsent, ANALYTICS_CONSENT_EVENT } from "@/lib/site-analytics";
import { readAnalyticsConsent, chooseAnalyticsConsent } from "@/components/SiteAnalytics";

export default function AnalyticsPreferences({ configured = true }: { configured?: boolean }) {
  const [privacy, setPrivacy] = useState<boolean | null>(null);
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  useEffect(() => {
    setPrivacy(browserPrivacyOptOut(navigator));
    const sync = () => setConsent(readAnalyticsConsent());
    sync();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, sync);
  }, []);
  return <section className="sheet analytics-preferences" data-ph-no-capture>
    <h2>This browser’s heatmap status</h2>
    <p role="status">{privacy === null ? "Checking browser preferences…" : privacy ? "Not recording: this browser sends Do Not Track or Global Privacy Control." : !configured ? "Collection is unavailable." : consent === "accepted" ? "Analytics allowed on eligible public pages. Admin, sign-in, notebook, results and active exams are excluded." : consent === "declined" ? "Not recording: you declined optional analytics." : "Not recording: waiting for your analytics choice."}</p>
    <p>Browser privacy opt-outs are respected. Allowing analytics does not override them. Click and scroll events go to ILoveMocks storage; optional loading-performance values go to operational hosting logs. Network blockers may prevent delivery, so an allowed setting does not prove collection succeeded.</p>
    <div className="cta-row"><button className="btn btn-pen btn-sm" disabled={privacy !== false || !configured} onClick={() => { chooseAnalyticsConsent("accepted"); setConsent("accepted"); }}>Allow optional analytics</button><button className="btn btn-ghost btn-sm" onClick={() => { chooseAnalyticsConsent("declined"); setConsent("declined"); }}>Decline analytics</button></div>
  </section>;
}
