export type Responses = Record<string,number|null>;
export function draftSelection(saved:Responses,drafts:Responses,id:string) {
  const pending=Object.prototype.hasOwnProperty.call(drafts,id);
  return {pending,value:pending?drafts[id]:saved[id]};
}
export function confirmDraft(saved:Responses,drafts:Responses,id:string) {
  const {value}=draftSelection(saved,drafts,id);
  const remaining={...drafts};delete remaining[id];
  return {saved:{...saved,[id]:value??null},drafts:remaining};
}
