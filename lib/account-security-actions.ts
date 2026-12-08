"use server";
import {createClient,getUser} from "@/lib/supabase/server";
import {isGuest} from "@/lib/guest-access";
import {UUID} from "@/lib/exam";
async function ownAccount(){
 const {data:{user}}=await getUser();if(!user||isGuest(user))throw new Error("Sign in to a registered account first.");
 const client=await createClient();const {data,error}=await client.from("profiles").select("is_admin,is_banned").eq("id",user.id).maybeSingle();
 if(error||!data?.is_admin||data.is_banned)throw new Error("Authenticator setup is available to administrators only.");
 return client;
}
export async function accountSecurityState(){
 const client=await ownAccount();const [factors,level]=await Promise.all([client.auth.mfa.listFactors(),client.auth.mfa.getAuthenticatorAssuranceLevel()]);
 if(factors.error||level.error)return {ok:false as const,error:"Could not check two-factor security. Try again."};
 return {ok:true as const,verified:level.data.currentLevel==="aal2",factorId:factors.data.totp.find(f=>f.status==="verified")?.id||null};
}
export async function enrollAuthenticator(){
 const client=await ownAccount();const factors=await client.auth.mfa.listFactors();
 if(factors.error)return {ok:false as const,error:"Could not check your authenticator setup."};
 if(factors.data.totp.some(f=>f.status==="verified"))return {ok:false as const,error:"An authenticator is already set up. Verify its current code."};
 for(const factor of factors.data.all.filter(f=>f.factor_type==="totp"&&f.status==="unverified"&&f.friendly_name==="ILoveMocks"))await client.auth.mfa.unenroll({factorId:factor.id});
 const {data,error}=await client.auth.mfa.enroll({factorType:"totp",friendlyName:"ILoveMocks"});
 if(error)return {ok:false as const,error:"Could not start authenticator setup. Try again."};
 const svg=data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/,"");
 return {ok:true as const,factorId:data.id,qr:"data:image/svg+xml;base64,"+Buffer.from(svg,"utf8").toString("base64"),secret:data.totp.secret};
}
export async function verifyAuthenticator(factorId:unknown,code:unknown){
 if(typeof factorId!=="string"||!UUID.test(factorId)||typeof code!=="string"||!/^\d{6}$/.test(code))return {ok:false,error:"Enter the six-digit authenticator code."};
 const client=await ownAccount();const {error}=await client.auth.mfa.challengeAndVerify({factorId,code});
 return error?{ok:false,error:"The code is invalid or expired. Try the current code."}:{ok:true};
}
