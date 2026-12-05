import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/exam";
import { completeGuestClaim } from "@/lib/guest-claim";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile, error: profileError } = await supabase.from("profiles").select("is_admin, is_banned").eq("id", user.id).maybeSingle();
        if (profileError) return NextResponse.redirect(new URL("/login?confirmation=failed", url.origin));
        if (profile?.is_banned) {
          await supabase.auth.signOut();
          return NextResponse.redirect(new URL("/login?blocked=1", url.origin));
        }
        const next = safeNext(url.searchParams.get("next"));
        if(next==="/reset-password")return NextResponse.redirect(new URL(next,url.origin));
        try {
          const claimed = await completeGuestClaim(supabase);
          return NextResponse.redirect(new URL(claimed ?? (next === "/dashboard" && profile?.is_admin ? "/admin" : next), url.origin));
        } catch { return NextResponse.redirect(new URL("/login?confirmation=failed", url.origin)); }
      }
    }
  }
  return NextResponse.redirect(new URL(url.searchParams.get("next")==="/reset-password"?"/forgot-password?expired=1":"/login?confirmation=failed", url.origin));
}
