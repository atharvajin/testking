"use server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/exam";
import { completeGuestClaim } from "@/lib/guest-claim";
import {siteOrigin} from "@/lib/security/site-origin";
import {authLimit,recordSecurityEvent} from "@/lib/security/auth-limit";
import {TERMS_VERSION} from "@/lib/legal";
import {TURNSTILE_SITE_KEY} from "@/lib/captcha";

const EMAIL=/^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/;
function emailAddress(value:unknown){return typeof value==="string"&&value.length<=254&&EMAIL.test(value.trim())?value.trim().toLowerCase():null;}
function captchaOptions(token:unknown){return typeof token==="string"&&token.length<=4096?{captchaToken:token||undefined}:{};}
function captchaMissing(token:unknown){return Boolean(TURNSTILE_SITE_KEY)&&!(typeof token==="string"&&token.length>0&&token.length<=4096);}
const VERIFY_FAILED="Verification did not pass. Refresh the page and try again.";
function captchaFailed(error:{message?:string}|null){return Boolean(error&&/captcha/i.test(error.message||""));}
async function destination(next:string){
  const client=await createClient();const {data:{user}}=await client.auth.getUser();
  if(!user)return {ok:false as const,error:"Could not complete sign-in. Please try again."};
  const {data:profile,error}=await client.from("profiles").select("is_admin,is_banned").eq("id",user.id).maybeSingle();
  if(error||!profile)return {ok:false as const,error:"Could not verify your account. Please try again."};
  if(profile.is_banned){await client.auth.signOut({scope:"local"});return {ok:false as const,error:"This account is unavailable. Contact support."};}
  let claimed:string|null=null;try{claimed=await completeGuestClaim(client);}catch{/* Ownership proof remains required for a later retry. */}
  const target=safeNext(typeof next==="string"?next:null);
  return {ok:true as const,next:claimed||(target==="/dashboard"&&profile.is_admin?"/admin":target)};
}
export async function passwordSignIn(email:unknown,password:unknown,next:string,token:unknown){
  const address=emailAddress(email);
  if(!address||typeof password!=="string"||!password||password.length>1000||captchaMissing(token))return {ok:false as const,error:"Check your details and complete verification."};
  const limited=await authLimit("login");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {error}=await client.auth.signInWithPassword({email:address,password,options:captchaOptions(token)});
  if(captchaFailed(error))return {ok:false as const,error:VERIFY_FAILED};
  if(error)return {ok:false as const,error:"The email or password is incorrect, or verification expired."};
  await recordSecurityEvent("login_success");
  return destination(next);
}
export async function sendEmailCode(email:unknown,token:unknown){
  const address=emailAddress(email);if(!address||captchaMissing(token))return {ok:false,error:"Enter a valid email and complete verification."};
  const limited=await authLimit("otp");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {error}=await client.auth.signInWithOtp({email:address,options:{shouldCreateUser:false,...captchaOptions(token)}});
  if(captchaFailed(error))return {ok:false,error:VERIFY_FAILED};
  if(!error)await recordSecurityEvent("otp_requested");
  return {ok:true,message:"If this email has an account, a sign-in code is on its way. Otherwise, create a free account."};
}
export async function verifyEmailCode(email:unknown,code:unknown,next:string){
  const address=emailAddress(email);if(!address||typeof code!=="string"||!/^\d{6,8}$/.test(code.trim()))return {ok:false as const,error:"Enter the code from the email."};
  const limited=await authLimit("login");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {error}=await client.auth.verifyOtp({email:address,token:code.trim(),type:"email"});
  if(error)return {ok:false as const,error:"The code is invalid or expired. Request a new code."};
  await recordSecurityEvent("login_success");
  return destination(next);
}
export async function createAccount(name:unknown,email:unknown,password:unknown,token:unknown,termsAccepted:unknown){
  const address=emailAddress(email);
  if(!address||typeof name!=="string"||!name.trim()||name.trim().length>120||typeof password!=="string"||password.length<8||password.length>1000||captchaMissing(token))return {ok:false as const,error:"Check your details and complete verification."};
  if(termsAccepted!==true)return {ok:false as const,error:"Please accept the Terms and Privacy Policy to create an account."};
  const limited=await authLimit("signup");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {data,error}=await client.auth.signUp({email:address,password,options:{data:{full_name:name.trim(),terms_version:TERMS_VERSION},emailRedirectTo:(await siteOrigin())+"/auth/callback",...captchaOptions(token)}});
  if(captchaFailed(error))return {ok:false as const,error:VERIFY_FAILED};
  if(error||!data.session)return {ok:false as const,message:"If this email can be registered, check its inbox to confirm your account. You can also try signing in."};
  return destination("/dashboard");
}
export async function sendPasswordRecovery(email:unknown,token:unknown){
  const address=emailAddress(email);if(!address||captchaMissing(token))return {ok:false,error:"Enter a valid email and complete verification."};
  const limited=await authLimit("otp");if(limited)return {ok:false as const,error:limited};
  const client=await createClient();const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:(await siteOrigin())+"/auth/callback?next=/reset-password",...captchaOptions(token)});
  if(captchaFailed(error))return {ok:false,error:VERIFY_FAILED};
  return {ok:true,message:"If an account exists for this email, a reset link is on its way. Open it in this browser."};
}
export async function updateOwnPassword(password:unknown,confirm:unknown){
  if(typeof password!=="string"||password.length<8||password.length>1000||password!==confirm)return {ok:false,error:"Use matching passwords of at least 8 characters."};
  const client=await createClient();const {data:{user}}=await client.auth.getUser();if(!user)return {ok:false,error:"This link has expired. Request a fresh reset link."};
  const {error}=await client.auth.updateUser({password});if(error)return {ok:false,error:"Could not update your password. Request a fresh reset link and try again."};
  await recordSecurityEvent("password_changed");
  await client.auth.signOut({scope:"global"});return {ok:true};
}
export async function googleSignIn(next:string){
  const client=await createClient();const {data,error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:(await siteOrigin())+"/auth/callback?next="+encodeURIComponent(safeNext(typeof next==="string"?next:null)),skipBrowserRedirect:true}});
  return error||!data.url?{ok:false as const,error:"Google sign-in is temporarily unavailable."}:{ok:true as const,url:data.url};
}
export async function signOutEverywhere(){await recordSecurityEvent("logout_global");const client=await createClient();await client.auth.signOut({scope:"global"});return {ok:true};}
