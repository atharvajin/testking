import { createClient } from "./src/lib/supabase/server.mjs";

// This script generates 100 dummy submitted attempts for rank scores
// Run with: node --env-file=.env.local scripts/seed_dummy_ranks.mjs

async function seed() {
  const supabase = createClient();
  
  // Get the SNAP test ID
  const { data: tests } = await supabase
    .from("tests")
    .select("id")
    .eq("slug", "snap-mock-1")
    .limit(1);
  
  if (!tests || tests.length === 0) {
    console.error("No SNAP mock test found");
    return;
  }
  
  const testId = tests[0].id;
  
  // Get existing users (we'll use them or create dummy ones)
  const { data: users } = await supabase.auth.admin.listUsers();
  const userIds = users?.users.map(u => u.id) || [];
  
  if (userIds.length === 0) {
    console.error("No users found in auth");
    return;
  }
  
  const difficulties = ["easy", "medium", "hard"];
  const statuses = ["submitted"];
  const now = new Date();
  
  const attempts = [];
  for (let i = 0; i < 100; i++) {
    const userId = userIds[i % userIds.length];
    const score = Math.floor(Math.random() * 61) - 15; // -15 to 45
    const correct = Math.floor(Math.random() * 40) + 10;
    const wrong = Math.floor(Math.random() * 15);
    const unattempted = 60 - correct - wrong;
    const startedAt = new Date(now.getTime() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString();
    const submittedAt = new Date(new Date(startedAt).getTime() + 60 * 60 * 1000).toISOString();
    const difficulty = difficulties[i % difficulties.length];
    
    attempts.push({
      user_id: userId,
      test_id: testId,
      status: "submitted",
      score,
      correct_count: correct,
      wrong_count: wrong,
      unattempted_count: Math.max(0, unattempted),
      tab_switches: Math.floor(Math.random() * 10),
      deadline_at: submittedAt,
      submit_after: submittedAt,
      correct_mark: 1,
      wrong_mark: -0.25,
      total_questions: 60,
      last_question_id: null,
      difficulty,
      session_id: `dummy-session-${i}`,
      started_at: startedAt,
    });
  }
  
  const { error } = await supabase
    .from("attempts")
    .insert(attempts);
  
  if (error) {
    console.error("Error inserting dummy attempts:", error);
  } else {
    console.log(`Successfully inserted ${attempts.length} dummy attempts`);
  }
}

seed().catch(console.error);
