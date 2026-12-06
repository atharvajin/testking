"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createMockFromQuestionBank,
  deleteQuestionBank,
  uploadQuestionBankFile,
} from "@/lib/question-bank-actions";
import type { AdminActionResult, QuestionBankFile } from "@/lib/admin-types";
import { DIFFICULTIES } from "@/lib/mock-types";

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";

const MOCK_TYPES: { value: string; label: string; min: number }[] = [
  { value: "full_length", label: "Full-length mock test", min: 60 },
  { value: "sectional_sprint", label: "Sectional sprint", min: 20 },
  { value: "daily_practice", label: "Daily practice", min: 10 },
  { value: "pyq", label: "Previous year papers (PYQs)", min: 1 },
];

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

function Status({ bank }: { bank: QuestionBankFile }) {
  if (bank.status === "imported") return <span className="status live">Mock created</span>;
  if (bank.status === "failed") return <span className="status soon">Needs a clean file</span>;
  return <span className="status live">Ready · {bank.question_count} questions</span>;
}

function BankRow({ bank }: { bank: QuestionBankFile }) {
  const [open, setOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  const router = useRouter();
  const base = slugify(bank.file_name);
  const [state, generate, generating] = useActionState(
    async (_prev: AdminActionResult | null, formData: FormData) => createMockFromQuestionBank(formData),
    null,
  );

  const remove = () =>
    startDelete(async () => {
      const result = await deleteQuestionBank(bank.id);
      if (result.ok) router.refresh();
    });

  return (
    <li className="qb-row">
      <div className="qb-main">
        <span className="qb-icon" aria-hidden="true">
          {bank.mime_type.includes("pdf") ? "📕" : bank.mime_type.includes("word") ? "📘" : "🧾"}
        </span>
        <div className="qb-meta">
          <b className="qb-name">{bank.file_name}</b>
          <span className="qb-sub">
            {size(bank.size_bytes)} · uploaded {date(bank.created_at)}
          </span>
          {bank.parse_error && <span className="qb-error">{bank.parse_error}</span>}
        </div>
        <Status bank={bank} />
      </div>

      <div className="qb-actions">
        {bank.question_count > 0 && (
          <button type="button" className="btn btn-pen btn-sm" onClick={() => setOpen((v) => !v)}>
            {open ? "Close" : "Create mock"}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>

      {open && (
        <form action={generate} className="qb-form">
          <input type="hidden" name="id" value={bank.id} />
          <div className="qb-form-grid">
            <label>
              Exam name
              <input name="exam_name" placeholder="Exam name" required />
            </label>
            <label>
              Exam slug
              <input name="exam_slug" placeholder="exam-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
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
              <input name="duration_minutes" type="number" min={1} max={1440} defaultValue={60} required />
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
            <label>Paper difficulty<select name="difficulty" defaultValue={bank.difficulty??"medium"}>{DIFFICULTIES.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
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
    </li>
  );
}

export function QuestionBankManager({ banks }: { banks: QuestionBankFile[] }) {
  const router=useRouter();
  const [state, upload, uploading] = useActionState(
    async (_prev: AdminActionResult | null, formData: FormData) => uploadQuestionBankFile(formData),
    null,
  );
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  useEffect(()=>{if(state?.ok)router.refresh();},[state,router]);

  return (
    <div className="qb-manager">
      <form action={upload} className="qb-drop">
        <div className="qb-drop-icon" aria-hidden="true">
          ⬆️
        </div>
        <div>
          <b>Upload a question bank</b>
          <p className="muted small">
            CSV only. We read the questions and keep the file, then you can build a mock from it.
          </p>
          <label className="field">
            <span>Mock type</span>
            <select name="mock_type" defaultValue="full_length" required>
              {MOCK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} ({t.min} questions min)
                </option>
              ))}
            </select>
          </label>
          <label className="field"><span>Paper difficulty</span><select name="difficulty" defaultValue="medium" required>{DIFFICULTIES.map(value=><option value={value} key={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
        </div>
        <div className="qb-file-row">
          <input
            ref={fileInput}
            className="qb-file"
            type="file"
            name="file"
            accept=".csv"
            required
            onChange={(e) => {
              const file = (e.target as HTMLInputElement).files?.[0];
              setFileName(file ? file.name : null);
            }}
          />
          <button
            type="button"
            className="btn btn-pen qb-browse-btn"
            onClick={() => fileInput.current?.click()}
          >
            {fileName ? `Choose file: ${fileName}` : "Choose file"}
          </button>
        </div>
        <button className="btn btn-pen" disabled={uploading || !fileName}>
          {uploading ? "Reading the file…" : "Upload question bank"}
        </button>
        {state && (
          <p className={"notice" + (state.ok ? "" : " error")} role="status">
            {state.ok ? state.message : state.error}
          </p>
        )}
      </form>

      <div className="qb-list-head">
        <h3>Question banks</h3>
        <span className="muted small">{banks.length} file{banks.length === 1 ? "" : "s"}</span>
      </div>
      {banks.length ? (
        <ul className="qb-list">
          {banks.map((bank) => (
            <BankRow key={bank.id} bank={bank} />
          ))}
        </ul>
      ) : (
        <p className="muted small">No question banks yet. Upload one above.</p>
      )}
    </div>
  );
}
