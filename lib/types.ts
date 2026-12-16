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
  sort_order: number;
  exam_year?: number | null;
  kind?: "full" | "sprint" | "daily" | "pyq" | "personalized";
  difficulty?: "easy" | "medium" | "hard";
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
  fastest_method?: string;
  // New schema columns
  exam_name?: string | null;
  sr_no?: number | null;
  question_type?: string | null; // PYQ / FLT / Sectional / Topic
  main_category?: string | null; // General English, Analytical, etc.
  sub_topic?: string | null; // Preposition, Vocabulary, Quantitative, etc.
  trap_details?: string | null;
  extra_1?: string | null;
  extra_2?: string | null;
};

export type SectionWithQuestions = SectionMeta & { questions: RunnerQuestion[] };

export type ReviewQuestion = RunnerQuestion & {
  correct_index: number;
  explanation: string | null;
};

export type Attempt = {
  score_breakdown?: {maximum:number;gk_score:number;gk_total:number;skip_penalty:number;main_wrong:number;main_skipped:number} | null;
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
  deadline_at: string;
  submit_after: string;
  correct_mark: number;
  wrong_mark: number;
  total_questions: number;
  last_question_id: string | null;
  difficulty?: string | null;
  session_id?: string | null;
};

export type AttemptContent = {
  exam_rules?: import("@/lib/exam-profiles").XatRules;
  test_name: string;
  test_slug: string;
  exam_name: string;
  server_now: string;
  sections: (SectionMeta & { questions: ReviewQuestion[] })[];
};

export type AnswerRow = {
  question_id: string;
  selected_index: number | null;
  marked: boolean;
  visited: boolean;
  time_ms?: number;
};

export type Standing = {
  n: number;
  ranked: boolean;
  real_n: number;
  real_rank?: number;
  rank?: number;
  percentile?: number;
  percentile_low?: number;
  percentile_high?: number;
};

export type IncorrectQuestion = {
  attemptId: string;
  sectionName: string;
  sectionSlug: string;
  timeMs: number;
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  wrongAt: string;
  testId: string;
  testName: string;
  question: {
    position: number;
    fastest_method?: string;
    id: string;
    stem: string;
    options: string[];
    correctIndex: number;
    explanation: string | null;
    topic: string | null;
    difficulty: string;
    questionType: string | null;
    mainCategory: string | null;
    subTopic: string | null;
    trapDetails: string | null;
    examName: string | null;
  };
};

export type MockRank = {
  attempt_id: string;
  test_id: string;
  rank: number;
  participants: number;
  real_rank: number;
  real_participants: number;
};
export type MockLeaderboard = {
  total: number;
  myRank: number | null;
  myRealRank: number | null;
  realTotal: number;
  demoTotal: number;
  rows: {
    ordinal: number;
    rank: number;
    name: string;
    score: number;
    accuracy: number | null;
    isDemo: boolean;
    submittedAt: string | null;
    isMe: boolean;
  }[];
};
