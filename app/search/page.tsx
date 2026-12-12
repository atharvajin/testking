import Link from "next/link";
import { Search } from "lucide-react";
import { getCatalog } from "@/lib/catalog";
import { searchSite } from "@/lib/site-search";
import { PRIVATE_METADATA } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export const metadata = { ...PRIVATE_METADATA, title: "Search iLoveMocks" };
export default async function SearchPage({searchParams}:{searchParams:Promise<{q?:string|string[]}>}) {
  const params=await searchParams;
  const query=typeof params.q==="string"?params.q.trim().slice(0,120):"";
  const catalog=query?await getCatalog():{exams:[],tests:[]};
  const results=searchSite(query,catalog.exams,catalog.tests);
  return <div className="wrap page site-search-page"><h1>Search iLoveMocks</h1><p className="lead">Find mocks, exam guides, dates and useful pages.</p>
    <form action="/search" method="get" className="site-search-form"><Field><FieldLabel htmlFor="site-search-query">What are you looking for?</FieldLabel><Input id="site-search-query" name="q" type="search" defaultValue={query} placeholder="Try XAT syllabus, SNAP or exam dates" maxLength={120}/></Field><Button type="submit"><Search data-icon="inline-start"/>Search</Button></form>
    {!query?<section className="block"><h2>Popular starting points</h2><div className="cta-row"><Link href="/exams">Mock tests</Link><Link href="/guides">Exam guides</Link><Link href="/calendar">Exam dates</Link><Link href="/contact">Contact support</Link></div></section>:<section className="block" aria-label="Search results"><p role="status">{results.length} result{results.length===1?"":"s"} for “{query}”</p>{results.length?<ol className="site-search-results">{results.map(result=><li key={result.href}><span className="muted small">{result.kind}</span><h2><Link href={result.href}>{result.title}</Link></h2><p>{result.description}</p></li>)}</ol>:<div className="empty"><h2>No matches yet.</h2><p>Try an exam name or a shorter phrase. Personal results and question answers are kept out of search.</p><Link className="btn btn-ghost" href="/search">Clear search</Link></div>}</section>}
  </div>;
}
