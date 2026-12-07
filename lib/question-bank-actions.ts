"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { createClient, getUser } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";
import { parseQuestionBank, type ParsedBank } from "@/lib/question-bank-parse";
import type { AdminActionResult } from "@/lib/admin-types";

const MAX_BYTES = 3 * 1024 * 1024;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;


function friendly(error: { code?: string; message: string }, fallback: string): AdminActionResult {
  console.error("Question bank operation failed", { code: error.code });
  if (error.code === "P0001" || error.code === "42501") return { ok: false, error: error.message };
  if (/already exists/i.test(error.message)) return { ok: false, error: "That mock slug is already used. Pick another." };
  return { ok: false, error: fallback };
}

const MIN_QUESTIONS: Record<string, number> = {
  full_length: 60,
  sectional_sprint: 20,
  daily_practice: 10,
  pyq: 1,
};

const MOCK_TYPE_LABELS: Record<string, string> = {
  full_length: "Full-length mock test",
  sectional_sprint: "Sectional sprint",
  daily_practice: "Daily practice",
  pyq: "Previous year papers (PYQs)",
};

export async function uploadQuestionBankFile(formData: FormData): Promise<AdminActionResult> {
  const {
    data: { user },
  } = await getUser();
  if (!user) return { ok: false, error: "Please sign in." };

  const mockType = String(formData.get("mock_type") ?? "full_length");
  if (!Object.prototype.hasOwnProperty.call(MIN_QUESTIONS,mockType)) return { ok: false, error: "Choose a valid mock type." };

  const difficulty=String(formData.get("difficulty")??"medium");
  if (!["easy","medium","hard"].includes(difficulty)) return {ok:false,error:"Choose a valid paper difficulty."};
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a CSV file." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Files must be 3 MB or smaller." };
  if (!file.name.toLowerCase().endsWith(".csv")||!["","text/csv","text/plain","application/vnd.ms-excel"].includes(file.type))return {ok:false,error:"Only CSV files are accepted for question banks."};

  const buffer = Buffer.from(await file.arrayBuffer());
  let text:string;
  try{text=new TextDecoder("utf-8",{fatal:true}).decode(buffer);if(text.includes("\u0000"))throw new Error();}catch{return {ok:false,error:"Use a plain UTF-8 CSV file."};}
  const supabase = await createClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
  const storagePath = `${user.id}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from("question-banks")
    .upload(storagePath, buffer, { contentType: "text/csv", upsert: false });
  if (uploadError) return friendly(uploadError, "Could not store the file.");

  let parsed: ParsedBank | null = null;
  let parseError: string | null = null;
  try {
    parsed = parseQuestionBank(text, "csv");
  } catch (error) {
    parseError = error instanceof Error ? error.message : "Could not read this document.";
  }

  if (!parsed || parsed.count < MIN_QUESTIONS[mockType]) {
    await supabase.storage.from("question-banks").remove([storagePath]);
    return {
      ok: false,
      error: `${MOCK_TYPE_LABELS[mockType]} needs at least ${MIN_QUESTIONS[mockType]} questions. This file has ${parsed?.count ?? 0}.`,
    };
  }

  const { error: insertError } = await supabase.from("question_banks").insert({
    file_name: file.name.slice(0, 240),
    mime_type: "text/csv",
    size_bytes: file.size,
    storage_path: storagePath,
    status: "parsed",
    question_count: parsed.count,
    parsed_sections: parsed.sections,
    parse_error: parseError,
    mock_type: mockType,
    difficulty,
    uploaded_by: user.id,
  });
  if (insertError) {
    await supabase.storage.from("question-banks").remove([storagePath]);
    return friendly(insertError, "Could not save the question bank.");
  }

  revalidatePath("/admin");
  revalidatePath("/admin/question-banks");
  return {
    ok: true,
    message: `Saved ${parsed.count} questions for ${MOCK_TYPE_LABELS[mockType]} (${difficulty}). Publish a mock below to make it appear in Exams.`,
  };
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
  if (!SLUG.test(testSlug) || testSlug.length > 100) return { ok: false, error: "Mock slug must be lowercase words joined by hyphens." };
  if (!examName || !testName) return { ok: false, error: "Exam and mock names are required." };
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return { ok: false, error: "Duration must be 1 to 1440 minutes." };
  if (!(correct > 0) || !(wrong <= 0)) return { ok: false, error: "Use a positive correct mark and a zero or negative wrong mark." };

  const { data: bank, error } = await supabase
    .from("question_banks")
    .select("id, mock_type, difficulty, status")
    .eq("id", id)
    .maybeSingle();
  if (error) return friendly(error, "Could not read the question bank.");
  if (!bank) return {ok:false,error:"Question bank not found."};
  const mockType=text("mock_type")||bank.mock_type||"full_length";
  const difficulty=text("difficulty")||bank.difficulty||"medium";
  const difficultyFilter=text("difficulty_filter")||"all";
  if(!Object.prototype.hasOwnProperty.call(MIN_QUESTIONS,mockType)||!["easy","medium","hard"].includes(difficulty)||!["all","easy","medium","hard"].includes(difficultyFilter))return {ok:false,error:"Choose a valid mock type and difficulty."};
  const {data,error:rpcError}=await supabase.rpc("admin_publish_question_bank",{p_bank_id:id,p_details:{exam_slug:examSlug,exam_name:examName,test_slug:testSlug,test_name:testName,duration_minutes:duration,correct_mark:correct,wrong_mark:wrong,mock_type:mockType,difficulty,difficulty_filter:difficultyFilter}});
  if(rpcError)return friendly(rpcError,"Could not publish the mock. No changes were saved.");
  const result=data as {testId?:string;questionCount?:number}|null;
  revalidateTag(CATALOG_TAG);
  revalidatePath("/admin");
  revalidatePath("/exams");
  revalidatePath("/exams/[slug]","page");
  revalidatePath("/admin/question-banks");
  return { ok: true, message: `Published ${result?.questionCount ?? 0} questions. The mock is now available in Exams.`, testId: result?.testId };
}

export async function deleteQuestionBank(id: string): Promise<AdminActionResult> {
  if (!UUID.test(id)) return { ok: false, error: "Invalid question bank." };
  const supabase = await createClient();
  const { data: bank, error } = await supabase
    .from("question_banks")
    .select("storage_path, imported_test_id")
    .eq("id", id)
    .maybeSingle();
  if (error) return friendly(error, "Could not load the question bank.");
  if (!bank) return { ok: false, error: "Question bank not found." };

  // Delete the mock test too so mocks stay in sync.
  if (bank.imported_test_id) {
    const {error:removeError}=await supabase.from("tests").delete().eq("id", bank.imported_test_id);
    if(removeError)return friendly(removeError,"Could not remove the published mock. The bank was kept.");
  }

  await supabase.storage.from("question-banks").remove([bank.storage_path]);
  const { error: deleteError } = await supabase.from("question_banks").delete().eq("id", id);
  if (deleteError) return friendly(deleteError, "Could not delete the question bank.");

  revalidatePath("/admin");
  revalidatePath("/admin/question-banks");
  revalidatePath("/exams");
  revalidateTag(CATALOG_TAG);
  return { ok: true, message: "Question bank deleted and its mock removed." };
}
