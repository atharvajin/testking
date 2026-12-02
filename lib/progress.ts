import type { AnswerRow } from "./types";

export type Progress = { rows: AnswerRow[]; tabs: number; lastQuestionId: string | null };

// Serialize and coalesce writes so a slow response cannot overwrite a newer edit.
export class ProgressQueue {
  private rows = new Map<string, AnswerRow>();
  private version = 0;
  private savedVersion = 0;
  private running: Promise<void> | null = null;
  tabs: number;
  lastQuestionId: string | null;

  constructor(private save: (progress: Progress) => Promise<void>, tabs = 0, lastQuestionId: string | null = null) {
    this.tabs = tabs;
    this.lastQuestionId = lastQuestionId;
  }

  put(row: AnswerRow) {
    const prev = this.rows.get(row.question_id);
    this.rows.set(
      row.question_id,
      prev ? { ...row, time_ms: (prev.time_ms ?? 0) + (row.time_ms ?? 0) } : row,
    );
    this.version++;
  }

  metadata(tabs: number, lastQuestionId: string | null) {
    if (this.tabs === tabs && this.lastQuestionId === lastQuestionId) return;
    this.tabs = tabs;
    this.lastQuestionId = lastQuestionId;
    this.version++;
  }

  get dirty() { return this.version !== this.savedVersion; }

  snapshot(): Progress {
    return { rows: [...this.rows.values()], tabs: this.tabs, lastQuestionId: this.lastQuestionId };
  }

  async flush(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.drain();
    try { await this.running; } finally { this.running = null; }
  }

  private async drain() {
    while (this.dirty) {
      const version = this.version;
      const progress = this.snapshot();
      await this.save(progress);
      for (const row of progress.rows) {
        const current = this.rows.get(row.question_id);
        if (!current) continue;
        if (current === row) this.rows.delete(row.question_id);
        // Time is sent as a delta; keep only what was added while the save ran.
        else if (row.time_ms)
          this.rows.set(row.question_id, {
            ...current,
            time_ms: Math.max(0, (current.time_ms ?? 0) - row.time_ms),
          });
      }
      this.savedVersion = version;
    }
  }
}
