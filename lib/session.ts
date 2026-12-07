let memorySession:string|undefined;

export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  return memorySession??=crypto.randomUUID();
}

export function getScreenSize(): { width: number; height: number } {
  if (typeof window === "undefined") return { width: 0, height: 0 };
  return { width: window.screen.width, height: window.screen.height };
}
