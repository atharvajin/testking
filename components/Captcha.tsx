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
    let disposed=false,id:string|undefined;
    if(!loader)loader=new Promise<void>((resolve,reject)=>{
      if(window.turnstile){resolve();return;}
      const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async=true;script.nonce=document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce||"";
      script.onload=()=>resolve();script.onerror=()=>{loader=null;reject(new Error("Verification unavailable"));};document.head.appendChild(script);
    });
    void loader.then(()=>{if(!disposed&&box.current&&window.turnstile)id=window.turnstile.render(box.current,{sitekey,theme:"auto",callback:(token:string)=>callback.current(token),"expired-callback":()=>callback.current(""),"error-callback":()=>{callback.current("");setFailed(true);}});}).catch(()=>{if(!disposed)setFailed(true);});
    return()=>{disposed=true;if(id)window.turnstile?.remove(id);};
  },[]);
  if(!TURNSTILE_SITE_KEY)return null;
  return <div className="field" data-ph-no-capture><div ref={box}/>{failed&&<p role="alert">Verification could not load. Refresh this page to try again.</p>}</div>;
}
