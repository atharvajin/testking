import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getAttemptsForUser } from "@/lib/queries";
import { getUserIncorrectQuestions } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Practice planner", description: "Plan your mocks, review mistakes and build a practice routine for any exam." };

export default async function PlannerPage() {
  const {data:{user}}=await getUser();
  if(!user)redirect("/login?next=/planner");
  const [attempts,mistakes]=await Promise.all([getAttemptsForUser(),getUserIncorrectQuestions()]);
  const completed=attempts.filter(attempt=>attempt.status==="submitted");
  const active=attempts.find(attempt=>attempt.status==="in_progress");
  const latest=completed[0];
  const mistakeCount=mistakes.ok?(mistakes.questions??[]).length:0;
  const stages=[
    {title:"Set your baseline",description:"Choose an exam and take a full mock under its own time limit. Follow that paper’s instructions and marking rules.",href:active?"/exam/take/"+active.id:"/exams",action:active?"Resume your mock":"Choose a mock",items:["Choose the exam you are preparing for","Read the paper’s duration and marking rules","Complete the mock without distractions"]},
    {title:"Understand every mistake",description:"Review wrong answers and questions that took too long. Find the concept or decision that cost you marks.",href:latest?"/analysis/"+latest.id:"/notebook",action:latest?"Analyze latest mock":"Open notebook",items:["Read the explanation before reattempting","Identify weak concepts and time sinks","Add focused revision to your next session"]},
    {title:"Practise, then check again",description:"Use sectional tests, daily practice or a personalized mock to check your understanding before taking another full paper.",href:mistakeCount?"/personalized-mock/create":"/exams",action:mistakeCount?"Build a personalized mock":"Find practice papers",items:["Work on your weakest concepts","Try fresh questions on those concepts","Compare progress within the same exam"]},
  ];
  return <div className="wrap page studio-planner">
    <div className="page-head"><div><span className="chip">Your practice routine</span><h1>Make every mock count.</h1><p>Prepare for your chosen exams with a cycle of practice, review and focused improvement.</p></div><Link className="btn btn-ghost" href="/calendar">Plan around exam dates</Link></div>
    <section className="block stats" aria-label="Practice progress"><div><b>{completed.length}</b><span>Mocks completed</span></div><div><b>{mistakeCount}</b><span>Questions to revisit</span></div><div><b>{active?"In progress":"Ready"}</b><span>Your next session</span></div></section>
    <div className="planner-grid">{stages.map((stage,index)=><section key={stage.title} className="planner-card"><span className="chip">Step {index+1}</span><h2>{stage.title}</h2><p>{stage.description}</p><ul>{stage.items.map(item=><li key={item}>{item}</li>)}</ul><Link className="btn btn-pen" href={stage.href}>{stage.action}</Link></section>)}</div>
    {latest&&<section className="block nudge"><div><h2>Continue from your latest mock</h2><p>Review this paper’s result and timing before deciding what to practise next. Scores from different exam patterns are not directly comparable.</p></div><Link className="btn btn-ghost" href={"/results/"+latest.id}>Review result</Link></section>}
    <section className="block nudge"><div><h2>Keep important dates in view</h2><p>Select multiple exams in Calendar to follow application notices, admit cards, exam dates and results.</p></div><Link className="btn btn-pen" href="/calendar">Open Calendar</Link></section>
  </div>;
}
