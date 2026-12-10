import type { AnswerRow } from "./types";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return "/dashboard";
  try {
    const url = new URL(value, "https://testking.invalid");
    return url.origin === "https://testking.invalid" ? url.pathname + url.search + url.hash : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

export function secondsLeft(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function synchronizedDeadline(serverNow: string, deadlineAt: string, sent: number, received: number): number {
  const remaining = Date.parse(deadlineAt) - Date.parse(serverNow);
  if (!Number.isFinite(remaining) || received < sent) throw new Error("Invalid server clock.");
  // Deduct the round trip conservatively so the UI cannot grant extra network time.
  return received + Math.max(0, remaining - (received - sent));
}

export function validProgress(rows: unknown): rows is AnswerRow[] {
  return Array.isArray(rows) && rows.length <= 500 && rows.every((row) =>
    row && UUID.test(row.question_id) &&
    (row.selected_index === null || (Number.isInteger(row.selected_index) && row.selected_index >= 0 && row.selected_index < 5)) &&
    typeof row.marked === "boolean" && typeof row.visited === "boolean" &&
    (row.time_ms === undefined || (Number.isInteger(row.time_ms) && row.time_ms >= 0 && row.time_ms <= 600000))
  );
}

export function marking(correct: number, wrong: number): string {
  return `${correct >= 0 ? "+" : ""}${correct} / ${wrong}`;
}
