import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import ts from "typescript";

function load(path,modules={}) {
  const {outputText}=ts.transpileModule(readFileSync(new URL(path,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const exports={};runInNewContext(outputText,{exports,TextEncoder,require:name=>modules[name]});return exports;
}
const calendar=load("../lib/exam-calendar.ts");
const {CALENDAR_EXAMS:exams,CALENDAR_EVENTS:events}=load("../lib/exam-calendar-data.ts",{"@/lib/exam-calendar":calendar});
test("countdowns follow Indian calendar days across UTC midnight, leap days, and year boundaries",()=>{
  assert.equal(calendar.indiaToday(new Date("2026-12-05T19:00:00Z")),"2026-12-06");
  assert.equal(calendar.daysUntil("2027-01-01","2026-12-31"),1);
  assert.equal(calendar.daysUntil("2028-03-01","2028-02-28"),2);
  assert.equal(calendar.countdown("2026-12-15","2026-12-05"),"10 days to go");
  assert.equal(calendar.countdown("2026-12-05","2026-12-05"),"Today");
  assert.equal(calendar.countdown("2026-12-04","2026-12-05"),"1 day ago");
});
test("month grids start on Monday and include contiguous dates across year changes",()=>{
  const dates=calendar.monthDays("2027-01");
  assert.equal(dates.length,42);assert.equal(dates[0],"2026-12-28");
  assert.equal(calendar.shiftMonth("2026-12",1),"2027-01");
  assert.equal(calendar.shiftMonth("2027-01",-1),"2026-12");
  for(let i=1;i<dates.length;i++)assert.equal(calendar.daysUntil(dates[i],dates[i-1]),1);
});
test("stored exam selections preserve multiple choices, remove stale IDs, and allow clearing",()=>{
  assert.deepEqual(Array.from(calendar.normalizeExamSelection(["snap-2026","xat-2027","snap-2026","obsolete",42],exams)),["snap-2026","xat-2027"]);
  assert.equal(calendar.normalizeExamSelection({},exams),null);
  assert.equal(calendar.normalizeExamSelection([],exams).length,0);
});
test("published calendar records have unique IDs, valid dates, matching exams, and official source links",()=>{
  assert.equal(new Set(events.map(event=>event.id)).size,events.length);
  const ids=new Set(exams.map(exam=>exam.id));
  for(const event of events){
    assert.ok(ids.has(event.examId));
    assert.match(event.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new Date(event.date+"T00:00:00Z").toISOString().slice(0,10),event.date);
    assert.ok(new URL(event.sourceUrl).protocol==="https:");
  }
  assert.equal(events.find(event=>event.id==="xat-2027-admit").tentative,true);
  assert.ok(calendar.pendingMilestones("gate-2027",events).includes("admit-card"));
  assert.equal(events.some(event=>event.examId==="neet-2027"),false);
});
test("multi-day milestones cover both ends without spilling into the following day",()=>{
  const event={date:"2027-01-20",endDate:"2027-01-22"};
  assert.equal(calendar.eventOnDay(event,"2027-01-20"),true);
  assert.equal(calendar.eventOnDay(event,"2027-01-22"),true);
  assert.equal(calendar.eventOnDay(event,"2027-01-23"),false);
});
test("calendar exports use exclusive all-day ends, stable IDs, tentative status, and valid UTF-8 line folding",()=>{
  const fixture={...events[0],title:"Admit, card; details\n"+"परीक्षा ".repeat(35),date:"2026-12-31",tentative:true};
  const ics=calendar.calendarIcs([fixture],exams,new Date("2026-12-05T06:00:00Z"));
  const unfolded=ics.replace(/\r\n /g,"");
  assert.ok(unfolded.includes("DTSTART;VALUE=DATE:20261231"));
  assert.ok(unfolded.includes("DTEND;VALUE=DATE:20270101"));
  assert.ok(unfolded.includes("STATUS:TENTATIVE"));
  assert.ok(unfolded.includes("Admit\\, card\\; details\\n"));
  assert.ok(unfolded.includes(`UID:${fixture.id}@calendar.testking`));
  for(const line of ics.split("\r\n"))assert.ok(new TextEncoder().encode(line).length<=75);
});
