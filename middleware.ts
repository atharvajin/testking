import { NextResponse, type NextRequest } from "next/server";
import { isPrivatePath } from "@/lib/public-routes";
import { updateSession } from "@/lib/supabase/middleware";
import { contentSecurityPolicy,mutationIsSameOrigin } from "@/lib/security/csp";

export async function middleware(request: NextRequest) {
  if(!["GET","HEAD","OPTIONS"].includes(request.method)&&!mutationIsSameOrigin(request.headers.get("origin"),request.url,request.headers.get("sec-fetch-site")))
    return NextResponse.json({error:"Request origin is not allowed."},{status:403,headers:{"Cache-Control":"no-store"}});
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const csp=contentSecurityPolicy(nonce,request.nextUrl.pathname,process.env.NODE_ENV!=="production",process.env.NEXT_PUBLIC_POSTHOG_HOST==="https://eu.i.posthog.com");
  const forwarded=new Headers(request.headers);
  forwarded.set("x-heatmap-preview", "0");
  forwarded.set("x-nonce",nonce);forwarded.set("Content-Security-Policy",csp);
  const response=await updateSession(request,forwarded);
  response.headers.set("Content-Security-Policy",csp);
  response.headers.set("Cache-Control","private, no-store");
  if (process.env.VERCEL_ENV === "preview" || isPrivatePath(request.nextUrl.pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|social-preview(?:/|$)|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|ttf|otf)$).*)"],
};
