"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
export default function ErrorPage({error}:{error:Error & {digest?:string};reset:()=>void}) {
  const [offline,setOffline]=useState(false);
  useEffect(()=>{const sync=()=>setOffline(!navigator.onLine);sync();window.addEventListener('online',sync);window.addEventListener('offline',sync);return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync);};},[]);
  const reference=error.digest&&/^[a-zA-Z0-9_-]{1,80}$/.test(error.digest)?error.digest:null;
  return <div className="wrap page"><div className="empty">
    <h1 style={{fontSize:'2rem'}}>{offline?'You’re offline':'We couldn’t load this page'}</h1>
    <p className="space-top" role="alert">{offline?'Reconnect to the internet, then try again.':'Please try again. If the problem continues, contact support with the reference below.'} Confirmed saves are kept; unsynced exam changes may still be on this device.</p>
    {reference&&<p className="small">Support reference: <code>{reference}</code></p>}
    <div className="cta-row space-top"><button className="btn btn-pen" onClick={()=>window.location.reload()}>Try again</button><a className="btn btn-ghost" href={'mailto:support@ilovemocks.in'+(reference?'?subject='+encodeURIComponent('Page error '+reference):'')}>Contact support</a><Link href="/login">Sign in again</Link></div>
  </div></div>;
}
