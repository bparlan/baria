import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { everyStart, largestFall, replay, weeksIn } from "../src/rebalance.js";

const json = (p) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8"));
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const day = (i) => new Date(Date.UTC(2026, 0, 1 + 7 * i)).toISOString().slice(0, 10);
const run = (A, B, more = {}) => replay({ dates: A.map((_, i) => day(i)), prices: { A, B }, weights: { A: 50, B: 50 }, amount: 1000, years: 5, band: 5, cost: 0, ...more });

test("prices that swing and come back: rebalancing gains, holding does not", () => {
  const r = run([1, 2, 1], [1, 1, 1]);
  near(r.held, 1000);
  near(r.value, 1125); // 1500 split into 750 + 750, then the first half halves
  assert.equal(r.trades.length, 2);
});

test("one price that keeps rising: rebalancing falls behind", () => {
  const r = run([1, 2, 4], [1, 1, 1]);
  near(r.held, 2500);
  near(r.value, 2250);
  assert.ok(r.difference < 0);
});

test("inside the limit nothing is traded, and both ways end the same", () => {
  const r = run([1, 1.1, 1.2], [1, 1, 1]);
  assert.equal(r.trades.length, 0);
  near(r.value, r.held);
});

test("costs are taken from the amount that is traded", () => {
  const r = run([1, 2], [1, 1], { cost: 1 });
  near(r.trades[0].sold, 250);
  near(r.paid, 2.5);
  near(r.value, 1497.5);
});

test("an asset without a price at the start is left out, and the others share its part", () => {
  const r = run([1, 1, 1], [null, 1, 9]);
  assert.deepEqual([r.used, r.left], [["A"], ["B"]]);
  near(r.value, 1000);
  assert.equal(run([1, 1], [1, 1], { weights: { A: 0, B: 0 } }).path, undefined);
});

test("the size of the numbers does not matter, only their proportion", () => near(run([1, 3, 2], [1, 1, 2], { weights: { A: 1, B: 1 } }).value, run([1, 3, 2], [1, 1, 2]).value));

test("the largest fall is measured from the highest point before it", () => near(largestFall([10, 20, 5, 30, 24]), 0.75));

test("real prices: complete, recent and usable for every choice on the page", () => {
  const { dates, prices } = json("prices.json");
  const { assets, years, bands, cost, defaults } = json("rebalancer.json");
  assert.ok(dates.length > weeksIn(5));
  assert.equal(assets.reduce((sum, a) => sum + a.weight, 0), 100);
  for (const { symbol } of assets) {
    assert.equal(prices[symbol].length, dates.length);
    const first = prices[symbol].findIndex((p) => p !== null);
    assert.ok(prices[symbol].slice(first).every((p) => p > 0), `${symbol} has a gap`);
  }
  const weights = Object.fromEntries(assets.map((a) => [a.symbol, a.weight]));
  for (const y of years) for (const band of bands) {
    const r = replay({ dates, prices, weights, amount: defaults.amount, years: y, band, cost });
    assert.ok(r.value > 0 && r.held > 0);
    near(r.mix.reduce((sum, m) => sum + m.rebalanced, 0), 1);
    near(r.path[0][1], defaults.amount);
  }
  const starts = everyStart({ dates, prices, weights, amount: 1000, years: 1, band: 5, cost });
  assert.ok(starts.count > 200 && starts.worst <= starts.middle && starts.middle <= starts.best);
});
