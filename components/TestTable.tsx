"use client";
import Link from "next/link";
import {Suspense,use,useState} from "react";
import {DIFFICULTIES,filterMocks,MOCK_TYPES} from "@/lib/mock-types";
import {GUEST_MOCK_SLUG} from "@/lib/guest-access";
import type {TestMeta,Exam} from "@/lib/types";
import type {AttemptSummary} from "@/lib/queries";
import StudioIcon from "@/components/StudioIcon";

const typeIcons={full:"paper",sprint:"section",pyq:"history",daily:"daily",personalized:"paper"} as const;

function PaperTable({tests,attempts}:{tests:TestMeta[];attempts:AttemptSummary[]}) {
  return <div className="studio-paper-list">{tests.map(test=>{
    const previous=attempts.filter(attempt=>attempt.test_id===test.id);
    const active=previous.find(attempt=>attempt.status==="in_progress");
    const submitted=previous.filter(attempt=>attempt.status==="submitted");
    const best=submitted.length?Math.max(...submitted.map(attempt=>Number(attempt.score))):null;
    const difficulty=test.difficulty??"medium";
    const guest=test.slug===GUEST_MOCK_SLUG;
    const action=active?"Resume":guest?"Try as guest":"Start mock";
    const href=active?"/exam/take/"+active.id:"/tests/"+test.slug;
    return <article className="studio-paper-row" key={test.id}>
      <span className="studio-paper-icon"><StudioIcon name={typeIcons[test.kind??"full"]}/></span>
      <div className="studio-paper-info"><div className="studio-paper-title"><h3>{test.status==="live"?<Link href={href}>{test.name}</Link>:test.name}</h3><span className={`chip mock-level mock-level-${difficulty}`}>{difficulty}</span></div><p>{test.description||"A focused step towards your next exam."}</p><dl className="studio-paper-meta"><div><dt>Questions</dt><dd>{test.total_questions}</dd></div><div><dt>Duration</dt><dd>{test.duration_minutes} min</dd></div>{best!==null&&<div><dt>Your best</dt><dd>{best}</dd></div>}</dl></div>
      <div className="studio-paper-action"><span className={`status ${active?"progress":test.status==="live"?"live":"soon"}`}>{active?"In progress":test.status!=="live"?"Coming soon":guest?"Guest access":"Free account required"}</span>{test.status==="live"&&<Link className="btn btn-pen btn-sm" href={href} aria-label={`${action}: ${test.name}`}>{action}</Link>}</div>
    </article>;
  })}</div>;
}

function ProgressPapers({tests,progress}:{tests:TestMeta[];progress:Promise<AttemptSummary[]|null>}) {
  const attempts=use(progress);
  return <>{attempts===null&&<p className="muted">Saved progress is unavailable. Open a paper to check your attempt.</p>}<PaperTable tests={tests} attempts={attempts??[]}/></>;
}

export default function TestTable({tests,attempts=[],progress,exams=[],initialKind="all",initialSearch=""}:{tests:TestMeta[];attempts?:AttemptSummary[];progress?:Promise<AttemptSummary[]|null>;exams?:Pick<Exam,"id"|"name">[];initialKind?:string;initialSearch?:string}) {
  const [kind,setKind]=useState(MOCK_TYPES.some(type=>type.kind===initialKind)?initialKind:"all");
  const [difficulty,setDifficulty]=useState("all");
  const [search,setSearch]=useState(initialSearch.slice(0,120));
  const [examId,setExamId]=useState("all");
  const scoped=examId==="all"?tests:tests.filter(test=>test.exam_id===examId);
  const filtered=filterMocks(scoped,kind,difficulty,search);
  const formatCount=(value:string)=>scoped.filter(test=>(test.kind??"full")===value).length;
  const noPyqs=kind==="pyq"&&formatCount("pyq")===0;
  const groups=MOCK_TYPES.map(type=>({...type,items:filtered.filter(test=>(test.kind??"full")===type.kind)})).filter(group=>group.items.length);
  const reset=()=>{setKind("all");setDifficulty("all");setSearch("");setExamId("all");};
  const hasFilters=kind!=="all"||difficulty!=="all"||search!==""||examId!=="all";

  return <>
    <section className="mock-browser" aria-label="Mock filters">
      <div className="mock-type-tabs" role="group" aria-label="Practice format"><button data-heatmap-label="All papers" type="button" aria-pressed={kind==="all"} aria-label={`All papers: ${scoped.length}`} onClick={()=>setKind("all")}>All papers <b>{scoped.length}</b></button>{MOCK_TYPES.map(type=><button data-heatmap-label={type.kind==="pyq"?"PYQs":type.label} type="button" key={type.kind} aria-pressed={kind===type.kind} aria-label={`${type.kind==="pyq"?"PYQs":type.label}: ${formatCount(type.kind)} papers`} onClick={()=>setKind(type.kind)}><StudioIcon name={typeIcons[type.kind]}/>{type.kind==="pyq"?"PYQs":type.label}<b>{formatCount(type.kind)}</b></button>)}</div>
      <div className="mock-filter-row"><label className="mock-format-mobile">Practice format<select value={kind} onChange={event=>setKind(event.target.value)}><option value="all">All papers ({scoped.length})</option>{MOCK_TYPES.map(type=><option key={type.kind} value={type.kind}>{type.kind==="pyq"?"PYQs":type.label} ({formatCount(type.kind)})</option>)}</select></label><label className="mock-search">Find a paper<span><StudioIcon name="search"/><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search mocks or PYQs" maxLength={120}/></span></label>{exams.length>1&&<label>Exam<select value={examId} onChange={event=>setExamId(event.target.value)}><option value="all">All exams</option>{exams.map(exam=><option key={exam.id} value={exam.id}>{exam.name}</option>)}</select></label>}<label>Difficulty<select value={difficulty} onChange={event=>setDifficulty(event.target.value)}><option value="all">All difficulties</option>{DIFFICULTIES.map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label></div>
      <div className="mock-filter-summary"><span role="status">{filtered.length} matching paper{filtered.length===1?"":"s"}</span>{hasFilters&&<button type="button" onClick={reset}>Reset filters</button>}</div>
    </section>
    {!groups.length&&<div className="empty studio-empty"><StudioIcon name="search"/><h2>{noPyqs?"No previous-year papers yet.":"No papers match just yet."}</h2><p>{noPyqs?"You can still practise with full mocks and sectional tests.":"Try a different exam, practice format or difficulty."}</p><button type="button" className="btn btn-quiet" onClick={reset}>{noPyqs?"Browse available papers":"Reset filters"}</button></div>}
    {groups.map(group=><section className="studio-paper-group" key={group.kind} aria-label={group.label}><header><h2><StudioIcon name={typeIcons[group.kind]}/>{group.label}</h2><span>{group.items.length} paper{group.items.length===1?"":"s"}</span></header>{progress?<Suspense fallback={<><p className="muted" role="status">Checking saved progress…</p><PaperTable tests={group.items} attempts={[]}/></>}><ProgressPapers tests={group.items} progress={progress}/></Suspense>:<PaperTable tests={group.items} attempts={attempts}/>}</section>)}
  </>;
}
