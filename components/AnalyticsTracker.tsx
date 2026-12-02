"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { getSessionId, getScreenSize } from "@/lib/session";
import { logPageView } from "@/lib/actions";

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const sessionId = getSessionId();
  const { width, height } = getScreenSize();
  const [enterTime, setEnterTime] = useState<number>(0);
  const isClient = typeof window !== "undefined";
  const referrerRef = useRef<string>(isClient ? document.referrer || "" : "");
  const userAgentRef = useRef<string>(
    isClient ? (typeof navigator !== "undefined" ? navigator.userAgent : "") : "",
  );

  // Track page enter
  useEffect(() => {
    setEnterTime(Date.now());
  }, [pathname]);

  // Track page exit / time on page
  useEffect(() => {
    if (!isClient) return;
    const handleBeforeUnload = () => {
      const timeOnPage = Date.now() - enterTime;
      const body = JSON.stringify({
        sessionId,
        path: pathname,
        referrer: referrerRef.current,
        userAgent: userAgentRef.current,
        screenWidth: width,
        screenHeight: height,
        timeOnPageMs: timeOnPage,
        dropped: true,
      });
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon("/api/analytics/page-view", body);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        const timeOnPage = Date.now() - enterTime;
        const body = JSON.stringify({
          sessionId,
          path: pathname,
          referrer: referrerRef.current,
          userAgent: userAgentRef.current,
          screenWidth: width,
          screenHeight: height,
          timeOnPageMs: timeOnPage,
          dropped: true,
        });
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          navigator.sendBeacon("/api/analytics/page-view", body);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname, sessionId, enterTime, width, height, isClient]);

  // On route change, log the previous page view
  useEffect(() => {
    if (!isClient) return;
    const timeOnPage = Date.now() - enterTime;
    void logPageView({
      sessionId,
      path: pathname,
      referrer: referrerRef.current || undefined,
      userAgent: userAgentRef.current || undefined,
      screenWidth: width,
      screenHeight: height,
      timeOnPageMs: timeOnPage > 0 ? timeOnPage : undefined,
      dropped: false,
    });
  }, [pathname, sessionId, enterTime, width, height, isClient]);

  return null;
}
