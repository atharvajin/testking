import { cache } from "react";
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
      cookieOptions:{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"},
      auth:{flowType:"pkce"},
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }),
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
  const result = await supabase.auth.getUser();
  if (!result.data.user) return result;
  const { data: profile, error } = await getProfile(result.data.user.id);
  if (error) throw new Error("Could not verify account status.");
  if (profile?.is_banned) return { data: { user: null }, error: null };
  return result;
});
