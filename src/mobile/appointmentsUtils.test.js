import test from "node:test";
import assert from "node:assert/strict";
import { shiftSelectedDate, toISO } from "./appointmentsUtils.js";

test("toISO uses local date parts with zero padding", () => {
  assert.equal(toISO(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
  assert.equal(toISO(new Date(2026, 10, 29)), "2026-11-29");
});

test("shiftSelectedDate advances by day, week, and month", () => {
  const baseline = new Date(2026, 10, 29);
  assert.equal(toISO(shiftSelectedDate(baseline, "day", 1)), "2026-11-30");
  assert.equal(toISO(shiftSelectedDate(baseline, "week", 1)), "2026-12-06");
  assert.equal(toISO(shiftSelectedDate(baseline, "month", 1)), "2026-12-29");
  assert.equal(toISO(shiftSelectedDate(baseline, "day", -1)), "2026-11-28");
  assert.equal(toISO(baseline), "2026-11-29");
});
