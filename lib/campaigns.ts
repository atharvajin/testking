export const CAMPAIGN_SOURCES=["google","bing","instagram","facebook","whatsapp","telegram","youtube","linkedin","newsletter","other"];
export const CAMPAIGN_MEDIA=["organic","social","email","referral","cpc","paid","display","other"];
export type Campaign={source:string;medium:string;campaign:string};
export type CampaignSummary=Campaign&{visits:number};
const safeName=(value:string)=>value===""||(/^[a-z][a-z0-9_-]{0,63}$/.test(value)&&!/[a-f0-9]{24}/.test(value)&&!/^https?[_-]/.test(value));
export function validCampaign(value:unknown):value is Campaign {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const c=value as Campaign;
  return Object.keys(c).length===3&&Object.keys(c).every(key=>["source","medium","campaign"].includes(key))&&CAMPAIGN_SOURCES.includes(c.source)&&CAMPAIGN_MEDIA.includes(c.medium)&&typeof c.campaign==="string"&&safeName(c.campaign);
}
export function campaignFromSearch(search:string):Campaign|undefined {
  const params=new URLSearchParams(search);
  if(!["utm_source","utm_medium","utm_campaign"].some(key=>params.has(key)))return;
  const source=(params.get("utm_source")??"").toLowerCase();
  const medium=(params.get("utm_medium")??"").toLowerCase();
  const name=(params.get("utm_campaign")??"").toLowerCase();
  return {source:CAMPAIGN_SOURCES.includes(source)?source:"other",medium:CAMPAIGN_MEDIA.includes(medium)?medium:"other",campaign:safeName(name)?name:""};
}
