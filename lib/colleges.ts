export type CollegeCutoff = {
  college: string;
  exam: string;
  cutoff: number;
  percentile_low: number;
  percentile_high: number;
};

export const COLLEGE_CUTOFFS: CollegeCutoff[] = [
  { college: "SIBM Pune", exam: "snap", cutoff: 44, percentile_low: 98, percentile_high: 100 },
  { college: "SCMHRD Pune", exam: "snap", cutoff: 41, percentile_low: 96, percentile_high: 97 },
  { college: "SIIB Pune", exam: "snap", cutoff: 37, percentile_low: 93, percentile_high: 95 },
];

export function getAllColleges(examSlug: string) {
  return COLLEGE_CUTOFFS.filter((c) => c.exam === examSlug);
}

export function getCutoff(examSlug: string, college: string) {
  return COLLEGE_CUTOFFS.find((c) => c.exam === examSlug && c.college === college);
}
