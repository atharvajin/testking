"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getSessionId } from "@/lib/session";
import { heatmapDevice, heatmapPath, heatmapPoint, type HeatmapPoint } from "@/lib/heatmap";

export default function HeatmapTracker() {
  const pathname=usePathname();
  useEffect(()=>{
    if(!heatmapPath(pathname) || navigator.doNotTrack==="1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl) return;
    let points:HeatmapPoint[]=[],recorded=0;
    let device=heatmapDevice(window.innerWidth);
    const flush=()=>{
      if(!points.length)return;
      const body=JSON.stringify({sessionId:getSessionId(),path:pathname,device,points});
      points=[];
      // Telemetry is best effort; retrying a batch could inflate click counts.
      if(navigator.sendBeacon)navigator.sendBeacon("/api/analytics/heatmap",new Blob([body],{type:"application/json"}));
      else void fetch("/api/analytics/heatmap",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true}).catch(()=>{});
    };
    const click=(event:MouseEvent)=>{
      if(!event.isTrusted || recorded>=100 || !(event.target instanceof Element) || event.target.closest("input,textarea,select,[contenteditable],form,dialog,[data-heatmap-private]"))return;
      const nextDevice=heatmapDevice(window.innerWidth);
      if(nextDevice!==device){flush();device=nextDevice;}
      const point=heatmapPoint(event.pageX,event.pageY,document.documentElement.clientWidth,Math.max(document.documentElement.scrollHeight,window.innerHeight));
      if(point){points.push(point);recorded++;if(points.length===25)flush();}
    };
    const hide=()=>{if(document.visibilityState==="hidden")flush();};
    document.addEventListener("click",click,{passive:true});
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",flush);
    const timer=setInterval(flush,10000);
    return ()=>{document.removeEventListener("click",click);document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",flush);clearInterval(timer);flush();};
  },[pathname]);
  return null;
}
