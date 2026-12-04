export type AdminUser = { id: string; email: string | null; full_name: string | null; is_admin: boolean; is_banned: boolean; created_at: string; last_login_at: string | null };
export type AdminReport = { id: number; question_id: string | null; question_stem: string | null; options: string[] | null; correct_index: number | null; explanation: string | null; attempt_id: string | null; user_email: string | null; user_name: string | null; category: string; message: string | null; created_at: string; resolved: boolean };
export type AdminDashboard = {
  stats: { totalUsers: number; activeUsers: number; guestUsers: number; bannedUsers: number };
  users: AdminUser[];
  reported: AdminReport[];
  mostGiven: { test_id: string; test_name: string; attempt_count: number }[];
};
export type AdminActionResult = { ok: boolean; error?: string };
