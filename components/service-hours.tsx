import { TrackedReservationLink } from "@/components/tracked-reservation-link";
import type { HoursPresentation } from "@/lib/business-hours";
import { christmas } from "@/lib/service-calendar";
import { getDictionary, type Locale } from "@/lib/i18n";

const copy = {
  es: {
    title: "Horarios y espacios",
    christmas: "Horarios especiales de Navidad",
    message: "Durante estas fechas recomendamos reservar con antelación. En las horas de mayor afluencia, los tiempos de espera pueden ser superiores a los habituales.",
    counter: "Vitrina",
    dining: "Restauración",
    closed: "Cerrado",
    spaces: "Vitrina en los puestos 32–35, sin servicio de desayunos. Restauración en Taberna Barbadillo, Salón Faustino y Terraza.",
    terrace: "La apertura de nuestra terraza está sujeta a las condiciones meteorológicas.",
  },
  en: {
    title: "Opening hours and spaces",
    christmas: "Special Christmas opening hours",
    message: "We recommend booking in advance over the holidays. At peak times, you may have to wait longer than usual.",
    counter: "Deli counter",
    dining: "Dining",
    closed: "Closed",
    spaces: "Deli counter at stalls 32–35. We do not serve breakfast. Dining at Taberna Barbadillo, Salón Faustino and Terraza.",
    terrace: "Our terrace opens subject to weather conditions.",
  },
  fr: {
    title: "Horaires et espaces",
    christmas: "Horaires spéciaux de Noël",
    message: "Pendant les fêtes, nous vous recommandons de réserver à l’avance. Aux heures de forte affluence, les temps d’attente peuvent être plus longs que d’habitude.",
    counter: "Vitrine",
    dining: "Restauration",
    closed: "Fermé",
    spaces: "Vente en vitrine aux stands 32–35, sans service de petit-déjeuner. Restauration à la Taberna Barbadillo, au Salón Faustino et en terrasse.",
    terrace: "L’ouverture de notre terrasse dépend des conditions météorologiques.",
  },
};

type HoursProps = {
  locale: Locale;
  hours: HoursPresentation;
};

function holidayDates(locale: Locale) {
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
  return format.formatRange(new Date(christmas.start), new Date(christmas.end));
}

function Schedule({ locale, hours }: HoursProps) {
  const c = copy[locale];
  return (
    <dl className="divide-y divide-border/70 text-sm leading-6 text-charcoal tabular-nums">
      {hours.rows.map(({ label, counter, dining }) => (
        <div key={label} className="py-2">
          <dt className="font-semibold text-ink">{label}</dt>
          {counter ? (
            <dd className="flex flex-wrap gap-x-4">
              <span>{c.counter} <span className="whitespace-nowrap">{counter}</span></span>
              <span>{c.dining} <span className="whitespace-nowrap">{dining || c.closed}</span></span>
            </dd>
          ) : (
            <dd className="font-semibold text-sand-500">{c.closed}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

export function ServiceHours({ locale, hours }: HoursProps) {
  const c = copy[locale];
  return (
    <div className="space-y-2 text-sm leading-6 text-charcoal">
      <p className="font-semibold text-ink">{hours.holiday ? c.christmas : c.title}</p>
      {hours.holiday && <p className="text-sand-500">{holidayDates(locale)}</p>}
      <Schedule locale={locale} hours={hours} />
      <p>{c.spaces}</p>
      <p className="border-l-2 border-sand-300 pl-3">{c.terrace}</p>
    </div>
  );
}

export function ChristmasNotice({ locale, hours }: HoursProps) {
  if (!hours.holiday) return null;
  const c = copy[locale];
  return (
    <section aria-labelledby="christmas-title" className="px-5 pt-6 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-6xl items-center gap-5 rounded-[1.75rem] border border-border bg-gradient-to-br from-cream via-bone to-white p-5 shadow-[0_14px_36px_#49210e10] sm:p-8 lg:grid-cols-2 lg:gap-10 lg:px-10">
        <div className="space-y-4">
          <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-sand-500">
            <span aria-hidden="true" className="text-2xl">✦</span>
            {holidayDates(locale)}
          </p>
          <h2 id="christmas-title" className="font-display text-4xl leading-tight text-balance text-ink sm:text-5xl">
            {c.christmas}
          </h2>
          <p className="max-w-lg leading-7 text-charcoal">{c.message}</p>
          <TrackedReservationLink
            label={getDictionary(locale).cta.reserve}
            locale={locale}
            location="christmas_notice"
          />
        </div>
        <div className="border-t border-border pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
          <Schedule locale={locale} hours={hours} />
          <p className="mt-3 text-sm leading-6 text-charcoal">{c.terrace}</p>
        </div>
      </div>
    </section>
  );
}
