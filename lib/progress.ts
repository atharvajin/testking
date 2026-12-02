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
    this.rows.set(row.question_id, row);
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
        if (this.rows.get(row.question_id) === row) this.rows.delete(row.question_id);
      }
      this.savedVersion = version;
    }
  }
}
