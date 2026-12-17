import assert from "node:assert/strict";
import test from "node:test";
import { getHolidayScene, paradeSessionKey } from "../lib/holiday-parade.ts";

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

test("Cada festividad ocupa una única clave de sesión en los 22 días del calendario", () => {
  const keys = new Map();
  for (let day = 17; day <= 38; day++) {
    const scene = getHolidayScene(new Date(Date.UTC(2026, 11, day, 12)));
    assert.equal(scene, day <= 25 ? "santa" : day <= 36 ? "kings" : null);
    if (!scene) continue;
    const key = paradeSessionKey(scene);
    keys.set(key, (keys.get(key) ?? 0) + 1);
  }
  assert.deepEqual([...keys.values()], [9, 11]);
});
