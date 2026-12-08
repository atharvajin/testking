"use client";
import {useEffect,useRef,useState} from "react";
import {TURNSTILE_SITE_KEY} from "@/lib/captcha";
type Turnstile={render:(node:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void};
declare global{interface Window{turnstile?:Turnstile;}}
let loader:Promise<void>|null=null;
export default function Captcha({onToken}:{onToken:(value:string)=>void}){
  const box=useRef<HTMLDivElement>(null),callback=useRef(onToken);callback.current=onToken;
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const sitekey=TURNSTILE_SITE_KEY;if(!sitekey)return;
    let disposed=false,id:string|undefined,size:string|undefined,observer:ResizeObserver|undefined;
    if(!loader)loader=new Promise<void>((resolve,reject)=>{
      if(window.turnstile){resolve();return;}
      const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async=true;script.nonce=document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce||"";
      script.onload=()=>resolve();script.onerror=()=>{loader=null;reject(new Error("Verification unavailable"));};document.head.appendChild(script);
    });
    void loader.then(()=>{
      const render=()=>{
        if(disposed||!box.current||!window.turnstile)return;
        const nextSize=box.current.clientWidth<300?"compact":"flexible";
        if(id&&size===nextSize)return;
        if(id)window.turnstile.remove(id);
        size=nextSize;callback.current("");setFailed(false);
        id=window.turnstile.render(box.current,{sitekey,size,theme:"auto",callback:(token:string)=>{if(!disposed){callback.current(token);setFailed(false);}},"expired-callback":()=>{if(!disposed)callback.current("");},"error-callback":()=>{if(!disposed){callback.current("");setFailed(true);}}});
      };
      render();
      if(!disposed&&box.current){observer=new ResizeObserver(render);observer.observe(box.current);}
    }).catch(()=>{if(!disposed)setFailed(true);});
    return()=>{disposed=true;observer?.disconnect();if(id)window.turnstile?.remove(id);};
  },[]);
  if(!TURNSTILE_SITE_KEY)return null;
  return <div className="field" data-ph-no-capture><div ref={box}/>{failed&&<p role="alert">Verification could not load. Refresh this page to try again.</p>}</div>;
}
