import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, pageNumber } from "@/lib/pagination";
import type { AttemptSummary } from "@/lib/queries";
export type DashboardOverview={completed:number;best:number|null;correct:number;wrong:number;total:number;active:Pick<AttemptSummary,'id'|'deadline_at'|'tests'>|null};
const columns='id,test_id,status,score,correct_count,wrong_count,total_questions,correct_mark,started_at,deadline_at,score_breakdown,tests(name,slug)';
// Temporary compatibility path while the additive summary migration awaits approval.
// Fetch thin statistics in explicit chunks, so provider row caps cannot change totals.
async function legacyOverview(client:Awaited<ReturnType<typeof createClient>>,userId:string):Promise<DashboardOverview> {
  const result:DashboardOverview={completed:0,best:null,correct:0,wrong:0,total:0,active:null};
  const active=await client.from('attempts').select('id,deadline_at,tests(name,slug)').eq('user_id',userId).eq('status','in_progress').or('session_id.is.null,session_id.not.like.dummy-session-%').order('started_at',{ascending:false}).order('id',{ascending:false}).limit(1).returns<NonNullable<DashboardOverview['active']>[]>().maybeSingle();
  if(active.error)throw Error('Could not load your dashboard summary.');
  result.active=active.data as DashboardOverview['active'];
  for(let offset=0;;offset+=500){
    const {data,error}=await client.from('attempts').select('score,correct_count,wrong_count,total_questions').eq('user_id',userId).eq('status','submitted').or('session_id.is.null,session_id.not.like.dummy-session-%').order('id').range(offset,offset+499);
    if(error)throw Error('Could not load your dashboard summary.');
    for(const row of data??[]){result.completed++;result.best=Math.max(result.best??-Infinity,Number(row.score??0));result.correct+=Number(row.correct_count??0);result.wrong+=Number(row.wrong_count??0);result.total+=Number(row.total_questions??0);}
    if((data?.length??0)<500)break;
  }
  return result;
}
export async function getDashboardData(userId:string,rawPage:unknown) {
  const page=pageNumber(rawPage),client=await createClient();
  const [history,overview]=await Promise.all([
    client.from('attempts').select(columns,{count:'exact'}).eq('user_id',userId).or('session_id.is.null,session_id.not.like.dummy-session-%').order('started_at',{ascending:false}).order('id',{ascending:false}).range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1).returns<AttemptSummary[]>(),
    (async()=>{const {data,error}=await client.rpc('get_dashboard_overview');if(error?.code==='PGRST202')return legacyOverview(client,userId);if(error||!data)throw Error('Could not load your dashboard summary.');return data as DashboardOverview;})(),
  ]);
  if(history.error)throw Error('Could not load your attempt history.');
  return {page,total:history.count??0,attempts:history.data??[],overview};
}
