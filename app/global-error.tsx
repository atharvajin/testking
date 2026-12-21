"use client";
// Self-contained fallback: the shared layout or its data may have failed.
export default function GlobalError({error}:{error:Error & {digest?:string};reset:()=>void}) {
  const reference=error.digest&&/^[a-zA-Z0-9_-]{1,80}$/.test(error.digest)?error.digest:null;
  return <html lang="en-IN"><body style={{margin:0,fontFamily:'system-ui,sans-serif',background:'#f6f7fb',color:'#17233e'}}>
    <main style={{maxWidth:640,margin:'10vh auto',padding:24}}><h1>We couldn’t open the website</h1><p>Please try again. If the problem continues, contact support.</p>
      {reference&&<p>Support reference: <code>{reference}</code></p>}
      <button onClick={()=>window.location.reload()} style={{padding:'12px 18px',borderRadius:8,border:0,background:'#6346ff',color:'white',cursor:'pointer'}}>Try again</button>{' '}<a href="mailto:support@ilovemocks.in">Contact support</a>
    </main>
  </body></html>;
}
