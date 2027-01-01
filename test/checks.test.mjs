import { test } from "node:test";
import assert from "node:assert/strict";
import { findProblems } from "../scripts/checks.mjs";

const months = (...ms) => Object.fromEntries(ms.map(m => [m, "file"]));
const Q1 = ["2027-01", "2027-02", "2027-03"];
const good = () => ({
  streams: {
    mixed: { dates: ["2027-01-06", "2027-02-03", "2027-03-03"], sources: months(...Q1) },
    packaging: { dates: ["2027-01-06", "2027-02-03", "2027-03-03"], sources: months(...Q1) },
    glass: { dates: ["2027-01-27"], sources: months(...Q1) },
    green: { dates: [], sources: {} },
  },
});
const on = d => new Date(`${d}T05:00:00Z`);

test("complete schedule has no problems", () => {
  assert.deepEqual(findProblems(good(), on("2027-01-04")), []);
});

test("reports a stream whose next period is missing", () => {
  const s = good();
  s.streams.packaging = { dates: ["2026-12-03"], sources: months("2026-12") };
  const p = findProblems(s, on("2026-12-28"));
  assert.equal(p.length, 1);
  assert.match(p[0], /^packaging: no schedule found for 2027-01/);
});

test("reports covered months without dates, glass only after a full quarter", () => {
  const s = good();
  s.streams.packaging.dates.splice(1, 1);
  assert.match(findProblems(s, on("2027-01-04")).join(), /^packaging: schedule covers 2027-02 /);
  const g = good();
  g.streams.glass.dates = [];
  assert.match(findProblems(g, on("2027-01-04")).join(), /^glass: schedule covers 2027-01, 2027-02, 2027-03 /);
});

test("green waste is required only in season", () => {
  const s = good();
  for (const k of ["mixed", "packaging", "glass"]) {
    s.streams[k].sources["2027-04"] = "file";
    s.streams[k].dates.push("2027-04-07");
  }
  assert.deepEqual(findProblems(s, on("2027-03-22")), []);
  assert.match(findProblems(s, on("2027-03-29")).join(), /^green: no schedule found for 2027-04/);
});
