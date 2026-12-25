import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fadedYears, growthIndex, priceMultiple, simulate, supplyIndex } from "../src/model.js";

const json = (p) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8"));
const flat = { symbol: "A", price: 10, marketCap: 1000, supply: 100, maxSupply: null, supplyGrowth: 0, revenue: 50, stake: 0, price5y: 20, target: 100 };
const base = { projects: [flat], kase: { growth: 0, reach: 100 }, start: 1000, monthly: 100, years: 10, inflation: 0, floor: 5, today: "2026-12-31", targetDate: "2030-12-31" };
const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)), `${a} is not ${b}`);

test("without growth, you get back what you put in", () => {
  const r = simulate(base);
  near(r.invested, 13000);
  near(r.value, 13000);
  assert.equal(r.path.length, 11);
});

test("staking alone compounds yearly", () => {
  near(simulate({ ...base, monthly: 0, projects: [{ ...flat, stake: 5 }] }).value, 1000 * 1.05 ** 10);
});

test("growth fades: half the rate after five years", () => {
  near((fadedYears(5.001) - fadedYears(5)) / 0.001, 0.5, 1e-3);
  assert.ok(fadedYears(1000) < 7.3);
});

test("new tokens dilute only up to the maximum supply", () => {
  near(supplyIndex({ ...flat, maxSupply: 120, supplyGrowth: 10 }, 1), 1.1);
  near(supplyIndex({ ...flat, maxSupply: 120, supplyGrowth: 10 }, 10), 1.2);
  const r = simulate({ ...base, monthly: 0, projects: [{ ...flat, maxSupply: 125, supplyGrowth: 50 }] });
  near(r.value, 800); // The value of the project stays the same, split over 25% more tokens
  near(r.projects[0].marketCap, 1000);
  near(r.projects[0].incomeNeeded, 50);
});

test("fast growth slows to the normal rate, and slow growth is left alone", () => {
  near(growthIndex(5, 5, 20), 1.05 ** 20);
  near(growthIndex(3, 5, 20), 1.03 ** 20);
  near(growthIndex(30, 5, 60) / growthIndex(30, 5, 59), 1.05, 1e-3);
  assert.ok(growthIndex(30, 5, 20) > 1.05 ** 20 && growthIndex(30, 5, 20) < 1.3 ** 20);
});

test("a slice is one 20-millionth of the supply, and new tokens shrink it", () => {
  const big = { ...flat, supply: 40e6 }; // One slice is 2 tokens, or $20
  near(simulate({ ...base, monthly: 0, projects: [big] }).projects[0].slices, 50);
  near(simulate({ ...base, monthly: 0, projects: [{ ...big, supplyGrowth: 50, maxSupply: 50e6 }] }).projects[0].slices, 40);
});

test("bank targets are reached on the date, then grow at the normal rate", () => {
  const kase = { targets: true };
  const context = { yearsToTarget: 4, floor: 5 };
  near(priceMultiple(flat, kase, 4, context), 10);
  near(priceMultiple(flat, kase, 9, context), 10 * 1.05 ** 5);
  assert.ok(priceMultiple(flat, kase, 2, context) < 10);
});

test("a token without a five-year price uses the average of the others", () => {
  const r = simulate({ ...base, monthly: 0, kase: { past: true }, projects: [flat, { ...flat, symbol: "B", price5y: null }] });
  near(r.projects[0].multiple, r.projects[1].multiple);
  assert.ok(r.value < 1000);
});

test("inflation lowers the result in today's money", () => {
  near(simulate({ ...base, monthly: 0, inflation: 3 }).real, 1000 / 1.03 ** 10);
});

test("real project data gives finite results in every future", () => {
  const { projects, cases, defaults, floor, targetDate } = json("calculator.json");
  const { facts, date } = json("projects.json");
  const all = projects.map((p) => ({ ...p, ...facts[p.id] }));
  for (const p of all) for (const key of ["price", "marketCap", "supply", "supplyGrowth"]) assert.ok(Number.isFinite(p[key]), `${p.id} ${key}`);
  for (const kase of Object.values(cases)) {
    for (const years of [1, 10, 20]) {
      const r = simulate({ ...defaults, floor, years, projects: all, kase, today: date, targetDate });
      assert.ok(Number.isFinite(r.value) && r.value > 0 && Number.isFinite(r.real));
    }
  }
});
