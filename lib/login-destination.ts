const DESTINATIONS: [string, string][] = [
  ["/dashboard", "your dashboard"],
  ["/planner", "your planner"],
  ["/notebook", "your mistake notebook"],
  ["/account", "your account settings"],
  ["/results", "your results"],
  ["/analysis", "your mock analysis"],
  ["/leaderboard", "the leaderboard"],
  ["/personalized-mock", "personalized practice"],
  ["/incorrect-questions", "your incorrect questions"],
  ["/admin", "the admin console"],
  ["/exam", "your mock"],
];

export function loginDestinationLabel(path: string): string | null {
  return DESTINATIONS.find(([prefix]) => path === prefix || path.startsWith(prefix + "/") || path.startsWith(prefix + "?"))?.[1] ?? null;
}

export function loginNavigationHref(pathname: string, href: string, signedOut: boolean): string {
  return pathname === "/login" && signedOut && loginDestinationLabel(href)
    ? "/login?next=" + encodeURIComponent(href)
    : href;
}
