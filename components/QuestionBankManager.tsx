"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  uploadQuestionBankFile,
} from "@/lib/question-bank-actions";
import type { AdminActionResult, QuestionBankFile } from "@/lib/admin-types";
import { DIFFICULTIES } from "@/lib/mock-types";
import { CreateMockFromBank } from "@/components/CreateMockFromBank";
import { ArchiveBankButton } from "@/components/ArchiveBankButton";
import { BANK_EXAMS } from "@/lib/practice-exams";

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";

const MOCK_TYPES: { value: string; label: string; min: number }[] = [
  { value: "full_length", label: "Full-length mock test", min: 1 },
  { value: "sectional_sprint", label: "Sectional sprint", min: 1 },
  { value: "daily_practice", label: "Daily practice", min: 1 },
  { value: "pyq", label: "Previous year papers (PYQs)", min: 1 },
];

function Status({ bank }: { bank: QuestionBankFile }) {
  if (bank.status === "imported") return <span className="status live">Mock created</span>;
  if (bank.status === "failed") return <span className="status soon">Needs a clean file</span>;
  return <span className="status live">Ready · {bank.question_count} questions</span>;
}

function BankRow({ bank }: { bank: QuestionBankFile }) {
  const [createdId,setCreatedId]=useState<string|null>(null);
  const current:QuestionBankFile=createdId?{...bank,status:'imported',imported_test_id:createdId}:bank;
  return <li className="qb-row"><div className="qb-main"><b>{bank.file_name}</b><Status bank={current}/><span>{(bank.exam_slug??"snap").toUpperCase()}</span></div>{current.status==='imported'?<Link className="btn btn-quiet btn-sm" href="/exams">View in Exams</Link>:<CreateMockFromBank bank={current} onCreated={setCreatedId}/>}<ArchiveBankButton bankId={bank.id}/></li>;
}

export function QuestionBankManager({ banks,uploadOnly=false,afterUploadHref }: { banks: QuestionBankFile[];uploadOnly?:boolean;afterUploadHref?:string }) {
  const router=useRouter();
  const [state, upload, uploading] = useActionState(
    async (_prev: AdminActionResult | null, formData: FormData) => uploadQuestionBankFile(formData),
    null,
  );
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const handledUpload=useRef<AdminActionResult|null>(null);
  useEffect(()=>{
    if(!state?.ok||handledUpload.current===state)return;
    handledUpload.current=state;
    if(afterUploadHref)window.location.replace(afterUploadHref);else router.refresh();
  },[state,router,afterUploadHref]);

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
          <label className="field"><span>Exam</span><select name="exam_slug" defaultValue="snap">{BANK_EXAMS.map(exam=><option key={exam.slug} value={exam.slug}>{exam.name} · {exam.options} options</option>)}</select></label>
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
          <label className="field"><span>Paper difficulty</span><select name="difficulty" defaultValue="" required><option value="" disabled>Choose paper difficulty</option>{DIFFICULTIES.map(value=><option value={value} key={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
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

      {!uploadOnly&&<><div className="qb-list-head">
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
      )}</>}
    </div>
  );
}
