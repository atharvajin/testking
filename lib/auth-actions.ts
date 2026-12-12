"use server";
import { screenPassword } from "@/lib/security/password-screening";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/exam";
import { completeGuestClaim } from "@/lib/guest-claim";
import {siteOrigin} from "@/lib/security/site-origin";
import {authLimit,recordSecurityEvent} from "@/lib/security/auth-limit";
import {TERMS_VERSION} from "@/lib/legal";
import {TURNSTILE_SITE_KEY} from "@/lib/captcha";
import { after } from "next/server";

const EMAIL=/^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/;
function emailAddress(value:unknown){return typeof value==="string"&&value.length<=254&&EMAIL.test(value.trim())?value.trim().toLowerCase():null;}
function captchaOptions(token:unknown){return typeof token==="string"&&token.length<=4096?{captchaToken:token||undefined}:{};}
function captchaMissing(token:unknown){return Boolean(TURNSTILE_SITE_KEY)&&!(typeof token==="string"&&token.length>0&&token.length<=4096);}
function emailDeliveryFailed(error:{code?:string;status?:number;message?:string}|null){
  if(!error)return false;
  return error.status===429 || /^(over_email_send_rate_limit|email_address_not_authorized)$/.test(error.code||"") || /smtp|sending.*email|email.*send|email.*rate.*limit/i.test(error.message||"");
}
const EMAIL_UNAVAILABLE="Email delivery is unavailable right now. Please try again later or contact support@ilovemocks.in.";
const VERIFY_FAILED="Verification did not pass. Refresh the page and try again.";
function captchaFailed(error:{message?:string}|null){return Boolean(error&&/captcha/i.test(error.message||""));}
async function destination(next:string, signedInUser?: {id:string}, existingClient?: Awaited<ReturnType<typeof createClient>>){
  const client=existingClient??await createClient();const user=signedInUser??(await client.auth.getUser()).data.user;
  if(!user)return {ok:false as const,error:"Could not complete sign-in. Please try again."};
  const {data:profile,error}=await client.from("profiles").select("is_admin,is_banned").eq("id",user.id).maybeSingle();
  if(error||!profile)return {ok:false as const,error:"Could not verify your account. Please try again."};
  if(profile.is_banned){await client.auth.signOut({scope:"local"});return {ok:false as const,error:"This account is unavailable. Contact support."};}
  let claimed:string|null=null;try{claimed=await completeGuestClaim(client);}catch{/* Ownership proof remains required for a later retry. */}
  const target=safeNext(typeof next==="string"?next:null);
  let landing=target==="/dashboard"&&profile.is_admin?"/admin":target;
  if(profile.is_admin&&(landing==="/admin"||landing.startsWith("/admin/"))){
    const {data:assurance,error}=await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if(error||assurance.currentLevel!=="aal2")landing="/account/security";
  }
  return {ok:true as const,next:claimed||landing};
}
export async function passwordSignIn(email:unknown,password:unknown,next:string,token:unknown){
  const started=performance.now();
  const address=emailAddress(email);
  if(!address||typeof password!=="string"||!password||password.length>1000||captchaMissing(token))return {ok:false as const,error:"Check your details and complete verification."};
  const limited=await authLimit("login");if(limited)return {ok:false as const,error:limited};
  const limitedAt=performance.now();
  const client=await createClient();const {data,error}=await client.auth.signInWithPassword({email:address,password,options:captchaOptions(token)});
  if(captchaFailed(error))return {ok:false as const,error:VERIFY_FAILED};
  if(error)return {ok:false as const,error:"The email or password is incorrect, or verification expired."};
  const authenticatedAt=performance.now();
  const result=await destination(next,data?.user??undefined,client);
  after(() => recordSecurityEvent("login_success", client));
  console.info("Sign-in timing",{limitMs:Math.round(limitedAt-started),authMs:Math.round(authenticatedAt-limitedAt),accountMs:Math.round(performance.now()-authenticatedAt)});
  return result;
}
export async function createAccount(name:unknown,email:unknown,password:unknown,token:unknown,termsAccepted:unknown){
  const address=emailAddress(email);
  if(!address||typeof name!=="string"||!name.trim()||name.trim().length>120||typeof password!=="string"||password.length<8||password.length>1000||captchaMissing(token))return {ok:false as const,error:"Check your details and complete verification."};
  if(termsAccepted!==true)return {ok:false as const,error:"Please accept the Terms and Privacy Policy to create an account."};
  const limited=await authLimit("signup");if(limited)return {ok:false as const,error:limited};
  const passwordError=await screenPassword(password);if(passwordError)return {ok:false as const,error:passwordError};
  const client=await createClient();const {data,error}=await client.auth.signUp({email:address,password,options:{data:{full_name:name.trim(),terms_version:TERMS_VERSION},emailRedirectTo:(await siteOrigin())+"/auth/callback",...captchaOptions(token)}});
  if(captchaFailed(error))return {ok:false as const,error:VERIFY_FAILED};
  if(emailDeliveryFailed(error))return {ok:false as const,error:EMAIL_UNAVAILABLE};
  if(error||!data.session)return {ok:false as const,message:"If this email can be registered, check its inbox to confirm your account. You can also try signing in."};
  return destination("/dashboard");
}
export async function sendPasswordRecovery(email:unknown,token:unknown){
  const address=emailAddress(email);if(!address||captchaMissing(token))return {ok:false,error:"Enter a valid email and complete verification."};
  const limited=await authLimit("otp");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:(await siteOrigin())+"/auth/callback?next=/reset-password",...captchaOptions(token)});
  if(captchaFailed(error))return {ok:false,error:VERIFY_FAILED};
  if(emailDeliveryFailed(error))return {ok:false,error:EMAIL_UNAVAILABLE};
  return {ok:true,message:"If an account exists for this email, a reset link is on its way. Open it in this browser."};
}
export async function updateOwnPassword(password:unknown,confirm:unknown){
  if(typeof password!=="string"||password.length<8||password.length>1000||password!==confirm)return {ok:false,error:"Use matching passwords of at least 8 characters."};
  const client=await createClient();const {data:{user}}=await client.auth.getUser();if(!user)return {ok:false,error:"This link has expired. Request a fresh reset link."};
  const passwordError=await screenPassword(password);if(passwordError)return {ok:false,error:passwordError};
  const {error}=await client.auth.updateUser({password});if(error)return {ok:false,error:"Could not update your password. Request a fresh reset link and try again."};
  await recordSecurityEvent("password_changed");
  await client.auth.signOut({scope:"global"});return {ok:true};
}
export async function googleSignIn(next:string){
  const client=await createClient();const {data,error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:(await siteOrigin())+"/auth/callback?next="+encodeURIComponent(safeNext(typeof next==="string"?next:null)),skipBrowserRedirect:true}});
  return error||!data.url?{ok:false as const,error:"Google sign-in is temporarily unavailable."}:{ok:true as const,url:data.url};
}
export async function signOutEverywhere(){await recordSecurityEvent("logout_global");const client=await createClient();await client.auth.signOut({scope:"global"});return {ok:true};}
