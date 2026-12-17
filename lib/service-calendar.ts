import type { BusinessDayHours, BusinessHoursSlot, DayKey } from "./conversion.ts";

export const christmas = { start: "2026-12-17", end: "2027-01-07" };
export const diningStart = "12:00";

export function isChristmas(dateKey: string) {
  return dateKey >= christmas.start && dateKey <= christmas.end;
}

export function getLocalParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    dayKey: values.weekday.toLowerCase() as DayKey,
    dateKey: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
    time: `${values.hour}:${values.minute}`,
  };
}

// Arithmetic on calendar dates, independent of the host timezone and DST.
export function addDays(dateKey: string, offset: number) {
  const date = new Date(dateKey + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function weekday(dateKey: string) {
  return new Date(dateKey + "T00:00:00Z")
    .toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })
    .toLowerCase() as DayKey;
}

export function getSlots(day: BusinessDayHours) {
  return day.isOpen
    ? [day.primary, day.secondary].filter((slot): slot is BusinessHoursSlot => Boolean(slot))
    : [];
}

export function getDiningSlots(day: BusinessDayHours) {
  return getSlots(day)
    .map(({ open, close }) => ({ open: open < diningStart ? diningStart : open, close }))
    .filter(({ open, close }) => open < close);
}

export function containsTime(slots: BusinessHoursSlot[], time: string) {
  return slots.some(({ open, close }) => open <= time && time < close);
}
