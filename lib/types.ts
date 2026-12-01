export type Exam = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  status: "live" | "coming_soon";
  total_questions: number;
  duration_minutes: number;
  correct_mark: number;
  wrong_mark: number;
  sort_order: number;
};

export type TestMeta = {
  id: string;
  exam_id: string;
  slug: string;
  name: string;
  description: string | null;
  status: "live" | "coming_soon";
  total_questions: number;
  duration_minutes: number;
};

export type SectionMeta = {
  id: string;
  name: string;
  slug: string;
  question_count: number;
  sort_order: number;
};

export type RunnerQuestion = {
  id: string;
  position: number;
  stem: string;
  options: string[];
  topic: string | null;
  difficulty: string;
};

export type SectionWithQuestions = SectionMeta & { questions: RunnerQuestion[] };

export type ReviewQuestion = RunnerQuestion & {
  correct_index: number;
  explanation: string | null;
};

export type Attempt = {
  id: string;
  user_id: string;
  test_id: string;
  status: "in_progress" | "submitted";
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  correct_count: number | null;
  wrong_count: number | null;
  unattempted_count: number | null;
  tab_switches: number;
};

export type AnswerRow = {
  question_id: string;
  selected_index: number | null;
  marked: boolean;
  visited: boolean;
};
