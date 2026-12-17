import {NextRequest,NextResponse} from 'next/server';
import {adminAccess} from '@/lib/admin-access';
import {createMockFromQuestionBank} from '@/lib/question-bank-actions';
import {mutationIsSameOrigin} from '@/lib/security/csp';

export async function POST(request:NextRequest){
  const headers={'Cache-Control':'private, no-store'};
  const reply=(error:string,status:number)=>NextResponse.json({ok:false,error},{status,headers});
  if(!mutationIsSameOrigin(request.headers.get('origin'),request.url,request.headers.get('sec-fetch-site')))return reply('Use the Admin form on this website.',403);
  if(Number(request.headers.get('content-length')||0)>16384)return reply('Invalid mock details.',413);
  try{
    const denied=await adminAccess();if(denied)return reply('Administrator verification required.',denied);
    const body=await request.json();
    if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).length>20)return reply('Invalid mock details.',400);
    const form=new FormData();
    for(const [key,value] of Object.entries(body)){
      if(typeof value!=='string'||value.length>500)return reply('Invalid mock details.',400);
      form.set(key,value);
    }
    // Reuse the existing validation, RLS and idempotent admin publisher RPC.
    const result=await createMockFromQuestionBank(form);
    return NextResponse.json(result,{status:result.ok?200:400,headers});
  }catch{return reply('Could not confirm publication. Refresh the question banks before retrying.',503);}
}
