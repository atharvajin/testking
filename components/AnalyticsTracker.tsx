"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getSessionId, getScreenSize } from "@/lib/session";

export default function AnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const enteredAt = Date.now();
    const { width, height } = getScreenSize();
    const metadata = {
      sessionId: getSessionId(), path: pathname,
      referrer: document.referrer, userAgent: navigator.userAgent,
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
  }, [pathname]);
  return null;
}
