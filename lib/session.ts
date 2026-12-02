const SESSION_KEY = "testking:session_id";

export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let sid = localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = crypto.randomUUID();
    try {
      localStorage.setItem(SESSION_KEY, sid);
    } catch {
      /* localStorage may be unavailable in private mode */
    }
  }
  return sid;
}

export function getScreenSize(): { width: number; height: number } {
  if (typeof window === "undefined") return { width: 0, height: 0 };
  return { width: window.screen.width, height: window.screen.height };
}
