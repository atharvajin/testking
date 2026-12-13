"use client";
import { useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { readAnalyticsConsent } from "@/components/SiteAnalytics";
import { analyticsPage, browserPrivacyOptOut } from "@/lib/site-analytics";
export default function PerformanceVitals(){
  const path=usePathname(),initialPath=useRef(path),sent=useRef(new Map<string,number>());
  const report=useCallback((metric:{name:string;value:number})=>{
    const path=initialPath.current;
    if(window.self!==window.top||window.location.pathname!==path||!analyticsPage(path)||readAnalyticsConsent()!=='accepted'||browserPrivacyOptOut(navigator)||!['LCP','INP','CLS','FCP','TTFB'].includes(metric.name))return;
    const value=Math.round(metric.value*1000)/1000;
    if(sent.current.get(metric.name)===value)return;
    sent.current.set(metric.name,value);
    const body=JSON.stringify({path,metrics:[{name:metric.name,value}]});
    // No metric IDs, URL parameters, user identifiers or interaction targets.
    if(!navigator.sendBeacon?.('/api/diagnostics/vitals',new Blob([body],{type:'application/json'})))void fetch('/api/diagnostics/vitals',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
  },[]);
  useReportWebVitals(report);
  return null;
}
