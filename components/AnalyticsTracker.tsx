"use client";
import { useEffect,useState } from "react";
import { usePathname } from "next/navigation";
import { getSessionId, getScreenSize } from "@/lib/session";
import {ANALYTICS_CONSENT_KEY,ANALYTICS_CONSENT_EVENT,analyticsPage,browserPrivacyOptOut} from "@/lib/site-analytics";

export default function AnalyticsTracker({authenticated=false}:{authenticated?:boolean}) {
  const pathname = usePathname();
  const [allowed,setAllowed]=useState(false);
  useEffect(()=>{const sync=()=>{try{setAllowed(localStorage.getItem(ANALYTICS_CONSENT_KEY)==="accepted"&&!browserPrivacyOptOut(navigator));}catch{setAllowed(false);}};sync();window.addEventListener(ANALYTICS_CONSENT_EVENT,sync);window.addEventListener("storage",sync);return()=>{window.removeEventListener(ANALYTICS_CONSENT_EVENT,sync);window.removeEventListener("storage",sync);};},[]);
  useEffect(() => {
    if(!authenticated||!allowed||!analyticsPage(pathname))return;
    const enteredAt = Date.now();
    const { width, height } = getScreenSize();
    const metadata = {
      sessionId: getSessionId(), path: pathname,
      screenWidth: width, screenHeight: height,
    };
    void fetch("/api/analytics/page-view", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...metadata, dropped: false }), keepalive: true,
    }).catch(() => {});

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const body = JSON.stringify({ ...metadata, timeOnPageMs: Date.now() - enteredAt, dropped: true });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics/page-view", new Blob([body], { type: "application/json" }));
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") finish(); };
    window.addEventListener("pagehide", finish);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      finish();
      window.removeEventListener("pagehide", finish);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname,authenticated,allowed]);
  return null;
}
