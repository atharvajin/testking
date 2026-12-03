const SESSION_KEY = "testking:session_id";

export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) return saved;
    const sid = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, sid);
    return sid;
  } catch {
    return crypto.randomUUID();
  }
}

export function getScreenSize(): { width: number; height: number } {
  if (typeof window === "undefined") return { width: 0, height: 0 };
  return { width: window.screen.width, height: window.screen.height };
}
