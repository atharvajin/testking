import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, pageNumber } from "@/lib/pagination";
import type { QuestionBankFile } from "@/lib/admin-types";
export async function getQuestionBankPage(rawPage:unknown) {
  const page=pageNumber(rawPage),client=await createClient();
  const {data,error,count}=await client.from('question_banks').select('id,file_name,mime_type,size_bytes,status,question_count,parse_error,created_at,imported_test_id,archived_at,mock_type,difficulty,exam_slug',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1);
  if(error)throw Error('Could not load question banks. Please try again.');
  return {page,total:count??0,banks:(data??[]) as QuestionBankFile[]};
}
