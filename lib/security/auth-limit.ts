import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type AuthLimitKind = "login" | "otp" | "signup";

async function callerHash(): Promise<string> {
  const incoming = await headers();
  const forwarded = (incoming.get("x-forwarded-for") || "").split(",")[0].trim();
  const address = forwarded || incoming.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${process.env.SECURITY_IP_SALT ?? "ilovemocks"}:${address}`).digest("hex");
}

// Returns a user-facing message when the caller is over the auth limit.
// Infrastructure failures fail open so a database blip cannot lock everyone out.
export async function authLimit(kind: AuthLimitKind): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("consume_auth_limit", { p_kind: kind, p_ip_hash: await callerHash() });
    if (!error) return null;
    if (error.code === "P0001") return "Too many attempts. Please wait a minute and try again.";
    console.error("Auth rate limit check failed", { code: error.code });
    return null;
  } catch (error) {
    console.error("Auth rate limit check failed", error);
    return null;
  }
}

export async function recordSecurityEvent(event: "login_success" | "logout_local" | "logout_global" | "password_changed" | "otp_requested", client?: Awaited<ReturnType<typeof createClient>>) {
  try {
    const supabase = client ?? await createClient();
    await supabase.rpc("record_security_audit", { p_event: event });
  } catch (error) {
    console.error("Security event was not recorded", { event, error: String(error) });
  }
}
