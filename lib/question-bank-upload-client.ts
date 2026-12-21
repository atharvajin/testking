import type { AdminActionResult } from "@/lib/admin-types";
const endpoint = "/api/admin/question-banks/upload";
const uncertain = (): AdminActionResult => ({ ok: false, unconfirmed: true, error: "The upload is not confirmed yet. Check its status before starting another upload." });

export async function checkBankUpload(id: string): Promise<AdminActionResult> {
  try {
    const response = await fetch(`${endpoint}?id=${encodeURIComponent(id)}`, { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(8000) });
    const result = await response.json();
    return typeof result?.ok === "boolean" ? { ...result, ...(!result.ok ? { unconfirmed: true } : {}) } : uncertain();
  } catch { return uncertain(); }
}

export async function sendBankUpload(form: FormData): Promise<AdminActionResult> {
  try {
    const response = await fetch(endpoint, { method: "POST", body: form, credentials: "same-origin", signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (typeof result?.ok === "boolean" && !result.unconfirmed) return result;
  } catch { /* The server may have saved the file even if its response was lost. */ }
  // Recovery is a read, never an automatic second write.
  return checkBankUpload(String(form.get("upload_id") || ""));
}
