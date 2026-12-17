import { cache } from "react";
import {
  addDays, christmas, getDiningSlots, getLocalParts, getSlots, isChristmas, weekday,
} from "./service-calendar.ts";
import {
  getResolvedBusinessHours,
  readConversionConfig,
  type BusinessDayHours,
  type BusinessHoursException,
  type ConversionConfig,
  type BusinessHoursSlot,
  type DayKey,
  resolveBusinessHoursForDate,
} from "./conversion.ts";
import type { Locale } from "@/lib/i18n";

export type BusinessHoursSnapshot = {
  isOpenNow: boolean;
  nextOpenDayKey: DayKey | null;
  nextOpenTime: string | null;
  nextOpenOffset: number | null;
  specialMessage: string;
  activeException: BusinessHoursException | null;
  todayStatus: string;
  todayMessage: string;
};

const dayLabelsByLocale: Record<Locale, Record<DayKey, string>> = {
  es: {
    monday: "Lunes",
    tuesday: "Martes",
    wednesday: "Miércoles",
    thursday: "Jueves",
    friday: "Viernes",
    saturday: "Sábado",
    sunday: "Domingo",
  },
  en: {
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
    sunday: "Sunday",
  },
  fr: {
    monday: "Lundi",
    tuesday: "Mardi",
    wednesday: "Mercredi",
    thursday: "Jeudi",
    friday: "Vendredi",
    saturday: "Samedi",
    sunday: "Dimanche",
  },
};

const dayOrder: DayKey[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

function parseTimeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours * 60) + minutes;
}

function getNextOpening(
  config: ConversionConfig,
  now: Date,
  currentDayKey: DayKey,
  currentMinutes: number,
) {
  const currentDayIndex = dayOrder.indexOf(currentDayKey);
  const { dateKey } = getLocalParts(now, config.timezone);

  for (let offset = 0; offset < 14; offset += 1) {
    const dayKey = dayOrder[(currentDayIndex + offset) % dayOrder.length];
    const shiftedDate = addDays(dateKey, offset);
    const resolved = resolveBusinessHoursForDate(config, dayKey, shiftedDate);
    const slots = getSlots(resolved.hours);
    if (slots.length === 0) {
      continue;
    }

    const slot = offset === 0
      ? slots.find((entry) => parseTimeToMinutes(entry.open) > currentMinutes)
      : slots[0];

    if (slot) {
      return { dayKey, slot, offset, exception: resolved.exception, dateKey: shiftedDate };
    }
  }

  return null;
}

function getLiveStatus(
  locale: Locale,
  config: ConversionConfig,
  now: Date,
  currentDayKey: DayKey,
  currentDateKey: string,
  currentMinutes: number,
) {
  const currentDayResolution = resolveBusinessHoursForDate(config, currentDayKey, currentDateKey);
  const currentDay = currentDayResolution.hours;
  const currentSlots = getSlots(currentDay);
  const labels = dayLabelsByLocale[locale];
  const specialMessage = currentDay?.specialMessage?.trim() ?? "";
  const currentLabel = currentDayResolution.exception?.label?.trim() ?? "";

  for (const slot of currentSlots) {
    const openMinutes = parseTimeToMinutes(slot.open);
    const closeMinutes = parseTimeToMinutes(slot.close);

    if (currentMinutes >= openMinutes && currentMinutes < closeMinutes) {
      return {
        status:
          locale === "es"
            ? `Abierto ahora · hasta las ${slot.close}`
            : locale === "en"
              ? `Open now · until ${slot.close}`
              : `Ouvert maintenant · jusqu'à ${slot.close}`,
        message:
          locale === "es"
            ? specialMessage
              ? `Abierto ahora hasta las ${slot.close}. ${specialMessage}`
              : currentLabel
                ? `Abierto ahora hasta las ${slot.close}. ${currentLabel}.`
                : `Abierto ahora hasta las ${slot.close}.`
            : locale === "en"
              ? specialMessage
                ? `Open now until ${slot.close}. ${specialMessage}`
                : currentLabel
                  ? `Open now until ${slot.close}. ${currentLabel}.`
                  : `Open now until ${slot.close}.`
              : specialMessage
                ? `Ouvert maintenant jusqu'à ${slot.close}. ${specialMessage}`
                : currentLabel
                  ? `Ouvert maintenant jusqu'à ${slot.close}. ${currentLabel}.`
                  : `Ouvert maintenant jusqu'à ${slot.close}.`,
      };
    }
  }

  const nextOpening = getNextOpening(config, now, currentDayKey, currentMinutes);

  if (nextOpening && nextOpening.offset === 0) {
    return {
      status:
        locale === "es"
          ? `Cerrado ahora · abre hoy a las ${nextOpening.slot.open}`
          : locale === "en"
            ? `Closed now · opens today at ${nextOpening.slot.open}`
            : `Fermé maintenant · ouvre aujourd'hui à ${nextOpening.slot.open}`,
      message:
        locale === "es"
          ? specialMessage
            ? `Cerrado ahora. Abre hoy a las ${nextOpening.slot.open}. ${specialMessage}`
            : `Cerrado ahora. Abre hoy a las ${nextOpening.slot.open}.`
          : locale === "en"
            ? specialMessage
              ? `Closed now. Opens today at ${nextOpening.slot.open}. ${specialMessage}`
              : `Closed now. Opens today at ${nextOpening.slot.open}.`
            : specialMessage
              ? `Fermé maintenant. Ouvre aujourd'hui à ${nextOpening.slot.open}. ${specialMessage}`
              : `Fermé maintenant. Ouvre aujourd'hui à ${nextOpening.slot.open}.`,
    };
  }

  if (!currentDay?.isOpen || currentSlots.length === 0) {
    if (nextOpening) {
      const nextDayLabel =
        nextOpening.offset === 1
          ? locale === "es"
            ? "mañana"
            : locale === "en"
              ? "tomorrow"
              : "demain"
          : labels[nextOpening.dayKey];

      return {
        status:
          locale === "es"
            ? `Cerrado hoy${currentLabel ? ` · ${currentLabel.toLowerCase()}` : ""} · abre ${nextDayLabel} a las ${nextOpening.slot.open}`
            : locale === "en"
              ? `Closed today${currentLabel ? ` · ${currentLabel}` : ""} · opens ${nextDayLabel} at ${nextOpening.slot.open}`
              : `Fermé aujourd'hui${currentLabel ? ` · ${currentLabel}` : ""} · ouvre ${nextDayLabel} à ${nextOpening.slot.open}`,
        message:
          locale === "es"
            ? specialMessage
              ? `Cerrado hoy. Abre ${nextDayLabel} a las ${nextOpening.slot.open}. ${specialMessage}`
              : `Cerrado hoy. Abre ${nextDayLabel} a las ${nextOpening.slot.open}.`
            : locale === "en"
              ? specialMessage
                ? `Closed today. Opens ${nextDayLabel} at ${nextOpening.slot.open}. ${specialMessage}`
                : `Closed today. Opens ${nextDayLabel} at ${nextOpening.slot.open}.`
              : specialMessage
                ? `Fermé aujourd'hui. Ouvre ${nextDayLabel} à ${nextOpening.slot.open}. ${specialMessage}`
                : `Fermé aujourd'hui. Ouvre ${nextDayLabel} à ${nextOpening.slot.open}.`,
      };
    }

    return {
      status: locale === "es" ? "Cerrado hoy" : locale === "en" ? "Closed today" : "Fermé aujourd'hui",
      message:
        locale === "es"
          ? specialMessage || "Cerrado hoy."
          : locale === "en"
            ? specialMessage || "Closed today."
            : specialMessage || "Fermé aujourd'hui.",
    };
  }

  if (nextOpening) {
    const nextDayLabel =
      nextOpening.offset === 1
        ? locale === "es"
          ? "mañana"
          : locale === "en"
            ? "tomorrow"
            : "demain"
        : labels[nextOpening.dayKey];

    return {
      status:
        locale === "es"
          ? `Cerrado ahora · abre ${nextDayLabel} a las ${nextOpening.slot.open}`
          : locale === "en"
            ? `Closed now · opens ${nextDayLabel} at ${nextOpening.slot.open}`
            : `Fermé maintenant · ouvre ${nextDayLabel} à ${nextOpening.slot.open}`,
      message:
        locale === "es"
          ? specialMessage
            ? `Cerrado ahora. Abre ${nextDayLabel} a las ${nextOpening.slot.open}. ${specialMessage}`
            : `Cerrado ahora. Abre ${nextDayLabel} a las ${nextOpening.slot.open}.`
          : locale === "en"
            ? specialMessage
              ? `Closed now. Opens ${nextDayLabel} at ${nextOpening.slot.open}. ${specialMessage}`
              : `Closed now. Opens ${nextDayLabel} at ${nextOpening.slot.open}.`
            : specialMessage
              ? `Fermé maintenant. Ouvre ${nextDayLabel} à ${nextOpening.slot.open}. ${specialMessage}`
              : `Fermé maintenant. Ouvre ${nextDayLabel} à ${nextOpening.slot.open}.`,
    };
  }

  return {
    status: locale === "es" ? "Cerrado ahora" : locale === "en" ? "Closed now" : "Fermé maintenant",
    message:
      locale === "es"
        ? specialMessage || "Cerrado ahora."
        : locale === "en"
          ? specialMessage || "Closed now."
          : specialMessage || "Fermé maintenant.",
  };
}

export async function getBusinessHoursSnapshot(now = new Date(), settings?: ConversionConfig): Promise<BusinessHoursSnapshot> {
  const config = settings ?? await readConversionConfig();
  const localParts = getLocalParts(now, config.timezone);
  const currentDayResolution = resolveBusinessHoursForDate(config, localParts.dayKey, localParts.dateKey);
  const currentDay = currentDayResolution.hours;
  const currentSlots = getSlots(currentDay);
  const specialMessage = currentDay?.specialMessage?.trim() ?? "";

  for (const slot of currentSlots) {
    const openMinutes = parseTimeToMinutes(slot.open);
    const closeMinutes = parseTimeToMinutes(slot.close);

    if (localParts.minutes >= openMinutes && localParts.minutes < closeMinutes) {
      return {
        isOpenNow: true,
        nextOpenDayKey: localParts.dayKey,
        nextOpenTime: slot.close,
        nextOpenOffset: 0,
        specialMessage,
        activeException: currentDayResolution.exception,
        todayStatus: "open_now",
        todayMessage: `until:${slot.close}`,
      };
    }
  }

  const nextOpening = getNextOpening(config, now, localParts.dayKey, localParts.minutes);

  if (!currentDay?.isOpen || currentSlots.length === 0) {
    return {
      isOpenNow: false,
      nextOpenDayKey: nextOpening?.dayKey ?? null,
      nextOpenTime: nextOpening?.slot.open ?? null,
      nextOpenOffset: nextOpening?.offset ?? null,
      specialMessage,
      activeException: currentDayResolution.exception,
      todayStatus: "closed_today",
      todayMessage: nextOpening ? `opens:${nextOpening.slot.open}` : "closed",
    };
  }

  return {
    isOpenNow: false,
    nextOpenDayKey: nextOpening?.dayKey ?? null,
    nextOpenTime: nextOpening?.slot.open ?? null,
    nextOpenOffset: nextOpening?.offset ?? null,
    specialMessage,
    activeException: currentDayResolution.exception,
    todayStatus: nextOpening?.offset === 0 ? "closed_now_opens_today" : "closed_now",
    todayMessage: nextOpening ? `opens:${nextOpening.slot.open}` : "closed",
  };
}

function formatSlots(slots: BusinessHoursSlot[]) {
  return slots.map(({ open, close }) => `${open}–${close}`).join(" · ");
}

export function getServiceRows(config: ConversionConfig, locale: Locale, holiday: boolean) {
  const groups = new Map<string, { labels: string[]; counter: string; dining: string }>();
  function add(label: string, day: BusinessDayHours) {
    const counter = formatSlots(getSlots(day));
    const dining = formatSlots(getDiningSlots(day));
    const group = groups.get(counter) ?? { labels: [], counter, dining };
    group.labels.push(label);
    groups.set(counter, group);
  }

  if (holiday) {
    const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
      day: "numeric", month: "short", timeZone: "UTC",
    });
    for (let date = christmas.start; date <= christmas.end; date = addDays(date, 1)) {
      const { hours } = resolveBusinessHoursForDate(config, weekday(date), date);
      add(format.format(new Date(date)), hours);
    }
  } else {
    for (const key of dayOrder) add(dayLabelsByLocale[locale][key], config.businessHours[key]);
  }

  const rows = [...groups.values()].sort((a, b) =>
    Number(!a.counter) - Number(!b.counter) || b.labels.length - a.labels.length
  );
  return rows.map(({ labels, counter, dining }, index) => ({
    label: holiday && index === 0
      ? (rows.length === 1
        ? { es: "Todos los días", en: "Every day", fr: "Tous les jours" }
        : { es: "Resto de días", en: "All other days", fr: "Les autres jours" })[locale]
      : labels.join(", "),
    counter,
    dining,
  }));
}

// Refresh on the next change, including midnight. Correct the elapsed time
// when Madrid changes its UTC offset between now and the target.
function nextChange(now: Date, timeZone: string, day: BusinessDayHours) {
  const local = getLocalParts(now, timeZone);
  const target = [...getSlots(day), ...getDiningSlots(day)]
    .flatMap(({ open, close }) => [open, close])
    .filter((time) => time > local.time)
    .sort()[0] ?? "24:00";
  const delta = parseTimeToMinutes(target) - local.minutes;
  const estimate = (Math.floor(now.getTime() / 60000) + delta) * 60000;
  const actual = getLocalParts(new Date(estimate), timeZone);
  const actualMinutes = actual.minutes + (actual.dateKey === local.dateKey ? 0 : 1440);
  return estimate + (parseTimeToMinutes(target) - actualMinutes) * 60000;
}

// Share a single timestamp and configuration across the whole server render.
export const getBusinessHoursPresentation = cache(async (locale: Locale, now = new Date()) => {
  const { config, resolved } = await getResolvedBusinessHours(now);
  const { dayKey, dateKey, minutes, time } = getLocalParts(now, config.timezone);
  const { hours } = resolveBusinessHoursForDate(config, dayKey, dateKey);
  const liveStatus = getLiveStatus(locale, config, now, dayKey, dateKey, minutes);
  const holiday = isChristmas(dateKey);
  const dining = getDiningSlots(hours);
  const counterOnly = getSlots(hours).some(({ open, close }) => open <= time && time < close)
    && !dining.some(({ open, close }) => open <= time && time < close);
  const counterLabel = { es: "Solo vitrina", en: "Deli counter only", fr: "Vitrine uniquement" }[locale];

  return {
    holiday,
    rows: getServiceRows(config, locale, holiday),
    refreshAt: nextChange(now, config.timezone, hours),
    todayStatus: counterOnly ? `${liveStatus.status} · ${counterLabel}` : liveStatus.status,
    todayMessage: liveStatus.message,
    activeException: resolved.activeException,
    openingHoursSpecification: resolved.openingHoursSpecification,
    specialOpeningHoursSpecification: resolved.specialOpeningHoursSpecification,
    source: config.businessHoursSource,
  };
});

export type HoursPresentation = Awaited<ReturnType<typeof getBusinessHoursPresentation>>;
