import "server-only";
import { diagnosticFailure } from "@/lib/diagnostics";
function operation(input: RequestInfo | URL) {
  try {
    const path=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url).pathname;
    const match=path.match(/^\/(rest|auth)\/v1\/(?:rpc\/)?([a-z_]+)$/);
    return match?`${match[1]}.${match[2]}`:'backend.other';
  } catch { return 'backend.other'; }
}
export async function diagnosticFetch(input: RequestInfo | URL, init?: RequestInit) {
  const started=performance.now();
  try {
    const response=await fetch(input,init);
    const durationMs=Math.round(performance.now()-started);
    if (!response.ok || durationMs>=1000) console.warn(JSON.stringify({event:'backend_request',operation:operation(input),status:response.status,durationMs,outcome:response.ok?'slow':'failed'}));
    return response;
  } catch(error) {
    const failure=diagnosticFailure(error);
    const log=failure.kind==='cancelled'?console.info:console.error;
    log(JSON.stringify({event:'backend_request',operation:operation(input),durationMs:Math.round(performance.now()-started),outcome:failure.kind==='cancelled'?'cancelled':'failed',...failure}));
    throw error;
  }
}
