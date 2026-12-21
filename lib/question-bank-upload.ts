import "server-only";
import { createHash } from "node:crypto";
import { createClient, getUser } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";
import { parseQuestionBank } from "@/lib/question-bank-parse";
import { normalizeBankSections } from "@/lib/exam-profiles";
import { BANK_EXAMS, normalizePracticeSections, practiceExam } from "@/lib/practice-exams";
import type { AdminActionResult } from "@/lib/admin-types";

export const MAX_BANK_BYTES = 3 * 1024 * 1024;
const formats: Record<string, string> = {
  full_length: "Full-length mock test", sectional_sprint: "Sectional sprint",
  daily_practice: "Daily practice", pyq: "Previous year papers (PYQs)",
};
export function savedBankResult(id: string, count: number): AdminActionResult {
  return { ok: true, bankId: id, message: `Saved ${count} question${count === 1 ? "" : "s"} as a private bank. No mock has been published.` };
}

// A stable request ID and a content-addressed private path make a lost-response
// retry return the existing bank instead of inserting the CSV a second time.
export async function saveQuestionBankFile(form: FormData): Promise<AdminActionResult> {
  const { data: { user } } = await getUser();
  if (!user) return { ok: false, error: "Please sign in." };
  const exam = String(form.get("exam_slug") ?? "snap");
  const kind = String(form.get("mock_type") ?? "full_length");
  const difficulty = String(form.get("difficulty") ?? "");
  const uploadId = String(form.get("upload_id") || crypto.randomUUID());
  if (!UUID.test(uploadId)) return { ok: false, error: "Invalid upload reference." };
  if (!BANK_EXAMS.some(profile => profile.slug === exam)) return { ok: false, error: "Choose a supported exam for this bank." };
  if (!Object.prototype.hasOwnProperty.call(formats, kind)) return { ok: false, error: "Choose a valid mock type." };
  if (!["easy", "medium", "hard"].includes(difficulty)) return { ok: false, error: "Choose a valid paper difficulty." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a CSV file." };
  if (file.size > MAX_BANK_BYTES) return { ok: false, error: "Files must be 3 MB or smaller." };
  if (!file.name.toLowerCase().endsWith(".csv") || !["", "text/csv", "text/plain", "application/vnd.ms-excel"].includes(file.type)) return { ok: false, error: "Only CSV files are accepted for question banks." };
  const buffer = Buffer.from(await file.arrayBuffer());
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); if (text.includes("\u0000")) throw Error(); }
  catch { return { ok: false, error: "Use a plain UTF-8 CSV file." }; }
  let parsed;
  try {
    parsed = parseQuestionBank(text, "csv");
    parsed.sections = practiceExam(exam) ? normalizePracticeSections(parsed.sections, exam) : normalizeBankSections(parsed.sections, exam);
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Could not read this document." }; }
  if (parsed.count < 1) return { ok: false, error: "The bank needs at least one question." };
  if (parsed.count > 500) return { ok: false, error: "Split this bank into files of at most 500 questions." };

  const client = await createClient();
  const name = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
  const path = `${user.id}/${uploadId}-${createHash("sha256").update(buffer).digest("hex")}-${name}`;
  const existing = () => client.from("question_banks").select("id,uploaded_by,storage_path,exam_slug,mock_type,difficulty,question_count,archived_at").eq("id", uploadId).maybeSingle();
  const matches = (bank: { uploaded_by: string; storage_path: string; exam_slug: string; mock_type: string; difficulty: string; archived_at: string | null }) => bank.uploaded_by === user.id && bank.storage_path === path && bank.exam_slug === exam && bank.mock_type === kind && bank.difficulty === difficulty && !bank.archived_at;
  const prior = await existing();
  if (prior.error) return { ok: false, unconfirmed: true, error: "Could not check this upload. Please try again." };
  if (prior.data) return matches(prior.data) ? savedBankResult(uploadId, prior.data.question_count) : { ok: false, error: "This upload reference is already used. Choose the file again." };
  const stored = await client.storage.from("question-banks").upload(path, buffer, { contentType: "text/csv", upsert: false });
  if (stored.error) {
    const completed = await existing();
    if (completed.data && matches(completed.data)) return savedBankResult(uploadId, completed.data.question_count);
    // The previous request may have stored the object but lost its INSERT.
    // Verify the actual bytes before reusing it; never overwrite another file.
    const recovered = await client.storage.from("question-banks").download(path);
    if (!recovered.data || !Buffer.from(await recovered.data.arrayBuffer()).equals(buffer)) return { ok: false, unconfirmed: true, error: "Could not confirm the file upload. Check its status before retrying." };
  }
  const inserted = await client.from("question_banks").insert({
    id: uploadId, exam_slug: exam, file_name: file.name.slice(0, 240), mime_type: "text/csv", size_bytes: file.size,
    storage_path: path, status: "parsed", question_count: parsed.count, parsed_sections: parsed.sections, parse_error: null,
    mock_type: kind, difficulty, uploaded_by: user.id,
  });
  if (inserted.error) {
    // A parallel retry may already have saved the same row. Never remove its file.
    const completed = await existing();
    if (completed.data && matches(completed.data)) return savedBankResult(uploadId, completed.data.question_count);
    // Leave an unconfirmed private object for recovery: a lost INSERT response
    // does not prove that the row was not committed.
    return { ok: false, unconfirmed: true, error: "Could not confirm the saved bank. Check its status before retrying." };
  }
  return savedBankResult(uploadId, parsed.count);
}
