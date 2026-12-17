import {NextResponse} from 'next/server';
import {getAttemptClock} from '@/lib/actions';
import {UUID} from '@/lib/exam';

export async function GET(_request:Request,{params}:{params:Promise<{attemptId:string}>}){
  const headers={'Cache-Control':'private, no-store'};
  const {attemptId}=await params;
  if(!UUID.test(attemptId))return NextResponse.json({clock:null},{status:400,headers});
  // The existing RPC enforces the live session and ownership of this attempt.
  try{
    const clock=await getAttemptClock(attemptId);
    return NextResponse.json({clock},{status:clock?200:403,headers});
  }catch{return NextResponse.json({clock:null},{status:503,headers});}
}
