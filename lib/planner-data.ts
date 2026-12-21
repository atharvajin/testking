import { createClient } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/catalog";
import { CALENDAR_EXAMS, CALENDAR_EVENTS } from "@/lib/exam-calendar-data";
import { EMPTY_PLANNER, validatePlanner, type PlannerContext, type PlannerState, type PlannerExam } from "@/lib/planner";
import { indiaToday, isCalendarWindow } from "@/lib/exam-calendar";
import { practiceExam } from "@/lib/practice-exams";

export async function getPlannerExams() {
  const catalog = await getCatalog();
  const today = indiaToday();
  const exams: PlannerExam[] = catalog.exams.map(exam => ({ slug: exam.slug, name: exam.name, available: exam.status === "live" && catalog.tests.some(paper => paper.exam_id === exam.id && paper.status === "live"), sections: [] }));
  for (const source of CALENDAR_EXAMS) {
    const slug = source.id.replace(/-20\d{2}$/, "");
    let exam = exams.find(exam => exam.slug === slug);
    if (!exam) { exam = { slug, name: source.shortName, sections: [], available: false }; exams.push(exam); }
    const event = CALENDAR_EVENTS.filter(event => event.examId === source.id && event.kind === "exam" && !isCalendarWindow(event) && event.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    Object.assign(exam, { calendarId: source.id, ...(event ? { examDate: event.date, tentative: event.tentative === true } : {}) });
  }
  for (const exam of exams) {
    const examId = catalog.exams.find(item => item.slug === exam.slug)?.id;
    const paper = catalog.tests.find(paper => paper.exam_id === examId && paper.kind === "full") ?? catalog.tests.find(paper => paper.exam_id === examId);
    exam.sections = paper ? catalog.sections.filter(section => section.test_id === paper.id).map(section => section.name) : [];
    if (!exam.sections.length) exam.sections = practiceExam(exam.slug)?.sections.map(section=>section.name) ?? (exam.slug === "xat" ? ["Verbal Ability & Logical Reasoning", "Decision Making", "Quantitative Aptitude & DI", "General Knowledge"] : exam.slug === "snap" ? ["General English", "Analytical & Logical Reasoning", "Quantitative Aptitude"] : ["Core concepts", "Timed practice", "Revision"]);
  }
  return { exams, catalog };
}

export async function getPlannerData(userId: string) {
  const supabase = await createClient();
  const [catalogResult, planResult, attemptsResult, mistakesResult] = await Promise.allSettled([
    getPlannerExams(),
    supabase.from("study_plans").select("preferences,tasks,revision").eq("user_id", userId).maybeSingle(),
    supabase.from("attempts").select("id,test_id,status,started_at,submitted_at,deadline_at,tests(name,exam_id)").eq("user_id", userId).or("session_id.is.null,session_id.not.like.dummy-session-%").order("started_at", { ascending: false }).limit(200),
    supabase.from("user_incorrect_questions").select("test_id,topic:question->>topic,sub_topic:question->>sub_topic,tests(exam_id)").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
  ]);
  if (catalogResult.status === "rejected") throw Error("Could not load exam choices. Please reload the planner.");
  const { exams, catalog } = catalogResult.value;
  const historyAvailable = attemptsResult.status === "fulfilled" && !attemptsResult.value.error;
  const mistakesAvailable = mistakesResult.status === "fulfilled" && !mistakesResult.value.error;
  const attempts = attemptsResult.status === "fulfilled" ? attemptsResult.value.data ?? [] : [];
  const mistakes = mistakesResult.status === "fulfilled" ? mistakesResult.value.data ?? [] : [];
  const examSlug = (id: string) => catalog.exams.find(exam => exam.id === id)?.slug ?? "";
  const context: PlannerContext = {
    exams, historyAvailable, mistakesAvailable,
    attempts: attempts.map(attempt => {
      const paper = Array.isArray(attempt.tests) ? attempt.tests[0] : attempt.tests;
      return { id: attempt.id, testId: attempt.test_id, exam: examSlug(paper?.exam_id), name: paper?.name ?? "Mock", status: attempt.status, startedAt: attempt.started_at, submittedAt: attempt.submitted_at, deadline: attempt.deadline_at };
    }),
    mistakes: mistakes.map(mistake => {
      const paper = Array.isArray(mistake.tests) ? mistake.tests[0] : mistake.tests;
      return { exam: examSlug(paper?.exam_id), topic: mistake.sub_topic || mistake.topic || "Untagged concepts" };
    }),
    papers: catalog.tests.filter(paper => paper.status === "live").map(paper => ({ id: paper.id, exam: examSlug(paper.exam_id), slug: paper.slug, name: paper.name, kind: paper.kind ?? "full", minutes: paper.duration_minutes })),
  };
  let state = EMPTY_PLANNER;
  let planError: string | null = null;
  if (planResult.status === "rejected" || planResult.value.error) planError = "Your saved plan could not be loaded. Reload before editing so your existing schedule stays safe.";
  else if (planResult.value.data) {
    try { state = validatePlanner(planResult.value.data, exams, indiaToday()); }
    catch { planError = "Your saved plan needs attention. Reload or contact support; it has not been overwritten."; }
  }
  return { state: state as PlannerState, context, planError };
}
