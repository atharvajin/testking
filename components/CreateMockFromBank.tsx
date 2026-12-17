"use client";

import { useRef, useState, type FormEvent } from "react";
import { DIFFICULTIES, MOCK_TYPES } from "@/lib/mock-types";
import type { AdminActionResult, QuestionBankFile } from "@/lib/admin-types";
import { UUID } from "@/lib/exam";
import {XAT_EDITIONS,xatEdition} from "@/lib/exam-profiles";

export function CreateMockFromBank({ bank,onCreated }: { bank: QuestionBankFile;onCreated?:(testId:string)=>void }) {
  const [open, setOpen] = useState(false);
  const [patternYear,setPatternYear]=useState(()=>{const year=Number(bank.file_name.match(/\b(202[0-7])\b/)?.[1]);return xatEdition(year)?year:2027;});
  const edition=xatEdition(patternYear)!;
  const [state,setState]=useState<AdminActionResult|null>(null);
  const [generating,setGenerating]=useState(false);
  const busy=useRef(false);
  async function generate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy.current)return;
    const details=Object.fromEntries(new FormData(event.currentTarget).entries());
    busy.current=true;setGenerating(true);setState(null);
    try{
      const response=await fetch('/api/admin/question-banks/publish',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(details),signal:AbortSignal.timeout(30000)});
      const result=await response.json() as AdminActionResult;
      setState(result);
      // Update this bank only. A background refresh can cancel the admin's next navigation.
      if(result.ok&&result.testId)onCreated?.(result.testId);
    }catch{setState({ok:false,error:'Could not confirm publication. Refresh this page before trying again.'});}
    finally{busy.current=false;setGenerating(false);}
  }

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
        disabled={bank.status !== "parsed" || !bank.question_count || state?.ok===true}
      >
        {bank.status !== "parsed" ? "Parse first" : "Create mock"}
      </button>

      {open && bank.status === "parsed" && (
        <form onSubmit={generate} className="qb-form qb-create-form" style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={bank.id} />
          {isXat && <p className="notice">XAT {patternYear} uses five options. Full-length and PYQ MCQ practice requires VALR 26, DM {edition.counts['decision-making']}, QADI 28 and GK {edition.counts['general-knowledge']}. GK is scored separately. {edition.practiceNote}</p>}
          <div className="qb-form-grid">
            {isXat && <label>XAT pattern year<select name="exam_year" value={patternYear} onChange={event=>setPatternYear(Number(event.target.value))}>{[...XAT_EDITIONS].reverse().map(year=><option key={year} value={year}>{year} · {year===2027?12:8} free unanswered questions{year>=2022&&year<=2024?' · MCQ-only practice':''}</option>)}</select></label>}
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
              <input key={patternYear} name="duration_minutes" type="number" min={1} max={1440} defaultValue={isXat ? (bank.mock_type === "full_length" || bank.mock_type === "pyq" ? edition.minutes : 20) : 60} required />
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
          <button className="btn btn-pen" disabled={generating||state?.ok===true}>
            {generating ? "Building the mock…" : "Generate mock from these questions"}
          </button>
          {state && (
            <p className={"notice" + (state.ok ? "" : " error")} role="status">
              {state.ok ? <>Mock created. {state.message}</> : state.error}
            </p>
          )}
        </form>
      )}
    </>
  );
}
