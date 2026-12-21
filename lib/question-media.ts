// A deliberately narrow internal format. This is not HTML or a Markdown renderer.
// CSVs may reference immutable assets shipped with the application, never remote URLs.
export type QuestionMediaPart = {kind:"text";text:string}|{kind:"image";src:string;width:number;height:number};
const TOKEN = /\[\[xat-image:(202[0-7])\/([a-f0-9]{64})\.webp:(\d{2,4}):(\d{2,5})\]\]/g;
export function questionMediaParts(value:string):QuestionMediaPart[] {
  const parts:QuestionMediaPart[]=[];
  let offset=0;
  for(const match of value.matchAll(TOKEN)) {
    const width=Number(match[3]),height=Number(match[4]);
    if(width<64||width>2400||height<32||height>16000)continue;
    if(match.index!>offset)parts.push({kind:"text",text:value.slice(offset,match.index)});
    parts.push({kind:"image",src:`/question-assets/xat/${match[1]}/${match[2]}.webp`,width,height});
    offset=match.index!+match[0].length;
  }
  if(offset<value.length)parts.push({kind:"text",text:value.slice(offset)});
  return parts;
}
export function hasQuestionMedia(value:string) {return questionMediaParts(value).some(part=>part.kind==="image");}

// A reserved CSV marker for the three cancelled XAT 2023 questions. The numeric
// key remains a storage placeholder; every candidate receives the mark.
export const XAT_FULL_CREDIT = "[[xat-award:2023]]";
export function hasFullCredit(stem:string) { return stem.includes(XAT_FULL_CREDIT); }
export function reviewOutcome(q:{stem:string;selectedIndex:number|null;correct_index:number}):"correct"|"wrong"|"skipped" {
  if(hasFullCredit(q.stem))return "correct";
  return q.selectedIndex===null?"skipped":q.selectedIndex===q.correct_index?"correct":"wrong";
}
