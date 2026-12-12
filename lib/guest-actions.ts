"use server";

import { createClient, getUser } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest-access";
import { safeNext, UUID } from "@/lib/exam";
import { completeGuestClaim, prepareGuestClaim } from "@/lib/guest-claim";
import { siteOrigin } from "@/lib/security/site-origin";
import { authLimit, recordSecurityEvent } from "@/lib/security/auth-limit";
import { TERMS_VERSION } from "@/lib/legal";
import { screenPassword } from "@/lib/security/password-screening";
import { TURNSTILE_SITE_KEY } from "@/lib/captcha";

export async function finishGuestSignIn() {
  const supabase = await createClient();
  const { data: { user } } = await getUser();
  if (isGuest(user)) return { ok: false, error: "Please sign in to your account." };
  try { return { ok: true, next: await completeGuestClaim(supabase) }; }
  catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Could not link your result." }; }
}

export async function registerForMock(input: { email: string; password: string; name: string; mode: "signup" | "signin"; next: string; attemptId?: string; captchaToken?: string; termsAccepted?: boolean }) {
  if (!input || typeof input.email !== "string" || typeof input.password !== "string" || typeof input.name !== "string" || typeof input.next !== "string" || !["signup","signin"].includes(input.mode))
    return { ok: false, error: "Please check your details." };
  const email = input.email.trim().toLowerCase();
  if(input.captchaToken!==undefined&&(typeof input.captchaToken!=="string"||input.captchaToken.length>4096))return {ok:false,error:"Invalid verification."};
  if(TURNSTILE_SITE_KEY&&(!input.captchaToken||input.captchaToken.length>4096))return {ok:false,error:"Complete verification before continuing."};
  if (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith("@guest.testking.dev")) return { ok: false, error: "Enter your own email address." };
  if (input.password.length < (input.mode === "signup" ? 8 : 1) || input.password.length > 1000 || (input.mode === "signup" && (!input.name.trim() || input.name.length > 120)))
    return { ok: false, error: "Enter your name and a password of at least 8 characters." };
  if (input.attemptId !== undefined && (typeof input.attemptId !== "string" || !UUID.test(input.attemptId))) return { ok: false, error: "Invalid attempt." };
  if (input.mode === "signup" && input.termsAccepted !== true) return { ok: false, error: "Please accept the Terms and Privacy Policy to create an account." };
  const limited = await authLimit(input.mode === "signup" ? "signup" : "login"); if (limited) return { ok: false, error: limited };
  if (input.mode === "signup") { const error = await screenPassword(input.password); if (error) return { ok: false, error }; }
  const supabase = await createClient();
  const next = safeNext(input.next);
  try {
    const { data: { user } } = await getUser();
    if (user && !isGuest(user)) return { ok: true, next: await completeGuestClaim(supabase) ?? next };
    if (input.attemptId && user) await prepareGuestClaim(supabase, input.attemptId);
    const { data, error } = input.mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password: input.password,options:{captchaToken:input.captchaToken} })
      : await supabase.auth.signUp({ email, password: input.password, options: {
          data: { full_name: input.name.trim(), terms_version: TERMS_VERSION },
          captchaToken:input.captchaToken,
          emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
        } });
    if (error) return { ok: false, error: "Could not complete sign-in. Check your details and verification, then try again." };
    if (!data.session) return { ok: false, message: input.attemptId
      ? "Open the confirmation link in the browser you used for this mock to see your saved result."
      : "Check your email to confirm your account." };
    await recordSecurityEvent("login_success");
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_banned").eq("id",data.user!.id).maybeSingle();
    if (profileError) return { ok: false, error: "Could not verify your account. Please sign in again." };
    if (profile?.is_banned) { await supabase.auth.signOut(); return { ok: false, error: "This account is blocked. Contact the administrator." }; }
    const claimed = await completeGuestClaim(supabase)
      .catch(() => null as string | null);
    return { ok: true, next: claimed ?? next };
  } catch { return { ok: false, error: "Could not connect. Please try again." }; }
}
