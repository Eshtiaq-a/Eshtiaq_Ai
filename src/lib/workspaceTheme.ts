/**
 * Workspace lighting follows the visiting browser's local clock —
 * day 06:00–17:59, night 18:00–05:59 — same schedule as the GitHub README,
 * but evaluated in the visitor's timezone.
 */
export type WorkspaceTheme = "day" | "night";

export function resolveWorkspaceTheme(now = new Date()): WorkspaceTheme {
  const hour = now.getHours();
  return hour >= 6 && hour < 18 ? "day" : "night";
}

/** Ms until the next local 06:00 or 18:00 boundary. */
export function msUntilNextThemeFlip(now = new Date()): number {
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const dayStart = 6 * 60;
  const nightStart = 18 * 60;
  const nextBoundary =
    minutesNow < dayStart ? dayStart : minutesNow < nightStart ? nightStart : dayStart + 24 * 60;
  const deltaMinutes = nextBoundary - minutesNow;
  return Math.max(deltaMinutes, 1) * 60_000 + 1_500;
}

export function visitorTimezoneLabel(now = new Date()): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone || "local time";
  } catch {
    return "local time";
  }
}
