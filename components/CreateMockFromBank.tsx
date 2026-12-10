"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DIFFICULTIES, MOCK_TYPES } from "@/lib/mock-types";
import { createMockFromQuestionBank } from "@/lib/question-bank-actions";
import type { QuestionBankFile } from "@/lib/admin-types";
import { UUID } from "@/lib/exam";

export function CreateMockFromBank({ bank }: { bank: QuestionBankFile }) {
  const [open, setOpen] = useState(false);
  const router=useRouter();
  const [state, generate, generating] = useActionState(
    async (_prev: { ok: boolean; error?: string; message?: string } | null, formData: FormData) =>
      createMockFromQuestionBank(formData),
    null,
  );
  useEffect(()=>{if(state?.ok)router.refresh();},[state,router]);

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "mock";

  const titleCase = (value: string) =>
    value
      .replace(/\.[a-z0-9]+$/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .slice(0, 80);

  if (!UUID.test(bank.id)) return null;

  const base = slugify(bank.file_name);
  const isXat = bank.exam_slug === "xat";

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => setOpen((v) => !v)}
        disabled={bank.status !== "parsed" || !bank.question_count}
      >
        {bank.status !== "parsed" ? "Parse first" : "Create mock"}
      </button>

      {open && bank.status === "parsed" && (
        <form action={generate} className="qb-form qb-create-form" style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={bank.id} />
          {isXat && <p className="notice">XAT uses five options. Full-length and PYQ papers require 95 questions: VALR 26, DM 21, QADI 28 and GK 20. GK has its own 10-minute part and is scored separately.</p>}
          <div className="qb-form-grid">
            {isXat && <label>XAT pattern year<select name="exam_year" defaultValue="2027"><option value="2027">2027 · 12 free unanswered questions</option><option value="2026">2026 · 8 free unanswered questions</option></select></label>}
            <label>Questions in this paper<input name="question_count" type="number" min={1} max={500} defaultValue={bank.question_count} required/><small>Must match the number of questions after filtering.</small></label>
            <label>
              Exam name
              <input name="exam_name" value={isXat ? "XAT" : "SNAP"} readOnly required />
            </label>
            <label>
              Exam slug
              <input name="exam_slug" value={isXat ? "xat" : "snap"} readOnly required />
            </label>
            <label>
              Mock name
              <input name="test_name" defaultValue={titleCase(bank.file_name)} required />
            </label>
            <label>
              Mock slug
              <input name="test_slug" defaultValue={base} required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
            </label>
            <label>
              Duration (minutes)
              <input name="duration_minutes" type="number" min={1} max={1440} defaultValue={isXat ? (bank.mock_type === "full_length" || bank.mock_type === "pyq" ? 180 : 20) : 60} required />
            </label>
            <label>
              Correct mark
              <input name="correct_mark" type="number" step="0.25" defaultValue={1} required />
            </label>
            <label>
              Wrong mark
              <input name="wrong_mark" type="number" step="0.25" defaultValue={-0.25} required />
            </label>
            <label>
              Question difficulty filter
              <select name="difficulty_filter" defaultValue="all">
                <option value="all">All difficulties</option>
                <option value="easy">Easy only</option>
                <option value="medium">Medium only</option>
                <option value="hard">Hard only</option>
              </select>
            </label>
            <label>Mock type<select name="mock_type" defaultValue={bank.mock_type??"full_length"}>{MOCK_TYPES.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
            <label>Paper difficulty<select name="difficulty" defaultValue={bank.difficulty??"medium"}>{DIFFICULTIES.map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
          </div>
          <button className="btn btn-pen" disabled={generating}>
            {generating ? "Building the mock…" : "Generate mock from these questions"}
          </button>
          {state && (
            <p className={"notice" + (state.ok ? "" : " error")} role="status">
              {state.ok ? state.message : state.error}
            </p>
          )}
        </form>
      )}
    </>
  );
}
