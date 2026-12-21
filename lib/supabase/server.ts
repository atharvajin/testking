import { cache } from "react";
import { diagnosticFetch } from "@/lib/server-diagnostics";
import { cookies, headers } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

// React cache is request-scoped; authenticated clients never cross user requests.
export const createClient = cache(async () => {
  const cookieStore = await cookies();
  const preview = (await headers()).get("x-heatmap-preview") === "1";
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions:{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:7*86400},
      auth:{flowType:"pkce"},
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          diagnosticFetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }),
      },
      cookies: {
        getAll() {
          return preview ? [] : cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name,value,{...options,httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"}),
            );
          } catch {
            // Server Component renders cannot write cookies; middleware refreshes them.
          }
        },
      },
    },
  );
});

export const getProfile = cache(async (userId: string) => (await createClient()).from("profiles").select("is_admin,is_banned").eq("id",userId).maybeSingle());

export const getUser = cache(async () => {
  const supabase = await createClient();
  // getClaims verifies the JWT signature/expiry; asymmetric keys use cached JWKS.
  // The profile read still checks the live session through database RLS.
  const { data, error: authError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const user = claims?.sub ? { id: claims.sub, email: claims.email, is_anonymous: claims.is_anonymous === true, user_metadata: claims.user_metadata ?? {} } : null;
  if (!user) return { data: { user: null, profile: null }, error: authError };
  const { data: profile, error } = await getProfile(user.id);
  if (error) throw new Error("Could not verify account status.");
  if (!profile || profile.is_banned) return { data: { user: null, profile: null }, error: null };
  return { data: { user, profile }, error: null };
});
