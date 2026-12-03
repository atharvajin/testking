export type CollegeCutoff = {
  college: string;
  exam: string;
  cutoff: number;
};

export const COLLEGE_CUTOFFS: CollegeCutoff[] = [
  { college: "SIBM Pune", exam: "snap", cutoff: 48 },
  { college: "SCMHRD Pune", exam: "snap", cutoff: 44 },
  { college: "SIIB Pune", exam: "snap", cutoff: 40 },
];

export function getCutoff(examSlug: string, college = "SIBM Pune") {
  return COLLEGE_CUTOFFS.find((c) => c.exam === examSlug && c.college === college);
}
