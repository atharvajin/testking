// Turnstile site keys are public and appear in the rendered page. The fallback
// keeps the widget in the bundle when a build cache misses a new
// NEXT_PUBLIC_ variable, which would otherwise leave sign-in permanently
// "incomplete verification" with no widget to solve.
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAGj36tfMLs-LGyPi";
