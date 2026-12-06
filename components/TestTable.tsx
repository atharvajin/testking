"use client";
import Link from "next/link";
import { useState } from "react";
import { DIFFICULTIES, filterMocks, MOCK_TYPES } from "@/lib/mock-types";
import type { TestMeta, Exam } from "@/lib/types";
import type { AttemptSummary } from "@/lib/queries";

function PaperTable({
  tests,
  attempts,
}: {
  tests: TestMeta[];
  attempts: AttemptSummary[];
}) {
  return (
    <div className="table-wrap">
      <table className="data datesheet stack">
        <thead>
          <tr>
            <th scope="col">Paper</th>
            <th scope="col" className="r">
              Questions
            </th>
            <th scope="col" className="r">
              Time
            </th>
            <th scope="col" className="r">
              Your best
            </th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tests.map((t) => {
            const previous = attempts.filter((a) => a.test_id === t.id);
            const active = previous.find((a) => a.status === "in_progress");
            const submitted = previous.filter((a) => a.status === "submitted");
            const best = submitted.length
              ? Math.max(...submitted.map((a) => Number(a.score)))
              : null;
            return (
              <tr key={t.id}>
                <td>
                  {t.name}
                  <span className={`chip mock-level mock-level-${t.difficulty??"medium"}`}>{t.difficulty??"medium"}</span>
                  <span className="note">
                    {t.description || "Practice paper"}
                  </span>
                </td>
                <td className="r hide-sm">{t.total_questions}</td>
                <td className="r">{t.duration_minutes} min</td>
                <td className="r hide-sm">
                  {best === null ? (
                    <span className="muted">Not taken</span>
                  ) : (
                    best
                  )}
                </td>
                <td>
                  <span
                    className={
                      "status " +
                      (active
                        ? "progress"
                        : t.status === "live"
                          ? "live"
                          : "soon")
                    }
                  >
                    {active
                      ? "In progress"
                      : t.status === "live"
                        ? "Free"
                        : "Coming soon"}
                  </span>
                </td>
                <td className="r">
                  {t.status === "live" ? (
                    <Link
                      className="btn btn-pen btn-sm"
                      href={
                        active ? "/exam/take/" + active.id : "/tests/" + t.slug
                      }
                    >
                      {active ? "Resume" : "Start"}
                    </Link>
                  ) : (
                    <span className="muted small">Not open yet</span>
                  )}
                </td>
              </tr>
            );
          })}
          {!tests.length && (
            <tr>
              <td colSpan={6}>
                No papers are available yet. Please check back soon.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function TestTable({
  tests,
  attempts = [],
  exams = [],
  initialKind = "all",
}: {
  tests: TestMeta[];
  attempts?: AttemptSummary[];
  exams?: Pick<Exam,"id"|"name">[];
  initialKind?: string;
}) {
  const [kind,setKind]=useState(MOCK_TYPES.some(type=>type.kind===initialKind)?initialKind:"all");
  const [difficulty,setDifficulty]=useState("all");
  const [search,setSearch]=useState("");
  const [examId,setExamId]=useState("all");
  const scoped=examId==="all"?tests:tests.filter(test=>test.exam_id===examId);
  const filtered=filterMocks(scoped,kind,difficulty,search);
  const groups=MOCK_TYPES.map(type=>({label:type.label,items:filtered.filter(test=>(test.kind??"full")===type.kind)})).filter(group=>group.items.length);
  return (
    <>
      <section className="mock-browser" aria-label="Mock filters">
        <div className="mock-type-tabs"> <button aria-pressed={kind==="all"} onClick={()=>setKind("all")}>All papers <b>{scoped.length}</b></button>{MOCK_TYPES.map(type=><button key={type.kind} aria-pressed={kind===type.kind} onClick={()=>setKind(type.kind)}>{type.label} <b>{scoped.filter(test=>(test.kind??"full")===type.kind).length}</b></button>)}</div>
        <div className="mock-filter-row">{exams.length>1&&<label>Exam<select value={examId} onChange={event=>setExamId(event.target.value)}><option value="all">All exams</option>{exams.map(exam=><option key={exam.id} value={exam.id}>{exam.name}</option>)}</select></label>}<label>Find a paper<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search mocks or PYQs"/></label><label>Difficulty<select value={difficulty} onChange={event=>setDifficulty(event.target.value)}><option value="all">All difficulties</option>{DIFFICULTIES.map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label><span>{filtered.length} matching paper{filtered.length===1?"":"s"}</span></div>
      </section>
      {!groups.length && <div className="empty"><h3>No matching papers yet.</h3><p>Try another type or difficulty. Published PYQs appear in their own section.</p><button className="btn btn-quiet" onClick={()=>{setKind("all");setDifficulty("all");setSearch("");setExamId("all");}}>Reset filters</button></div>}
      {groups.map((g) => (
        <section className="block" key={g.label}>
          <h2>{g.label}</h2>
          <PaperTable tests={g.items} attempts={attempts} />
        </section>
      ))}
    </>
  );
}
