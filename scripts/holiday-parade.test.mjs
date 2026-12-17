import assert from "node:assert/strict";
import test from "node:test";
import { getHolidayScene, paradePhase } from "../lib/holiday-parade.ts";

for (const [instant, expected] of [
  ["2026-12-16T22:59:59.999Z", null],
  ["2026-12-16T23:00:00.000Z", "santa"],
  ["2026-12-25T22:59:59.999Z", "santa"],
  ["2026-12-25T23:00:00.000Z", "kings"],
  ["2026-12-31T23:00:00.000Z", "kings"],
  ["2027-01-05T22:59:59.999Z", "kings"],
  ["2027-01-05T23:00:00.000Z", null],
  ["2027-01-07T12:00:00.000Z", null],
  ["2027-12-24T12:00:00.000Z", null],
]) {
  test(`Madrid · ${instant} · ${expected ?? "sin animación"}`, () => {
    assert.equal(getHolidayScene(new Date(instant)), expected);
  });
}

test("Las escenas mantienen sus fechas durante los 22 días del calendario", () => {
  for (let day = 17; day <= 38; day++) {
    const scene = getHolidayScene(new Date(Date.UTC(2026, 11, day, 12)));
    assert.equal(scene, day <= 25 ? "santa" : day <= 36 ? "kings" : null);
  }
});

test("Cada visita reproduce una vez, sin reiniciarse al cambiar de pestaña", () => {
  let phase = "waiting";
  for (let visit = 0; visit < 3; visit++) {
    phase = paradePhase(phase, "visible");
    assert.equal(phase, "loading");
    phase = paradePhase(phase, "loaded");
    assert.equal(phase, "playing");
    assert.equal(paradePhase(phase, "visible"), "playing");
    phase = paradePhase(phase, "finish");
    assert.equal(phase, "done");
    assert.equal(paradePhase(phase, "visible"), "done");
    assert.equal(paradePhase(phase, "loaded"), "done");
    phase = paradePhase(phase, "restore");
    assert.equal(phase, "waiting");
  }
});

test("Volver con el historial reinicia incluso una reproducción interrumpida", () => {
  for (const phase of ["loading", "playing", "done"]) {
    const restored = paradePhase(phase, "restore");
    assert.equal(restored, "waiting");
    assert.equal(paradePhase(restored, "visible"), "loading");
  }
});

test("Una carga tardía no reactiva una escena cancelada", () => {
  const cancelled = paradePhase("loading", "finish");
  assert.equal(paradePhase(cancelled, "loaded"), "done");
});
