"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { validateXatPaper } from "@/lib/exam-profiles";
import { BANK_EXAMS, practiceExam, validatePracticePaper } from "@/lib/practice-exams";
import { CATALOG_TAG } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";
import { type ParsedBank } from "@/lib/question-bank-parse";
import type { AdminActionResult } from "@/lib/admin-types";

import { saveQuestionBankFile } from "@/lib/question-bank-upload";
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;


function friendly(error: { code?: string; message: string }, fallback: string): AdminActionResult {
  console.error("Question bank operation failed", { code: error.code });
  if (error.code === "P0001" || error.code === "42501") return { ok: false, error: error.message };
  if (/already exists/i.test(error.message)) return { ok: false, error: "That mock slug is already used. Pick another." };
  return { ok: false, error: fallback };
}

const MIN_QUESTIONS: Record<string, number> = {
  full_length: 1,
  sectional_sprint: 1,
  daily_practice: 1,
  pyq: 1,
};

export async function uploadQuestionBankFile(formData: FormData): Promise<AdminActionResult> {
  const result = await saveQuestionBankFile(formData);
  if (result.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/question-banks');
  }
  return result;
}

export async function createMockFromQuestionBank(formData: FormData): Promise<AdminActionResult> {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return { ok: false, error: "Invalid question bank." };

  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const examSlug = text("exam_slug").toLowerCase();
  const testSlug = text("test_slug").toLowerCase();
  const examName = text("exam_name");
  const testName = text("test_name");
  const duration = Number(text("duration_minutes"));
  const correct = Number(text("correct_mark"));
  const wrong = Number(text("wrong_mark"));

  if (!SLUG.test(examSlug) || examSlug.length > 100) return { ok: false, error: "Exam slug must be lowercase words joined by hyphens." };
  if (!BANK_EXAMS.some(exam => exam.slug === examSlug)) return {ok:false,error:"Choose a supported exam."};
  if (!SLUG.test(testSlug) || testSlug.length > 100) return { ok: false, error: "Mock slug must be lowercase words joined by hyphens." };
  if (examSlug === "snap" && testSlug !== "snap-mock-1") return {ok:false,error:"Only SNAP Mock 1 is currently available. Use snap-mock-1 to update it, or choose a bank for another supported exam."};
  if (!examName || !testName) return { ok: false, error: "Exam and mock names are required." };
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return { ok: false, error: "Duration must be 1 to 1440 minutes." };
  if (!(correct > 0) || !(wrong <= 0)) return { ok: false, error: "Use a positive correct mark and a zero or negative wrong mark." };

  const { data: bank, error } = await supabase
    .from("question_banks")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return friendly(error, "Could not read the question bank.");
  if (!bank) return {ok:false,error:"Question bank not found."};
  if ((bank.exam_slug ?? "snap") !== examSlug) return {ok:false,error:"Use the same exam as the uploaded bank."};
  const mockType=text("mock_type")||bank.mock_type||"full_length";
  const difficulty=text("difficulty")||bank.difficulty||"medium";
  const difficultyFilter=text("difficulty_filter")||"all";
  const questionCount=text("question_count");
  const profile = practiceExam(examSlug);
  const examYear = examSlug === "xat" || profile ? Number(text("exam_year") || profile?.year || "2027") : null;
  if (examSlug === "xat") {
    try {
      const rows = (bank.parsed_sections ?? []) as ParsedBank["sections"];
      validateXatPaper(rows.filter(row=>difficultyFilter==="all" || row.difficulty===difficultyFilter),mockType,examYear!,duration);
    } catch (error) { return {ok:false,error:error instanceof Error?error.message:"Invalid XAT paper."}; }
  }
  if (profile) {
    try {
      validatePracticePaper(((bank.parsed_sections ?? []) as ParsedBank["sections"]).filter(row => difficultyFilter === "all" || row.difficulty === difficultyFilter), examSlug, mockType, examYear!, duration, correct, wrong);
    } catch (error) { return {ok:false,error:error instanceof Error?error.message:"Invalid exam paper."}; }
  }
  if(questionCount&&(!/^[1-9][0-9]{0,2}$/.test(questionCount)||Number(questionCount)>500))return {ok:false,error:"Use a paper question count between 1 and 500."};
  if(!Object.prototype.hasOwnProperty.call(MIN_QUESTIONS,mockType)||!["easy","medium","hard"].includes(difficulty)||!["all","easy","medium","hard"].includes(difficultyFilter))return {ok:false,error:"Choose a valid mock type and difficulty."};
  const {data,error:rpcError}=await supabase.rpc("admin_publish_question_bank",{p_bank_id:id,p_details:{exam_year:examYear,exam_slug:examSlug,exam_name:examName,test_slug:testSlug,test_name:testName,duration_minutes:duration,correct_mark:correct,wrong_mark:wrong,mock_type:mockType,difficulty,difficulty_filter:difficultyFilter,...(questionCount?{question_count:Number(questionCount)}:{})}});
  if(rpcError)return friendly(rpcError,"Could not publish the mock. No changes were saved.");
  const result=data as {testId?:string;questionCount?:number}|null;
  revalidateTag(CATALOG_TAG);
  revalidatePath("/admin");
  revalidatePath("/exams");
  revalidatePath("/exams/[slug]","page");
  revalidatePath("/admin/question-banks");
  return { ok: true, message: `Published ${result?.questionCount ?? 0} questions. The mock is now available in Exams.`, testId: result?.testId };
}

export async function archiveQuestionBank(id: string): Promise<AdminActionResult> {
  if (!UUID.test(id)) return { ok: false, error: "Invalid question bank." };
  const supabase = await createClient();
  const {error}=await supabase.rpc("admin_archive_question_bank",{p_bank_id:id});
  if(error)return friendly(error,"Could not archive the question bank. No changes were saved.");

  revalidatePath("/admin");
  revalidatePath("/admin/question-banks");
  revalidatePath("/exams");
  revalidateTag(CATALOG_TAG);
  return { ok: true, message: "Bank archived. Existing attempts, answers and results are kept." };
}
