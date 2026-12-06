"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadQuestionBank } from "@/lib/admin-actions";
import { MOCK_TYPES, DIFFICULTIES } from "@/lib/mock-types";

export function AdminQuestionUpload() {
  const router = useRouter();
  const [json, setJson] = useState("");
  const [mockType,setMockType]=useState("full_length");
  const [difficulty,setDifficulty]=useState("medium");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const bank = JSON.parse(json);
      if(!bank || typeof bank!=="object" || Array.isArray(bank))throw new SyntaxError("Expected a question bank object.");
      const result = await uploadQuestionBank({...bank,mock_type:mockType,difficulty});
      if (result.ok) {
        setMessage({ type: "success", text: "Question bank uploaded successfully." });
        setJson("");
        router.refresh();
      } else {
        setMessage({ type: "error", text: result.error || "Upload failed." });
      }
    } catch (e) {
      setMessage({ type: "error", text: e instanceof SyntaxError ? "Invalid JSON. Check the formatting." : "Could not complete the upload. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="report-form">
      <div className="field"><label htmlFor="json-mock-type">Mock type</label><select id="json-mock-type" value={mockType} onChange={event=>setMockType(event.target.value)}>{MOCK_TYPES.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</select></div>
      <div className="field"><label htmlFor="json-paper-difficulty">Paper difficulty</label><select id="json-paper-difficulty" value={difficulty} onChange={event=>setDifficulty(event.target.value)}>{DIFFICULTIES.map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></div>
      <div className="field">
        <label htmlFor="question-bank-json">Question bank JSON</label>
        <textarea
          id="question-bank-json"
          rows={12}
          required
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder='{
  "exam_slug": "your-exam",
  "exam_name": "Your Exam",
  "test_slug": "your-exam-mock-01",
  "test_name": "Your Exam Mock Test 01",
  "duration_minutes": 60,
  "correct_mark": 1,
  "wrong_mark": -0.25,
  "sections": [
    {
      "section_name": "General English",
      "section_slug": "ge",
      "position": 1,
      "stem": "Sample question?",
      "options": ["A", "B", "C", "D"],
      "correct_index": 0,
      "explanation": "Explanation here.",
      "topic": "Vocabulary",
      "difficulty": "medium"
    }
  ]
}'/>
      </div>
      {message && (
        <p
          className={`notice ${message.type === "success" ? "success" : "error"}`}
          role={message.type === "success" ? "status" : "alert"}
        >
          {message.text}
        </p>
      )}
      <button className="btn btn-pen btn-sm" disabled={busy}>
        {busy ? "Uploading…" : "Upload Question Bank"}
      </button>
      <p className="muted small space-top">
        Use one name per section and unique positive positions within each section.
        Uploads replace the specified mock’s live question bank atomically.
        Existing exam marking rules and historical attempts are preserved.
      </p>
    </form>
  );
}
