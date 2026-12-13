import { NextRequest, NextResponse } from "next/server";
import { validVitals } from "@/lib/vitals";
import { PRIVACY_VERSION } from "@/lib/legal";
import { heatmapNetwork } from "@/lib/heatmap-network";
import { mutationIsSameOrigin } from "@/lib/security/csp";
import { diagnosticRoute } from "@/lib/diagnostics";
const windows=new Map<string,{at:number;count:number}>();
export async function POST(request:NextRequest){
  const reply=(status:number)=>NextResponse.json({ok:status===202},{status,headers:{'Cache-Control':'no-store'}});
  if(!mutationIsSameOrigin(request.headers.get('origin'),request.url,request.headers.get('sec-fetch-site')))return reply(403);
  if(request.cookies.get('ilovemocks_analytics')?.value!=='accepted'||request.cookies.get('ilovemocks_analytics_policy')?.value!==PRIVACY_VERSION||request.headers.get('sec-gpc')==='1'||request.headers.get('dnt')==='1')return reply(403);
  if(Number(request.headers.get('content-length')||0)>1024)return reply(413);
  const key=heatmapNetwork(request.headers),now=Date.now(),prior=windows.get(key),entry=prior&&now-prior.at<60000?prior:{at:now,count:0};
  if(++entry.count>30)return reply(429);
  if(windows.size>=2000&&!windows.has(key))windows.delete(windows.keys().next().value!);
  windows.set(key,entry);
  try{
    const text=await request.text();if(text.length>1024)return reply(413);
    const body:unknown=JSON.parse(text);if(!validVitals(body))return reply(400);
    for(const metric of body.metrics)console.info(JSON.stringify({event:'web_vital',route:diagnosticRoute(body.path),metric:metric.name,value:Math.round(metric.value*1000)/1000}));
    return reply(202);
  }catch{return reply(400);}
}
