export const MOCK_TYPES = [
  { value: "full_length", kind: "full", label: "Full length", min: 1 },
  { value: "sectional_sprint", kind: "sprint", label: "Sectional", min: 1 },
  { value: "pyq", kind: "pyq", label: "Previous year papers (PYQs)", min: 1 },
  { value: "daily_practice", kind: "daily", label: "Daily practice", min: 1 },
] as const;
export const DIFFICULTIES = ["easy","medium","hard"] as const;
export function mockType(value: string) { return MOCK_TYPES.find(type=>type.value===value); }
export function filterMocks<T extends { name: string; description?: string|null; kind?: string; difficulty?: string }>(tests:T[],kind:string,difficulty:string,search:string):T[] {
  const query=search.trim().toLowerCase();
  return tests.filter(test=>(kind==="all"||(test.kind??"full")===kind)&&(difficulty==="all"||(test.difficulty??"medium")===difficulty)&&(!query||`${test.name} ${test.description??""}`.toLowerCase().includes(query)));
}
