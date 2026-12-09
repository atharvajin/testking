import {redirect} from "next/navigation";
import {getProfile,getUser} from "@/lib/supabase/server";
import {accountSecurityState} from "@/lib/account-security-actions";
import {isGuest} from "@/lib/guest-access";
import AccountSecurity from "@/components/AccountSecurity";
export const dynamic="force-dynamic";
export const metadata={title:"Account security"};
export default async function AccountSecurityPage(){
 const {data:{user}}=await getUser();if(!user)redirect("/login?next=/account/security");if(isGuest(user))redirect("/guest-signup");
 const {data}=await getProfile(user.id);
 const state=data?.is_admin?await accountSecurityState():undefined;
 return <div className="wrap page" style={{maxWidth:760}}><h1>Account security</h1><p className="muted">{data?.is_admin?"Manage your authenticator and signed-in devices.":"Manage your signed-in devices."}</p><AccountSecurity isAdmin={data?.is_admin===true} initialState={state}/></div>;
}
