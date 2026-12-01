import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

async function askGemini(prompt: string, key: string) {
  const models = ["gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash"];
  let lastError = "Gemini request failed.";

  for (const model of models) {
    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );
    } catch {
      lastError = "Gemini timed out.";
      continue;
    }

    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text as string;
      lastError = "Gemini returned an empty answer.";
    } else {
      lastError = `Gemini error ${res.status}.`;
    }
  }

  throw new Error(lastError);
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const { questionId } = await req.json().catch(() => ({}));
  if (!questionId) return NextResponse.json({ error: "Missing question." }, { status: 400 });

  const { data: cached } = await supabase
    .from("ai_explanations")
    .select("body")
    .eq("question_id", questionId)
    .maybeSingle();
  if (cached?.body) return NextResponse.json({ body: cached.body });

  const { data: question } = await supabase
    .from("questions")
    .select("stem, options, correct_index")
    .eq("id", questionId)
    .maybeSingle();
  if (!question) return NextResponse.json({ error: "Question not found." }, { status: 404 });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI is not configured." }, { status: 500 });

  const options = (question.options as string[])
    .map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`)
    .join("\n");

  const prompt = `You are a SNAP (Symbiosis National Aptitude Test) tutor.
Question: ${question.stem}
Options:
${options}
Correct answer: ${String.fromCharCode(65 + question.correct_index)}.

Explain in under 140 words: the concept being tested, the step-by-step reasoning that leads to the correct option, and the trap in the most tempting wrong option. Use plain text, no markdown headings.`;

  try {
    const body = await askGemini(prompt, key);
    await supabase
      .from("ai_explanations")
      .upsert({ question_id: questionId, body }, { onConflict: "question_id" });
    return NextResponse.json({ body });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "AI unavailable." },
      { status: 502 }
    );
  }
}
