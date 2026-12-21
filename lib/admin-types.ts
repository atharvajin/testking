export type AdminUser = { id: string; email: string | null; full_name: string | null; is_admin: boolean; is_banned: boolean; created_at: string; last_login_at: string | null; is_online: boolean };
export type AdminReport = { id: number; question_id: string | null; question_stem: string | null; options: string[] | null; correct_index: number | null; explanation: string | null; attempt_id: string | null; user_email: string | null; user_name: string | null; category: string; message: string | null; created_at: string; resolved: boolean };
export type AdminDashboard = {
  stats: { totalUsers: number; activeUsers: number; guestUsers: number; bannedUsers: number };
  reported: AdminReport[];
  mostGiven: { test_id: string; test_name: string; attempt_count: number }[];
};
export type AdminUsersPage = { page: number; pageSize: number; total: number; users: AdminUser[] };
export type SecurityAlert = { id: number; kind: string; actor_id: string | null; detail: string; occurrences: number; occurred_at: string };
export type AdminActionResult = { ok: boolean; error?: string; message?: string; testId?: string; bankId?: string; unconfirmed?: boolean };
export type QuestionBankFile = {
  exam_slug?: string;
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  status: "uploaded" | "parsed" | "imported" | "failed";
  question_count: number;
  parse_error: string | null;
  created_at: string;
  imported_test_id: string | null;
  archived_at?: string | null;
  mock_type: string | null;
  difficulty?: "easy" | "medium" | "hard";
};
