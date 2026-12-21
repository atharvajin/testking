import type { Exam, TestMeta } from "@/lib/types";

// Availability comes from the published catalogue, never the private bank manifest.
export function publishedExamCollections(exams: Exam[], tests: TestMeta[]) {
  return exams.filter(exam => exam.status === "live").flatMap(exam => {
    const papers = tests.filter(paper => paper.exam_id === exam.id && paper.status === "live" && paper.kind !== "personalized");
    if (!papers.length) return [];
    return [{
      exam,
      papers: papers.length,
      questions: papers.reduce((total, paper) => total + paper.total_questions, 0),
      full: papers.filter(paper => (paper.kind ?? "full") === "full").length,
      sectional: papers.filter(paper => paper.kind === "sprint").length,
      daily: papers.filter(paper => paper.kind === "daily").length,
      pyq: papers.filter(paper => paper.kind === "pyq").length,
    }];
  });
}

export type ExamCollection = ReturnType<typeof publishedExamCollections>[number];

export function collectionDescription(collection: ExamCollection) {
  return [
    [collection.full, "full-length"], [collection.sectional, "sectional"],
    [collection.daily, "daily practice"], [collection.pyq, "previous-year"],
  ].filter(([count]) => Number(count) > 0).map(([count, label]) => `${count} ${label}`).join(" · ");
}
