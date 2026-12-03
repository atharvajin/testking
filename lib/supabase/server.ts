import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

// Connection pool cache - reuse connections across requests
let pooledClient: ReturnType<typeof createServerClient> | null = null;

export async function createClient() {
  // Use connection pooler if available (reduces connection overhead)
  const dbUrl = process.env.SUPABASE_DB_URL;

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }),
      },
      cookies: {
        getAll: async () => {
          const store = await cookies();
          return store.getAll();
        },
        setAll: async (cookiesToSet: CookieToSet[]) => {
          const store = await cookies();
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              store.set(name, value, options),
            );
          } catch {
            /* Called from a Server Component; middleware refreshes the session instead. */
          }
        },
      },
      // Use connection pooler when available
      ...(dbUrl && { dbUrl }),
    },
  );
}

/**
 * Get a pooled client instance for server-side operations.
 * Reuses the same client to reduce connection overhead.
 */
export async function getPooledClient() {
  if (!pooledClient) {
    pooledClient = await createClient();
  }
  return pooledClient;
}
