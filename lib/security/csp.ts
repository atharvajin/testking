export function contentSecurityPolicy(nonce:string,path:string,development=false,eu=false):string {
  const publicPreview=/^\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*-mock-test$/.test(path)||path==="/"||path==="/exams"||/^\/(exams|tests)\/[a-z0-9-]{1,80}$/.test(path);
  const provider=eu?"https://eu.posthog.com":"https://us.posthog.com";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development?" 'unsafe-eval'":""} https://challenges.cloudflare.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https://mnsdjtmmljgnhghmawgs.supabase.co https://us.i.posthog.com https://eu.i.posthog.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com https://challenges.cloudflare.com",
    "frame-src 'self' https://challenges.cloudflare.com",
    `frame-ancestors ${publicPreview?`'self' ${provider}`:"'none'"}`,
    "object-src 'none'","base-uri 'self'","form-action 'self'",
    ...(!development?["upgrade-insecure-requests"]:[]),
  ].join("; ")+";";
}
export function mutationIsSameOrigin(origin:string|null,expected:string,fetchSite:string|null):boolean {
  if(fetchSite==="cross-site"||!origin)return false;
  try{return new URL(origin).origin===new URL(expected).origin;}catch{return false;}
}
