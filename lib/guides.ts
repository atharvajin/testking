export type GuideBlock = { h: string; items: string[] };
export type Guide = {
  slug: string;
  examSlug?: "snap" | "xat";
  title: string;
  description: string;
  intro: string;
  blocks: GuideBlock[];
};

export const guides: Guide[] = [
  {
    slug: "pattern",
    title: "SNAP 2026 exam pattern",
    description:
      "The SNAP 2026 paper: 60 questions, 60 minutes, four sections, one clock and no sectional time limits. What each section asks and how marking works.",
    intro:
      "SNAP is a 60-minute computer-based test with 60 questions across four sections. The clock is shared, so a slow section eats the others. Confirm the official pattern on the SNAP site before test day; the structure below is the practice pattern these mocks use.",
    blocks: [
      {
        h: "The four sections",
        items: [
          "General English — 10 questions. Vocabulary, grammar, sentence completion and reading.",
          "Analytical & Logical Reasoning — 20 questions. Puzzles, series, coding, directions and critical reasoning.",
          "Quantitative, DI & DS — 20 questions. Arithmetic, algebra, geometry and data interpretation.",
          "Ethics, Morality & Values — 10 questions. Integrity, business ethics and workplace dilemmas.",
        ],
      },
      {
        h: "Marking",
        items: [
          "+1 for a correct answer.",
          "−0.25 for a wrong answer.",
          "0 for a question left blank.",
          "No sectional time limit and no sectional cut-off in the paper itself; the score is the total.",
        ],
      },
      {
        h: "What that means in practice",
        items: [
          "You have one minute per question on average, but the sections are not equally hard.",
          "Bank time in English and Ethics, then spend it on Reasoning and Quant.",
          "A wrong answer costs a quarter mark, so a blind guess on four options is close to neutral; ruling out one option makes it positive.",
        ],
      },
    ],
  },
  {
    slug: "ethics",
    title: "SNAP Ethics, Morality & Values section",
    description:
      "How the SNAP Ethics section works, the question types it uses, and a practical way to choose between two defensible answers.",
    intro:
      "Ethics is the section most candidates ignore, and it is 10 easy marks. The questions are not current affairs. They test whether you can reason about right action under pressure.",
    blocks: [
      {
        h: "Question types",
        items: [
          "Workplace dilemmas: a manager asks you to hide a delay, a colleague takes credit, a client offers a gift.",
          "Value judgement: which action best reflects integrity, fairness or accountability.",
          "Stakeholder reasoning: who is harmed, who is owed an explanation, what a policy should say.",
          "Short applied cases drawn from business and public life.",
        ],
      },
      {
        h: "How to choose",
        items: [
          "Prefer the answer that is honest, proportionate and explains itself.",
          "Reject answers that only protect you, hide information or shift blame.",
          "When two options look right, pick the one that respects the person affected and follows a stated process.",
          "Do not overthink: the intended answer is usually the boring, responsible one.",
        ],
      },
      {
        h: "How to practise",
        items: [
          "Take the 10-question Ethics sprint twice a week.",
          "Read the explanation even when you are right, so you learn the exam's preferred reasoning.",
          "Aim for 8+ correct. This section is where accuracy is cheapest.",
        ],
      },
    ],
  },
  {
    slug: "syllabus",
    title: "SNAP syllabus",
    description:
      "A topic list for each SNAP section, with the areas that repay practice first.",
    intro:
      "SNAP does not publish a narrow syllabus, but the question bank is consistent. This is the topic map the practice mocks follow.",
    blocks: [
      {
        h: "General English",
        items: [
          "Vocabulary: synonyms, antonyms, idioms, one-word substitutions.",
          "Grammar: tenses, prepositions, subject-verb agreement, modifiers.",
          "Sentence completion and para jumbles.",
          "Reading comprehension: main idea, inference, tone and detail.",
        ],
      },
      {
        h: "Analytical & Logical Reasoning",
        items: [
          "Arrangements and puzzles, including seating and scheduling.",
          "Number and letter series, analogies, coding-decoding.",
          "Blood relations, directions, syllogisms.",
          "Critical reasoning: assumption, strengthen, weaken and conclusion.",
        ],
      },
      {
        h: "Quantitative, DI & DS",
        items: [
          "Arithmetic: percentages, ratio, averages, profit and loss, time-speed-work.",
          "Algebra: equations, inequalities, functions and series.",
          "Geometry and mensuration.",
          "Number systems, permutations and probability.",
          "Data interpretation: tables, bar and line charts, caselets.",
        ],
      },
      {
        h: "Ethics, Morality & Values",
        items: [
          "Workplace and business dilemmas.",
          "Integrity, accountability and fairness.",
          "Stakeholder and policy reasoning.",
        ],
      },
    ],
  },
  {
    slug: "strategy",
    title: "SNAP strategy: order, timing and review",
    description:
      "A practical SNAP attempt plan: section order, time budgets, when to leave a question, and how to use your mocks between test dates.",
    intro:
      "A 60-question paper in 60 minutes rewards decisions more than knowledge. Decide your order and your leave rule before the clock starts.",
    blocks: [
      {
        h: "Pick a section order",
        items: [
          "Open with your strongest section to bank marks and confidence.",
          "For most candidates that is English or Ethics, then Reasoning, then Quant.",
          "Never spend more than a minute on a question you cannot start.",
        ],
      },
      {
        h: "Set time budgets",
        items: [
          "English 8 minutes, Ethics 7 minutes, Reasoning 24 minutes, Quant 21 minutes is a workable split.",
          "Write the budget on your rough sheet and check it after each section.",
          "If a section runs over by five minutes, leave the next hard question instead of speeding up everything.",
        ],
      },
      {
        h: "Use the leave rule",
        items: [
          "First pass: answer what you know, mark what you might, leave what you cannot start.",
          "Second pass: return to marked questions with the remaining time.",
          "Guess only when you have ruled out an option.",
        ],
      },
      {
        h: "Between test dates",
        items: [
          "Take one full mock, then review it the same day.",
          "Use section sprints for the two weakest areas.",
          "Keep a mistake notebook and re-attempt it before the next paper.",
        ],
      },
    ],
  },
  {
    slug: "guessing",
    title: "SNAP guessing maths",
    description:
      "Expected value of a guess under +1 / −0.25 marking, and when leaving a question blank is the better choice.",
    intro:
      "A guess is not a coin flip you either win or lose. It has an expected value, and that value depends on how many options you can eliminate.",
    blocks: [
      {
        h: "The formula",
        items: [
          "Expected marks = (chance correct × +1) + (chance wrong × −0.25).",
          "Four options, no elimination: 0.25 − 0.1875 = +0.0625 marks. Slightly positive.",
          "One option eliminated: 1/3 − (2/3 × 0.25) = +0.1667 marks.",
          "Two options eliminated: 0.5 − 0.125 = +0.375 marks.",
        ],
      },
      {
        h: "What it means",
        items: [
          "Blind guessing is barely positive, so it is not worth guessing on every unknown.",
          "Guessing after eliminating one option is clearly worth it.",
          "Never guess on a question you have not read; you may know it.",
          "These are long-run averages. In a single paper, variance is real.",
        ],
      },
      {
        h: "Use your own data",
        items: [
          "Your result sheet shows the expected value of the questions you left.",
          "If your accuracy on guessed questions is below 25%, your elimination is not working.",
        ],
      },
    ],
  },
  {
    slug: "institutes",
    title: "Institutes that accept SNAP",
    description:
      "The Symbiosis institutes that use SNAP scores, and how to shortlist them before results.",
    intro:
      "SNAP is the entrance test for Symbiosis International (Deemed University) programmes. The list below covers the commonly known institutes; confirm the current list, programme and eligibility on the official SNAP and institute sites.",
    blocks: [
      {
        h: "Business and management",
        items: [
          "Symbiosis Institute of Business Management (SIBM), Pune and Bengaluru.",
          "Symbiosis Institute of Management Studies (SIMS), Pune.",
          "Symbiosis Centre for Management and Human Resource Development (SCMHRD), Pune.",
          "Symbiosis Institute of International Business (SIIB), Pune.",
          "Symbiosis Institute of Operations Management (SIOM), Nashik.",
        ],
      },
      {
        h: "Other Symbiosis programmes",
        items: [
          "Symbiosis Institute of Health Sciences (SIHS).",
          "Symbiosis Institute of Media and Communication (SIMC).",
          "Symbiosis Institute of Computer Studies and Research (SICSR).",
        ],
      },
      {
        h: "How to shortlist",
        items: [
          "Check the programme's eligibility and work-experience requirement first.",
          "Compare placement reports by programme, not by campus reputation alone.",
          "Keep a first, second and safe option before the result, so the counselling window is not a scramble.",
        ],
      },
    ],
  },
  {
    slug:"xat-pattern",examSlug:"xat",title:"XAT 2027 exam pattern",description:"Understand XAT's two timed parts, five-option questions and separate GK score.",
    intro:"Prepare for the XAT 2027 pattern using the current official overview. Always check the exam authority's latest notices before test day.",
    blocks:[
      {h:"Two timed parts",items:["Part 1 lasts 170 minutes and includes Verbal Ability & Logical Reasoning, Decision Making, and Quantitative Aptitude & Data Interpretation.","Part 2 is 10 minutes of General Knowledge. You cannot return to Part 1 once it closes.","The published blueprint has 95 questions: 26 VALR, 21 DM, 28 QADI and 20 GK. Each question has five answer options."]},
      {h:"Marks and unanswered questions",items:["A correct answer earns 1 mark. A wrong Part 1 answer costs 0.25 marks.","The latest 2027 notice allows 12 unanswered Part 1 questions without penalty; each additional unanswered question costs 0.10 marks. Older 2026 papers use an allowance of 8.","GK has no negative marking and does not contribute to the main XAT percentile score. Our full mock reports it separately."]},
      {h:"Choose focused practice",items:["Use full-length mocks to practise both timed parts. Use sectional papers to work on a single skill, or daily practice for a shorter session.","For a previous year paper, select its original pattern year. Do not apply the 2027 unanswered allowance to a 2026 paper."]},
    ],
  },
  {
    slug:"xat-syllabus",examSlug:"xat",title:"XAT 2027 syllabus and preparation checklist",description:"Plan XAT preparation across verbal reasoning, decision making, quant and general knowledge.",
    intro:"Use this topic checklist to organise practice. It is a preparation aid, not an exhaustive official syllabus.",
    blocks:[
      {h:"Verbal Ability & Logical Reasoning",items:["Reading comprehension, critical reasoning, vocabulary, grammar and paragraph ordering.","Read a range of passages and explain why each rejected option is weaker than the selected answer."]},
      {h:"Decision Making",items:["Practise business and everyday scenarios involving competing interests, ethical choices and limited information.","Identify the stakeholders, relevant facts and likely consequences before comparing options."]},
      {h:"Quantitative Aptitude & Data Interpretation",items:["Review arithmetic, algebra, geometry, mensuration and modern mathematics.","Practise interpreting tables, graphs and data sets; check units and assumptions."]},
      {h:"General Knowledge",items:["Build a regular routine for static knowledge and current affairs.","Practise GK separately, remembering that it has no negative marking and a separate time window in the full paper."]},
    ],
  },
];

export function getGuide(slug: string): Guide | null {
  return guides.find((g) => g.slug === slug) ?? null;
}
