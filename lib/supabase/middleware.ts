import { diagnosticFetch } from "@/lib/backend-diagnostics";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isGuest } from "@/lib/guest-access";
import { analyticsPage } from "@/lib/site-analytics";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

const PROTECTED = ["/account", "/dashboard", "/planner", "/exam", "/results", "/notebook", "/admin", "/analysis", "/leaderboard", "/personalized-mock"];

export async function updateSession(request: NextRequest,forwarded:Headers=new Headers(request.headers)) {
  let response = NextResponse.next({ request:{headers:forwarded} });
  // Public telemetry checks consent in its handler. The search index contains
  // only public catalogue entries, so it also needs no account lookup.
  if (["/api/analytics/heatmap", "/api/diagnostics/vitals"].includes(request.nextUrl.pathname) || request.nextUrl.pathname === "/api/auth/login" || (["/api/consent", "/api/search"].includes(request.nextUrl.pathname) && request.method === "GET")) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions:{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"},
      auth:{flowType:"pkce"},
      global:{fetch:(input:RequestInfo|URL,init?:RequestInit)=>diagnosticFetch(input,{...init,signal:init?.signal??AbortSignal.timeout(10000)})},
      cookies: {
        getAll: async () => request.cookies.getAll(),
        setAll: async (cookiesToSet: CookieToSet[]) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          forwarded.set("cookie",request.headers.get("cookie")||"");
          response = NextResponse.next({ request:{headers:forwarded} });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name,value,{...options,httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"})
          );
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? { id: data.claims.sub, email: data.claims.email, is_anonymous: data.claims.is_anonymous === true } : null;

  const path = request.nextUrl.pathname;
  const preview = request.nextUrl.searchParams.get("_heatmap_preview") === "1";
  let previewAllowed = false;
  // Admin pages enforce their live profile/MFA check in requireAdminPage.
  // Keep session verification/refresh here, but avoid a second profile round-trip.
  // Preview requests remain a separate middleware authorization boundary.
  if (user && preview) {
    const { data: profile } = await supabase.from("profiles").select("is_banned, is_admin").eq("id", user.id).maybeSingle();
    if (profile?.is_admin && !profile.is_banned && analyticsPage(path)) {
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      previewAllowed = !assurance.error && assurance.data.currentLevel === "aal2";
    }
  }
  if (preview) {
    if (!previewAllowed) return NextResponse.json({ error: "Admin preview access required" }, { status: 403 });
    forwarded.set("x-heatmap-preview", "1");
    const next = NextResponse.next({ request: { headers: forwarded } });
    response.cookies.getAll().forEach(cookie => next.cookies.set(cookie));
    return next;
  }
  if (!user && PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    const redirected = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirected.cookies.set(cookie));
    return redirected;
  }
  if (user && isGuest(user) && ["/dashboard", "/planner", "/notebook", "/personalized-mock", "/leaderboard", "/incorrect-questions"].some(p => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/guest-signup";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    const redirected = NextResponse.redirect(url);
    response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
    return redirected;
  }

  for(const cookie of request.cookies.getAll()){
    if(/^sb-[a-z0-9]+-auth-token(?:-code-verifier)?(?:\.\d+)?$/.test(cookie.name)&&!response.cookies.has(cookie.name))
      response.cookies.set(cookie.name,cookie.value,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:7*86400});
  }
  return response;
}
