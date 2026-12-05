import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isGuest } from "@/lib/guest-access";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

const PROTECTED = ["/dashboard", "/planner", "/exam", "/results", "/notebook", "/admin", "/analysis", "/leaderboard", "/personalized-mock"];

const STUDENT_ONLY = ["/dashboard", "/exams", "/planner", "/notebook", "/results", "/analysis", "/leaderboard", "/exam", "/tests", "/personalized-mock", "/incorrect-questions"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: async () => request.cookies.getAll(),
        setAll: async (cookiesToSet: CookieToSet[]) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("is_banned, is_admin").eq("id", user.id).maybeSingle();
    if (profile?.is_banned) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "?blocked=1";
      const redirected = NextResponse.redirect(url);
      response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
      return redirected;
    }
    if (profile?.is_admin) {
      // Admins get the admin console only.
      if (STUDENT_ONLY.some((p) => path === p || path.startsWith(p + "/"))) {
        const url = request.nextUrl.clone();
        url.pathname = "/admin";
        url.search = "";
        const redirected = NextResponse.redirect(url);
        response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
        return redirected;
      }
    } else if (path === "/admin" || path.startsWith("/admin/")) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      const redirected = NextResponse.redirect(url);
      response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
      return redirected;
    }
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

  return response;
}
