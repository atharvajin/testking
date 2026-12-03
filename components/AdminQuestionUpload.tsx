"use client";

import { useState } from "react";
import { uploadQuestionBank } from "@/lib/admin-actions";

export function AdminQuestionUpload() {
  const [json, setJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const bank = JSON.parse(json);
      const result = await uploadQuestionBank(bank);
      if (result.ok) {
        setMessage({ type: "success", text: "Question bank uploaded successfully." });
        setJson("");
      } else {
        setMessage({ type: "error", text: result.error || "Upload failed." });
      }
    } catch (e: any) {
      setMessage({ type: "error", text: e.message || "Invalid JSON." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="report-form">
      <div className="field">
        <label htmlFor="question-bank-json">Question bank JSON</label>
        <textarea
          id="question-bank-json"
          rows={12}
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder='{
  "exam_slug": "snap",
  "exam_name": "SNAP 2026",
  "test_slug": "snap-mock-01",
  "test_name": "SNAP Mock Test 01",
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
        Each section must have matching section_name and section_slug across all
        its questions. Existing exams, tests, sections, and questions are
        updated on conflict (upsert).
      </p>
    </form>
  );
}
