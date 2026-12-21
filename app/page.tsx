import { examMockPath } from "@/lib/public-routes";
import { publicMetadata } from "@/lib/seo";
import Link from "next/link";
import {getCatalog} from "@/lib/catalog";
import PracticePreview from "@/components/PracticePreview";
import StudioIcon from "@/components/StudioIcon";
import StructuredData from "@/components/StructuredData";
import { homeStructuredData } from "@/lib/structured-data";
import ExamCollectionCards from "@/components/ExamCollectionCards";
import { publishedExamCollections } from "@/lib/exam-collections";

export const metadata = publicMetadata("/");

export const dynamic = "force-dynamic";

const formats = [
  {kind:"full",name:"Full-length mocks",icon:"paper",description:"The whole paper. The real time pressure. Build your exam-day confidence.",tone:"violet"},
  {kind:"sprint",name:"Sectional practice",icon:"section",description:"Give a weak section your full attention. Small sessions, focused progress.",tone:"teal"},
  {kind:"pyq",name:"Previous year papers",icon:"history",description:"Get familiar with the questions and patterns from earlier exams.",tone:"coral"},
  {kind:"daily",name:"Daily practice",icon:"daily",description:"Keep your momentum with a little practice that fits into your day.",tone:"amber"},
] as const;

const faqs = [
  ["Can I try a mock before signing up?","Yes. You can attempt SNAP Mock 1 as a guest. Create a free account when you submit to see your result, save your progress and unlock the other papers."],
  ["Which exams and practice formats are available?","The exam collections below show published papers and their counts. Choose an exam, then filter its full-length mocks, sectionals, daily practice or available PYQs by difficulty. Original practice questions are separate from authentic previous-year papers."],
  ["What happens after I submit?","You get your score, section analysis and answer explanations. Your mistake notebook helps you revisit weak concepts and build personalised practice."],
  ["What if my connection drops?","Your active attempt keeps a draft on your device and retries pending saves when you reconnect. Return in the same browser to resume within the exam time."],
  ["Is ILoveMocks an official exam website?","No. ILoveMocks is an independent practice platform. Confirm exam dates, notices and rules with the relevant exam authority."],
];

export default async function Home() {
  const catalog=await getCatalog();
  const tests=catalog.tests.filter(test=>test.status==="live");
  const liveExams=catalog.exams.filter(exam=>exam.status==="live");
  const collections=publishedExamCollections(catalog.exams, catalog.tests);
  const guestPaper=tests.find(test=>test.slug==="snap-mock-1");
  const questionCount=tests.reduce((count,test)=>count+test.total_questions,0);

  return <div className="studio-home">
    <StructuredData data={homeStructuredData}/>
    <section className="studio-hero wrap" aria-labelledby="hero-title">
      <div className="studio-hero-copy">
        <h1 id="hero-title">Mock tests that make revision count</h1>
        <p className="studio-lead">Practise for your exam, review the questions you missed, and try fresh questions on the concepts you need to strengthen.</p>
        <div className="studio-hero-actions"><Link data-heatmap-label="Find your mock" href="/exams" className="btn btn-pen btn-lg">Find your mock <StudioIcon name="search"/></Link>{guestPaper&&<Link data-heatmap-label="Try Mock 1" href={"/tests/"+guestPaper.slug} className="btn btn-ghost btn-lg">Try Mock 1</Link>}</div>
        <p className="studio-trial-note">Try SNAP Mock 1 as a guest. Create an account to see your result.</p>
        <div className="studio-catalogue-facts" aria-label="Published practice catalogue"><div><strong>{tests.length.toLocaleString("en-IN")}</strong><span>papers ready to attempt</span></div><div><strong>{questionCount.toLocaleString("en-IN")}</strong><span>questions to work through</span></div></div>
      </div>
      <PracticePreview/>
    </section>

    <section className="studio-discover wrap" aria-labelledby="discover-title">
      <div><h2 id="discover-title">What are you preparing for?</h2><p>Find a paper that fits today’s goal.</p></div>
      <form action="/exams" method="get" className="studio-search"><label className="sr-only" htmlFor="home-paper-search">Search mocks or PYQs</label><StudioIcon name="search"/><input id="home-paper-search" name="q" type="search" placeholder="Search mocks or PYQs" maxLength={120}/><button className="btn btn-pen" type="submit">Find papers</button></form>
      {liveExams.length>0&&<div className="studio-exam-links"><span>Explore your exam</span>{liveExams.slice(0,6).map(exam=><Link href={examMockPath(exam.slug)} key={exam.id}>{exam.name}</Link>)}<Link href="/exams">All exams</Link></div>}
    </section>

    <section className="studio-section wrap" aria-labelledby="formats-title">
      <div className="studio-section-heading"><div><h2 id="formats-title">Your goal. Your kind of practice.</h2><p>Some days need the full challenge. Others need a focused fifteen minutes.</p></div><Link href="/exams" className="studio-text-link">Explore all papers</Link></div>
      <div className="studio-formats">{formats.map(format=>{
        const count=tests.filter(test=>(test.kind??"full")===format.kind).length;
        return <Link href={"/exams?type="+format.kind} className={`studio-format studio-tone-${format.tone}`} key={format.kind}><span className="studio-format-icon"><StudioIcon name={format.icon}/></span><span className="studio-format-count">{count?`${count} available`:"No papers yet"}</span><h3>{format.name}</h3><p>{format.description}</p><span className="studio-format-action">Find your paper <span aria-hidden="true">↗</span></span></Link>;
      })}</div>
    </section>

    {collections.length>0&&<section className="studio-section wrap" aria-labelledby="exam-collections-title">
      <div className="studio-section-heading"><div><h2 id="exam-collections-title">Practice by exam</h2><p>Choose your exam first, then find the right format and difficulty. Counts include published papers only.</p></div><Link className="studio-text-link" href="/guides">Explore exam guides</Link></div>
      <ExamCollectionCards collections={collections}/>
    </section>}

    <section className="studio-section wrap" aria-labelledby="progress-title">
      <div className="studio-section-heading"><div><h2 id="progress-title">The real progress happens after submit.</h2><p>Keep the insights. Work on the gaps. Give your next attempt a head start.</p></div></div>
      <div className="studio-tools">
        <article className="studio-notebook-feature"><div className="studio-tool-copy"><span className="studio-tool-icon"><StudioIcon name="notebook"/></span><h3>Turn “I got it wrong” into “I’ve got this.”</h3><p>Your incorrect answers collect in your notebook. Revisit the concept, then build a personalised mock with new questions on the same ideas.</p><Link href="/notebook" className="btn btn-pen">Open your notebook</Link></div><div className="studio-notebook-visual" aria-label="How notebook practice works"><div className="notebook-example"><span className="notebook-example-label">A mistake worth revisiting</span><strong>Speed, distance &amp; time</strong><span className="notebook-concept">Convert the units before you calculate.</span></div><span className="notebook-connector" aria-hidden="true">↓</span><div className="notebook-example notebook-example-new"><StudioIcon name="daily"/><div><strong>Same concept. A fresh question.</strong><span>Personalised practice from your notebook</span></div></div></div></article>
        <div className="studio-tool-stack"><article className="studio-small-tool studio-calendar-feature"><StudioIcon name="calendar"/><h3>Keep exam day in sight.</h3><p>Follow the exams you care about. Notices, admit cards and key dates, together.</p><Link href="/calendar" className="studio-text-link">Explore the calendar</Link></article><article className="studio-small-tool studio-race-feature"><StudioIcon name="race"/><h3>Meet your next personal best.</h3><p>Race a previous run and understand where your pace changed. Improve one question at a time.</p><Link href="/dashboard" className="studio-text-link">See your progress</Link></article></div>
      </div>
    </section>

    <section className="studio-routine" aria-labelledby="routine-title"><div className="wrap"><h2 id="routine-title">A simple rhythm. Better every time.</h2><div className="studio-routine-grid">{[["1","Take the challenge","Choose a paper and give it your best, under real exam timing."],["2","Find your next improvement","Review the answers, concepts and time spent on each question."],["3","Come back stronger","Practise your weak spots, then take the next mock."]].map(([number,title,description])=><article key={number}><span className="studio-step-number">{number}</span><div><h3>{title}</h3><p>{description}</p></div></article>)}</div></div></section>

    <section className="studio-section studio-faq wrap" aria-labelledby="faq-title"><div><h2 id="faq-title">A few things you might be wondering.</h2><p>Less uncertainty. More time to practise.</p></div><div>{faqs.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></section>

    <section className="wrap studio-final"><div><h2>Choose your next mock</h2><p>Find a full paper, a section or a short practice session for your exam.</p></div><Link data-heatmap-label="Find your next mock" href="/exams" className="btn btn-lg">Find your next mock</Link></section>
  </div>;
}
