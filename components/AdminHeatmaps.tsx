"use client";
import { useEffect, useRef, useState } from "react";
import { browserPrivacyOptOut } from "@/lib/site-analytics";
import { scrollReach, type ClickPoint, type HeatmapData, type HeatmapPage } from "@/lib/heatmap-view";

function ClickOverlay({points,width,height}:{points:ClickPoint[];width:number;height:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas?.getContext("2d",{willReadFrequently:true});
    if(!canvas||!ctx)return;
    const scale=Math.min(1,1000/width,8000/height);
    canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
    const max=Math.max(1,...points.map(p=>p.count));
    for(const p of points){
      const x=p.x*canvas.width,y=p.y*scale,r=Math.max(10,30*scale);
      if(y>canvas.height)continue;
      const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
      gradient.addColorStop(0,`rgba(0,0,0,${.25+.65*Math.sqrt(p.count/max)})`);gradient.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
    for(let i=0;i<pixels.data.length;i+=4){const heat=pixels.data[i+3]/255;pixels.data[i]=Math.round(Math.min(1,heat*2)*255);pixels.data[i+1]=Math.round(Math.max(0,1-Math.abs(heat-.45)*2)*220);pixels.data[i+2]=Math.round(Math.max(0,1-heat*3)*255);pixels.data[i+3]=Math.round(heat*220);}
    ctx.putImageData(pixels,0,0);
  },[points,width,height]);
  return <canvas ref={ref} className="hm-overlay" aria-label="Click density: warm colours indicate more clicks" role="img"/>;
}
const messages:Record<string,string>={missing:"Heatmap data is not connected yet.",access:"The heatmap connection needs attention.",unavailable:"Heatmap data is temporarily unavailable. Try refreshing.",invalid:"Choose an available page and screen size."};
export default function AdminHeatmaps({pages,initialError,collection}:{pages:HeatmapPage[];initialError?:string;collection:string}) {
  const [pageId,setPageId]=useState(pages[0]?.id||"");
  const page=pages.find(p=>p.id===pageId);
  const [width,setWidth]=useState(()=>pages[0]?.widths.reduce((best,n)=>Math.abs(n-1280)<Math.abs(best-1280)?n:best,pages[0]?.widths[0]||1280)||1280);
  const [days,setDays]=useState(7),[view,setView]=useState<"click"|"scroll">("click");
  const [received,setData]=useState<(HeatmapData&{checkedAt:string;selection:string})|null>(null);
  const [error,setError]=useState(initialError||""),[loading,setLoading]=useState(false),[refresh,setRefresh]=useState(0);
  const [privacy,setPrivacy]=useState<boolean|null>(null);
  const [image,setImage]=useState<{key:string;width:number;height:number}|null>(null),[imageError,setImageError]=useState("");
  const selection=new URLSearchParams({page:pageId,width:String(width),days:String(days)}).toString(),imageKey=`${pageId}:${width}`;
  const data=received?.selection===selection?received:null;
  useEffect(()=>{setPrivacy(browserPrivacyOptOut(navigator));},[]);
  useEffect(()=>{
    if(!pageId||!page?.widths.includes(width))return;
    const controller=new AbortController();setLoading(true);setError("");
    void fetch(`/api/admin/heatmaps?${selection}`,{signal:controller.signal,cache:"no-store"}).then(async response=>{if(!response.ok){const body=await response.json();throw new Error(body.error);}return response.json();}).then(body=>{if(!controller.signal.aborted)setData({...body,selection,checkedAt:new Date().toISOString()});}).catch(reason=>{if(!controller.signal.aborted)setError(messages[reason.message]?reason.message:"unavailable");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[pageId,page,width,selection,refresh]);
  useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==="visible")setRefresh(n=>n+1);},60000);return()=>clearInterval(timer);},[]);
  const currentImage=image?.key===imageKey?image:null;
  const clickCount=data?.clicks.reduce((sum,p)=>sum+p.count,0),exits=data?.scroll.reduce((sum,p)=>sum+p.count,0);
  const isEmpty=data&&(view==="click"?!data.clicks.length:!data.scroll.length);
  return <>
    <div className="hm-stats" aria-label="Heatmap diagnostics">
      <div className="sheet"><span>Collection</span><strong>{collection==="enabled"?"Enabled":collection==="disabled"?"Paused":"Check connection"}</strong></div>
      <div className="sheet"><span>Clicks in this view</span><strong>{data?clickCount?.toLocaleString():"—"}</strong></div>
      <div className="sheet"><span>Tracked page exits</span><strong>{data?exits?.toLocaleString():"—"}</strong></div>
      <div className="sheet"><span>This browser</span><strong>{privacy===null?"Checking…":privacy?"Privacy opt-out":"Admin view excluded"}</strong></div>
    </div>
    <section className="sheet hm-workspace" aria-label="Visitor heatmaps">
      <div className="hm-filters">
        <label>Page<select value={pageId} disabled={!pages.length} onChange={e=>{const next=pages.find(p=>p.id===e.target.value)!;setPageId(next.id);setWidth(next.widths.reduce((best,n)=>Math.abs(n-width)<Math.abs(best-width)?n:best,next.widths[0]||1280));setImageError("");}}>{pages.length?pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>):<option>No pages available</option>}</select></label>
        <label>Screen size<select value={width} disabled={!page?.widths.length} onChange={e=>{setWidth(Number(e.target.value));setImageError("");}}>{page?.widths.map(w=><option key={w} value={w}>{w<768?"Mobile":w<1024?"Tablet":"Desktop"} · {w}px</option>)}</select></label>
        <label>Period<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,7,30,90].map(d=><option key={d} value={d}>Last {d===1?"24 hours":`${d} days`}</option>)}</select></label>
        <button className="btn btn-ghost" disabled={loading} onClick={()=>{setImageError("");setRefresh(n=>n+1);if(initialError||!pages.length||!page?.widths.length)window.location.reload();}}>{loading?"Updating…":"Refresh"}</button>
      </div>
      <div className="hm-viewbar"><div role="group" aria-label="Heatmap type" className="hm-tabs"><button className="btn" aria-pressed={view==="click"} onClick={()=>setView("click")}>Click heatmap</button><button className="btn" aria-pressed={view==="scroll"} onClick={()=>setView("scroll")}>Scroll heatmap</button></div><span className="muted">{data?`Updated ${new Date(data.checkedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`:""}</span></div>
      <div role="status" aria-live="polite">
        {loading&&<p className="hm-state">Loading visitor activity…</p>}
        {error&&<p className="hm-state">{messages[error]||messages.unavailable}</p>}
        {!error&&!loading&&!pages.length&&<p className="hm-state">No page heatmaps are available yet.</p>}
        {!error&&page&&!page.widths.length&&<p className="hm-state">The page preview is still being prepared. Refresh in a few minutes.</p>}
        {isEmpty&&<p className="hm-state">{view==="click"?"No clicks in this period and screen size.":"No scroll data yet for this period and screen size. Scroll maps update after visitors leave the page."}</p>}
      </div>
      {data&&<>
        <div className="hm-key"><span>{view==="click"?"Fewer clicks":"Fewer visitors reached"}</span><i/><span>{view==="click"?"More clicks":"More visitors reached"}</span></div>
        {view==="scroll"&&currentImage&&data.scroll.length>0&&<div className="hm-depths">{[25,50,75,100].map(percent=><div key={percent}><strong>{scrollReach(data.scroll,currentImage.height*percent/100)}%</strong><span> reached {percent}% of the page</span></div>)}</div>}
        {data.truncated&&view==="click"&&<p className="muted">Showing the 5,000 busiest click positions. Narrow the period for more detail.</p>}
        {imageError?<p className="hm-state">The page preview is temporarily unavailable. Refresh to try again.</p>:<div className="hm-preview-scroll"><div className="hm-preview" style={{maxWidth:width}}>
          {/* An authenticated image keeps snapshots private to admins. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={imageKey} src={`/api/admin/heatmaps/image?page=${pageId}&width=${width}`} alt={`Page preview for ${page?.name}`} onLoad={e=>{const img=e.currentTarget;setImage({key:imageKey,width:img.naturalWidth,height:img.naturalHeight});}} onError={()=>setImageError(imageKey)}/>
          {currentImage&&view==="click"&&<ClickOverlay points={data.clicks} width={currentImage.width} height={currentImage.height}/>}
          {currentImage&&view==="scroll"&&data.scroll.length>0&&<div className="hm-scroll-overlay" aria-label="Scroll reach over the page">{Array.from({length:20},(_,i)=>{const reach=scrollReach(data.scroll,currentImage.height*i/20);return <div key={i} style={{background:`hsla(${240-(reach/100)*240},90%,50%,.36)`}} title={`About ${reach}% reached this depth`}/>;})}</div>}
        </div></div>}
        <p className="hm-footnote">{view==="click"?"Click positions are approximate across nearby screen sizes. Fixed header clicks appear at their original screen position.":"Scroll reach percentages are approximate."} Updates every minute while this page is open.</p>
      </>}
    </section>
  </>;
}
