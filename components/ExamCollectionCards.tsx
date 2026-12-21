import Link from "next/link";
import { collectionDescription, type ExamCollection } from "@/lib/exam-collections";
import { practiceExam } from "@/lib/practice-exams";
import { examMockPath } from "@/lib/public-routes";

export default function ExamCollectionCards({ collections }: { collections: ExamCollection[] }) {
  return <div className="exam-grid">{collections.map(collection => {
    const { exam } = collection;
    const profile = practiceExam(exam.slug);
    return <article className="sheet pad" key={exam.id}>
      <h3><Link href={examMockPath(exam.slug)}>{exam.name}</Link></h3>
      <p>{collectionDescription(collection)}</p>
      <p className="muted small">{collection.papers} papers · {collection.questions} questions{profile ? ` · ${profile.year} practice pattern` : ""}</p>
      <Link className="studio-text-link" href={examMockPath(exam.slug)}>Browse {exam.name} papers</Link>
      {profile && <p className="small"><Link href={`/${exam.slug}-exam-pattern`}>Pattern and marking</Link> · <Link href={`/${exam.slug}-syllabus`}>Syllabus checklist</Link></p>}
    </article>;
  })}</div>;
}
