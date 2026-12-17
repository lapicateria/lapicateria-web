import assert from "node:assert/strict";
import { test } from "node:test";
import defaults from "../content/conversion-settings.json" with { type: "json" };
import { getBusinessHoursPresentation, getBusinessHoursSnapshot, getServiceRows } from "../lib/business-hours.ts";
import { getResolvedConversionState, readConversionConfig, withSafeDefaults, writeConversionConfig } from "../lib/conversion.ts";
import { getLocalParts, isChristmas } from "../lib/service-calendar.ts";

// Never use real KV or write local settings from these tests.
process.env.NODE_ENV = "production";
process.env.KV_REST_API_URL = "";

const days = {
  "2026-12-17": 17, "2026-12-18": 17, "2026-12-19": 18, "2026-12-20": 17,
  "2026-12-21": 17, "2026-12-22": 17, "2026-12-23": 17, "2026-12-24": 20,
  "2026-12-25": null, "2026-12-26": 18, "2026-12-27": 17, "2026-12-28": 17,
  "2026-12-29": 17, "2026-12-30": 17, "2026-12-31": 20,
  "2027-01-01": null, "2027-01-02": 18, "2027-01-03": 17, "2027-01-04": 17,
  "2027-01-05": 17, "2027-01-06": null, "2027-01-07": null,
};

function madridWinter(date, time) {
  return new Date(`${date}T${time}:00+01:00`);
}

async function checkDay(date, start, end, holiday) {
  const at = (time) => madridWinter(date, time);
  const close = end && `${end}:00`;
  const hours = await getBusinessHoursPresentation("es", at("12:00"));
  assert.equal(hours.holiday, holiday);
  assert.equal(hours.activeException?.date ?? null, holiday ? date : null);
  if (holiday) {
    const spec = hours.specialOpeningHoursSpecification[0];
    assert.equal(spec.validFrom, date);
    assert.equal(spec.validThrough, date);
    assert.equal(spec.opens, start ?? "00:00");
    assert.equal(spec.closes, close ?? "00:00");
  }

  const times = ["00:00", "08:59", "09:00", "11:59", "12:00", "16:59", "17:00",
    "17:59", "18:00", "19:59", "20:00", "21:30", "23:59"];
  for (const time of times) {
    const status = await getBusinessHoursSnapshot(at(time));
    const { resolved } = await getResolvedConversionState(at(time));
    const open = Boolean(start && time >= start && time < close);
    const dining = open && time >= "12:00";
    assert.equal(status.isOpenNow, open, date + " vitrina " + time);
    assert.equal(resolved.isDiningNow, dining, date + " restauración " + time);
    assert.deepEqual(resolved.diningToday, end ? [{ open: "12:00", close }] : []);
    assert.equal(resolved.hoursToday, end ? `${start}–${close}` : "cerrado");
    if (!dining) {
      assert.equal(resolved.matchedRule, null);
      assert.equal(resolved.label, open ? "Solo vitrina" : "Cerrado");
    }
  }
}

for (const [date, end] of Object.entries(days)) {
  test(`${date} · ${end ? "09:00–" + end + ":00" : "cierre total"}`, () =>
    checkDay(date, end ? "09:00" : null, end, true));
}

for (const [date, start] of Object.entries({
  "2027-01-08": "09:00", "2027-01-09": "09:00", "2027-01-10": "12:00",
  "2027-01-11": "09:00", "2027-01-12": null, "2027-01-13": null, "2027-01-14": "09:00",
})) {
  test(`${date} · horario semanal`, () => checkDay(date, start, start ? 17 : null, false));
}

test("El aviso y el JSON-LD cambian a medianoche de Madrid en los tres idiomas", async () => {
  for (const locale of ["es", "en", "fr"]) {
    const before = await getBusinessHoursPresentation(locale, new Date("2026-12-16T22:59:59Z"));
    const first = await getBusinessHoursPresentation(locale, new Date("2026-12-16T23:00:00Z"));
    const last = await getBusinessHoursPresentation(locale, new Date("2027-01-07T22:59:59Z"));
    const after = await getBusinessHoursPresentation(locale, new Date("2027-01-07T23:00:00Z"));
    assert.deepEqual([before.holiday, first.holiday, last.holiday, after.holiday], [false, true, true, false]);
    assert.equal(before.refreshAt, Date.parse("2026-12-16T23:00:00Z"));
    assert.equal(last.refreshAt, Date.parse("2027-01-07T23:00:00Z"));
    assert.equal(after.refreshAt, Date.parse("2027-01-08T08:00:00Z"));
    assert.deepEqual(first.specialOpeningHoursSpecification.map(s => s.validFrom), Object.keys(days));
    assert.deepEqual(after.specialOpeningHoursSpecification, []);
    assert.deepEqual(after.openingHoursSpecification.map(s => [s.dayOfWeek, s.opens, s.closes]), [
      ["Monday", "09:00", "17:00"], ["Thursday", "09:00", "17:00"],
      ["Friday", "09:00", "17:00"], ["Saturday", "09:00", "17:00"], ["Sunday", "12:00", "17:00"],
    ]);
    assert.deepEqual(last.rows.map(r => r.dining), ["12:00–17:00", "12:00–18:00", "12:00–20:00", ""]);
    assert.deepEqual(after.rows.map(r => r.counter), ["09:00–17:00", "12:00–17:00", ""]);
  }
});

test("Próxima apertura tras dos festivos y cambios de horario de verano", async () => {
  const status = await getBusinessHoursSnapshot(new Date("2027-01-05T16:00Z"));
  assert.deepEqual([status.nextOpenOffset, status.nextOpenDayKey, status.nextOpenTime], [3, "friday", "09:00"]);
  for (const [now, opening] of [
    ["2027-03-27T23:10Z", "2027-03-28T10:00Z"],
    ["2027-10-30T22:10Z", "2027-10-31T11:00Z"],
  ]) {
    const hours = await getBusinessHoursPresentation("es", new Date(now));
    assert.equal(hours.refreshAt, Date.parse(opening));
    assert.equal(getLocalParts(new Date(opening), defaults.timezone).time, "12:00");
  }
});

test("KV antiguo conserva los ajustes y respeta los festivos editados después de guardar", async (t) => {
  const old = structuredClone(defaults);
  delete old.businessHoursVersion;
  old.timezone = "UTC";
  old.businessHours.friday.secondary = { open: "20:00", close: "24:00" };
  old.businessHours.saturday.primary.close = "22:00";
  old.override.customMessage = "Mensaje del propietario";
  old.planOptions.solo_tapas.label = "Plan personalizado";
  old.stateCopy.quiet.label = "Sin esperas";
  old.automaticRules.friday = [{ start: "12:30", end: "14:00", state: "busy" },
    { start: "20:00", end: "21:29", state: "very_busy" }];
  const closed = old.businessHoursExceptions[0];
  old.businessHoursExceptions = [{ ...closed, date: "2026-12-24" }, { ...closed, date: "2027-02-01" }];
  let stored = JSON.stringify(old);
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const [command, , value] = JSON.parse(options.body);
    if (command === "SET") stored = value;
    return Response.json({ result: command === "GET" ? stored : "OK" });
  });
  process.env.KV_REST_API_URL = "https://kv.invalid";
  process.env.KV_REST_API_TOKEN = "test";
  t.after(() => { process.env.KV_REST_API_URL = ""; });
  const config = await readConversionConfig(true);
  assert.equal(stored, JSON.stringify(old));
  assert.equal(config.timezone, "Europe/Madrid");
  assert.deepEqual(config.businessHours, defaults.businessHours);
  assert.equal(config.businessHoursExceptions.filter(e => isChristmas(e.date)).length, 22);
  assert.equal(config.businessHoursExceptions.find(e => e.date === "2026-12-24").primary.close, "20:00");
  assert.equal(config.businessHoursExceptions.at(-1).date, "2027-02-01");
  for (const key of ["override", "planOptions", "stateCopy"]) assert.deepEqual(config[key], old[key]);
  assert.deepEqual(config.automaticRules.friday, old.automaticRules.friday.slice(0, 1));
  assert.deepEqual(withSafeDefaults(config), config);

  config.businessHoursExceptions.push({ ...closed, date: "2027-03-01" });
  config.businessHours.monday.primary.open = "10:00";
  config.businessHoursExceptions.find(e => e.date === "2026-12-24").primary.close = "16:00";
  await writeConversionConfig(config);
  const saved = await readConversionConfig(true);
  assert.equal(saved.businessHours.monday.primary.open, "10:00");
  assert.ok(getServiceRows(saved, "es", true).some(r => r.dining === "12:00–16:00"));
  const future = await getBusinessHoursSnapshot(madridWinter("2027-03-01", "13:00"));
  assert.equal(future.todayStatus, "closed_today");
});
