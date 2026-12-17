import { christmas, getLocalParts } from "./service-calendar.ts";

export function getHolidayScene(now: Date) {
  const { dateKey } = getLocalParts(now, "Europe/Madrid");
  if (dateKey < christmas.start || dateKey > "2027-01-05") return null;
  return dateKey <= "2026-12-25" ? "santa" : "kings";
}

export type HolidayScene = NonNullable<ReturnType<typeof getHolidayScene>>;

type Phase = "waiting" | "loading" | "playing" | "done";
type ParadeEvent = "visible" | "loaded" | "finish" | "restore";

export function paradePhase(phase: Phase, event: ParadeEvent): Phase {
  switch (event) {
    case "restore":
      return "waiting";
    case "visible":
      return phase === "waiting" ? "loading" : phase;
    case "loaded":
      return phase === "loading" ? "playing" : phase;
    case "finish":
      return "done";
  }
}
