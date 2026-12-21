import { NextRequest, NextResponse } from "next/server";
import { adminAccess } from "@/lib/admin-access";
import { createClient, getUser } from "@/lib/supabase/server";
import { mutationIsSameOrigin } from "@/lib/security/csp";
import { UUID } from "@/lib/exam";
import { MAX_BANK_BYTES, saveQuestionBankFile, savedBankResult } from "@/lib/question-bank-upload";

const headers = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number, unconfirmed = false) => NextResponse.json({ ok: false, error, unconfirmed }, { status, headers });
const maxBody = MAX_BANK_BYTES + 64 * 1024;

export async function POST(request: NextRequest) {
  if (!mutationIsSameOrigin(request.headers.get("origin"), request.url, request.headers.get("sec-fetch-site"))) return fail("Use the Admin form on this website.", 403);
  if (Number(request.headers.get("content-length") || 0) > maxBody) return fail("Files must be 3 MB or smaller.", 413);
  try {
    const denied = await adminAccess();
    if (denied) return fail("Administrator verification required.", denied);
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) return fail("Choose a CSV file.", 400);
    const reader = request.body?.getReader();
    if (!reader) return fail("Choose a CSV file.", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) { await reader.cancel(); return fail("Files must be 3 MB or smaller.", 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    let form: FormData;
    try { form = await new Response(bytes, { headers: { "Content-Type": request.headers.get("content-type")! } }).formData(); }
    catch { return fail("Could not read the upload. Choose a CSV file.", 400); }
    if (!UUID.test(String(form.get("upload_id") || ""))) return fail("Invalid upload reference.", 400);
    const result = await saveQuestionBankFile(form);
    // No revalidatePath/Flight render here: acknowledge the committed save first.
    return NextResponse.json(result, { status: result.ok ? 200 : result.unconfirmed ? 503 : 400, headers });
  } catch { return fail("Could not confirm the upload. Check its status before retrying.", 503, true); }
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!UUID.test(id)) return fail("Invalid upload reference.", 400);
  try {
    const denied = await adminAccess();
    if (denied) return fail("Administrator verification required.", denied);
    const { data: { user } } = await getUser();
    if (!user) return fail("Please sign in.", 401);
    const client = await createClient();
    const { data, error } = await client.from("question_banks").select("id,question_count").eq("id", id).eq("uploaded_by", user.id).maybeSingle();
    if (error) return fail("Could not check the upload yet.", 503, true);
    return NextResponse.json(data ? savedBankResult(data.id, data.question_count) : { ok: false, unconfirmed: true, error: "The upload is not confirmed yet. You can check again or retry the same upload safely." }, { headers });
  } catch { return fail("Could not check the upload yet.", 503, true); }
}
