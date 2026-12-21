"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { checkBankUpload, sendBankUpload } from "@/lib/question-bank-upload-client";
import type { AdminActionResult, QuestionBankFile } from "@/lib/admin-types";
import { DIFFICULTIES } from "@/lib/mock-types";
import { CreateMockFromBank } from "@/components/CreateMockFromBank";
import { ArchiveBankButton } from "@/components/ArchiveBankButton";
import { BANK_EXAMS } from "@/lib/practice-exams";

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
  const [state, setState] = useState<AdminActionResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const busy = useRef(false);
  const request = useRef<FormData | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const navigated = useRef<AdminActionResult | null>(null);
  useEffect(() => {
    if (!state?.ok || uploading || navigated.current === state) return;
    navigated.current = state;
    // Commit the saved message and clear aria-busy before starting a browser
    // navigation. A slow next document must not leave the old form spinning.
    window.location.replace(afterUploadHref || "/admin/question-banks");
  }, [state, uploading, afterUploadHref]);
  const complete = (result: AdminActionResult) => {
    setState(result);
    if (!result.ok) {
      if (!result.unconfirmed) request.current = null;
      return;
    }
    request.current = null;
    if (fileInput.current) fileInput.current.value = "";
    setFileName(null);
    // The effect navigates after this acknowledgement has reached the DOM.
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    const form = request.current ?? new FormData(event.currentTarget);
    if (!form.has("upload_id")) form.set("upload_id", crypto.randomUUID());
    request.current = form;
    busy.current = true;
    setUploading(true);
    setState(null);
    try { complete(await sendBankUpload(form)); }
    finally { busy.current = false; setUploading(false); }
  };
  const check = async () => {
    if (busy.current || !request.current) return;
    busy.current = true;
    setUploading(true);
    try { complete(await checkBankUpload(String(request.current.get("upload_id")))); }
    finally { busy.current = false; setUploading(false); }
  };

  return (
    <div className="qb-manager">
      <form onSubmit={submit} action="/api/admin/question-banks/upload" method="post" encType="multipart/form-data" className="qb-drop" aria-busy={uploading}>
        <fieldset disabled={uploading || state?.unconfirmed === true} style={{border:0,padding:0,margin:0,minWidth:0,display:"contents"}}>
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
              request.current = null;
              setState(null);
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
        </fieldset>
        <button type="submit" className="btn btn-pen" disabled={uploading || !fileName}>
          {uploading ? "Saving question bank…" : state?.unconfirmed ? "Retry this upload safely" : "Upload question bank"}
        </button>
        {state?.unconfirmed && <button type="button" className="btn btn-quiet" onClick={check} disabled={uploading}>Check upload status</button>}
        {state && (
          <p className={"notice" + (state.ok ? "" : " error")} role={state.ok ? "status" : "alert"}>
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
