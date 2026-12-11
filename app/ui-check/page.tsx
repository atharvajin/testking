import { XAT_SECTIONS } from "@/lib/exam-profiles";
import { CreateMockFromBank } from "@/components/CreateMockFromBank";
import { QuestionBankManager } from "@/components/QuestionBankManager";
import { notFound } from "next/navigation";
import TestRunner from "@/components/TestRunner";
import ScoreCard from "@/components/ScoreCard";
import ResultReview from "@/components/ResultReview";
import type { ReviewItem } from "@/components/ResultReview";
import TestTable from "@/components/TestTable";
import type { TestMeta } from "@/lib/types";
import ShareResult from "@/components/ShareResult";
import { StatCards } from "@/components/boardui/StatCards";
import AccountSecurity from "@/components/AccountSecurity";
import StudyPlannerFixture from "@/components/StudyPlannerFixture";
import { indiaToday } from "@/lib/exam-calendar";
import "@/app/planner/planner.css";

export default async function UICheck({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { view } = await searchParams;
  if(view?.startsWith("planner"))return <StudyPlannerFixture today={indiaToday()} empty={view==="planner-empty"} failure={view==="planner-error"}/>;
  if(view==="student-security")return <div className="wrap page"><h1>Student security fixture</h1><AccountSecurity isAdmin={false}/></div>;
  if(view==="workspaces")return <div className="wrap page studio-analysis"><div className="page-head"><div><h1>Analysis layout fixture</h1><p>Synthetic values for checking BoardUI cards, table spacing and responsive styles.</p></div></div><section className="block"><h2>Attempt overview</h2><StatCards stats={[{label:"Score",value:"34.75 / 60"},{label:"Accuracy",value:"74.5%"},{label:"Recorded time",value:"48:30"},{label:"Average per question",value:"48.5s"},{label:"Wrong answers",value:13},{label:"Skipped",value:9}]}/><div className="analysis-outcomes"><div className="analysis-outcome-track" aria-label="38 correct, 13 wrong, 9 unattempted"><span className="outcome-correct" style={{flex:38}}/><span className="outcome-wrong" style={{flex:13}}/><span className="outcome-skipped" style={{flex:9}}/></div><ul><li>38 correct</li><li>13 wrong</li><li>9 unattempted</li></ul></div></section><section className="block"><h2>Topic breakdown</h2><div className="table-wrap"><table className="data stack"><thead><tr><th>Topic</th><th>Questions</th><th>Accuracy</th><th>Average time</th></tr></thead><tbody><tr><td data-label="Topic">Speed, distance and time</td><td data-label="Questions">8</td><td data-label="Accuracy">62.5%</td><td data-label="Average time">54s</td></tr></tbody></table></div></section></div>;
  if(view==="share")return <div className="wrap page"><h1>Synthetic sharing fixture</h1><ShareResult text="Practice fixture: 42/60. Practise with ILoveMocks."/></div>;
  const uid = (n: number) =>
    "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  if(view==="xat-admin")return <div className="wrap page"><h1>XAT admin form fixture</h1><QuestionBankManager banks={[]} uploadOnly/><CreateMockFromBank bank={{id:uid(900),exam_slug:"xat",file_name:"xat-mock-1.csv",mime_type:"text/csv",size_bytes:100,status:"parsed",question_count:95,parse_error:null,created_at:"2026-12-11T00:00:00Z",imported_test_id:null,mock_type:"full_length",difficulty:"medium"}}/></div>;
  if(view==="xat" || view==="xat-gk")return <TestRunner attemptId={uid(998)} testName="Synthetic XAT layout fixture" candidate="Test Student" sections={XAT_SECTIONS.map((s,i)=>({id:uid(100+i),slug:s.slug,name:s.name,questions:Array.from({length:s.count},(_,j)=>({id:uid(1+100*i+j),position:j+1,stem:"Synthetic five-option layout question. Which option would you choose?",options:["First option","Second option","Third option","Fourth option","Fifth option"],topic:"Layout check",difficulty:"medium"}))}))} examRules={{exam_slug:"xat",year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1}} initialAnswers={{}} initialMarked={{}} initialVisited={{}} initialTimeMs={{}} totalDurationMs={10800000} race={null} remainingSeconds={view==="xat-gk"?590:10800} submitInSeconds={0} initialTabSwitches={0} lastQuestionId={null} correctMark={1} wrongMark={-.25}/>;
  if(view==="catalogue")return <div className="wrap page"><h1>Practice catalogue fixture</h1><TestTable tests={[
    {id:uid(201),exam_id:uid(301),name:"Full mock fixture",kind:"full",difficulty:"easy"},
    {id:uid(202),exam_id:uid(301),name:"English sectional fixture",kind:"sprint",difficulty:"medium"},
    {id:uid(203),exam_id:uid(302),name:"PYQ fixture",kind:"pyq",difficulty:"hard"},
    {id:uid(204),exam_id:uid(302),name:"Daily practice fixture",kind:"daily",difficulty:"easy"},
  ].map(test=>({...test,slug:test.id,description:"Synthetic layout fixture",status:"live",total_questions:60,duration_minutes:60})) as TestMeta[]} exams={[{id:uid(301),name:"Exam A"},{id:uid(302),name:"Exam B"}]}/></div>;
  let position = 0;
  const sections = [
    ["english", "General English", 10],
    ["reasoning", "Analytical & Logical Reasoning", 20],
    ["quant", "Quantitative, DI & DS", 20],
    ["ethics", "Ethics, Morality & Values", 10],
  ].map(([slug, name, count], i) => ({
    id: uid(i + 101),
    slug: String(slug),
    name: String(name),
    question_count: Number(count),
    sort_order: i,
    questions: Array.from({ length: Number(count) }, (_, j) => ({
      id: uid(++position),
      position: j + 1,
      stem: "An item is marked 25% above its cost price, then sold at a 20% discount. If its selling price is ₹2,000, what is its cost price?",
      options: ["₹1,800", "₹1,900", "₹2,000", "₹2,100"],
      topic: "Percentages",
      difficulty: "medium",
      correct_index: 2,
      explanation:
        "Multiply the two price changes: 1.25 × 0.8 = 1. The selling price therefore equals the cost price.",
    })),
  }));
  if (view === "results") {
    const items: ReviewItem[] = sections
      .flatMap((s) => s.questions)
      .slice(0, 12)
      .map((q, i) => ({
        ...q,
        number: i + 1,
        sectionName: "General English",
        sectionSlug: "english",
        selectedIndex: i % 3 === 0 ? 2 : i % 3 === 1 ? 0 : null,
        marked: i % 4 === 0,
        attemptId: uid(999),
        timeMs: 40000 + i * 7000,
        slow: i % 5 === 0,
      }));
    return (
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1>Practice mock: your result</h1>
            <p>Synthetic layout fixture.</p>
          </div>
        </div>
        <ScoreCard
          score={34.75}
          correct={38}
          wrong={13}
          skipped={9}
          sections={[
            {
              id: "1",
              name: "English",
              total: 10,
              correct: 7,
              wrong: 2,
              score: 6.5,
            },
            {
              id: "2",
              name: "Reasoning",
              total: 20,
              correct: 12,
              wrong: 5,
              score: 10.75,
            },
            {
              id: "3",
              name: "Quant",
              total: 20,
              correct: 12,
              wrong: 4,
              score: 11,
            },
            {
              id: "4",
              name: "Ethics",
              total: 10,
              correct: 7,
              wrong: 2,
              score: 6.5,
            },
          ]}
        />
        <ResultReview items={items} />
      </div>
    );
  }
  return (
    <TestRunner
      attemptId={uid(999)}
      testName="SNAP 2026 Mock Test 1"
      candidate="Test Student"
      sections={sections}
      initialTimeMs={{}}
      totalDurationMs={3600000}
      race={null}
      initialAnswers={{ [uid(1)]: 2, [uid(3)]: 0 }}
      initialMarked={{ [uid(3)]: true, [uid(5)]: true }}
      initialVisited={{
        [uid(1)]: true,
        [uid(2)]: true,
        [uid(3)]: true,
        [uid(5)]: true,
      }}
      remainingSeconds={2580}
      submitInSeconds={0}
      initialTabSwitches={0}
      lastQuestionId={uid(1)}
      correctMark={1}
      wrongMark={-0.25}
    />
  );
}
