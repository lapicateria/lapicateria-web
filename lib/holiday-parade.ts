import { christmas, getLocalParts } from "./service-calendar.ts";

export function getHolidayScene(now: Date) {
  const { dateKey } = getLocalParts(now, "Europe/Madrid");
  if (dateKey < christmas.start || dateKey > "2027-01-05") return null;
  return dateKey <= "2026-12-25" ? "santa" : "kings";
}

export type HolidayScene = NonNullable<ReturnType<typeof getHolidayScene>>;

// One key per season and scene, shared across all three languages.
export function paradeSessionKey(scene: HolidayScene) {
  return `lapicateria:parade:${christmas.start}:${scene}`;
}
