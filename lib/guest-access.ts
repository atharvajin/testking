export const GUEST_MOCK_SLUG = "snap-mock-1";

export function isGuest(user: { email?: string | null; is_anonymous?: boolean } | null): boolean {
  return !user || user.is_anonymous === true || (user.email ?? "").toLowerCase().endsWith("@guest.testking.dev");
}
