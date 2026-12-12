import "server-only";
import { createHash } from "node:crypto";

const UNAVAILABLE="Password security check is unavailable. Please try again in a moment.";
export async function screenPassword(password:string):Promise<string|null> {
  // SHA-1 is used only for HIBP range lookup, never to store passwords.
  const hash=createHash("sha1").update(password,"utf8").digest("hex").toUpperCase();
  try {
    const response=await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0,5)}`,{headers:{"Add-Padding":"true"},signal:AbortSignal.timeout(4000),redirect:"error",cache:"no-store"});
    if(!response.ok)return UNAVAILABLE;
    const text=await response.text();
    if(text.length>200000)return UNAVAILABLE;
    const rows=text.trim().split(/\r?\n/);
    if(!rows.length||rows.some(row=>!(/^[A-F0-9]{35}:[0-9]+$/i.test(row))))return UNAVAILABLE;
    return rows.some(row=>{const [suffix,count]=row.split(":");return suffix.toUpperCase()===hash.slice(5)&&Number(count)>0;})
      ?"This password has appeared in a data breach. Choose a different, unique password.":null;
  } catch { return UNAVAILABLE; }
}
