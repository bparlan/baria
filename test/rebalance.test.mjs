import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { daysIn, everyStart, largestFall, prepare, replay, TECHNIQUES, withoutOne } from "../src/rebalance.js";

const json = (p) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8"));
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const day = (i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const run = (A, B, more = {}) => replay({ dates: A.map((_, i) => day(i)), prices: { A, B }, weights: { A: 50, B: 50 }, amount: 1000, years: 5, band: 5, cost: 0, ...more });

test("prices that swing and come back: rebalancing gains, holding does not", () => {
  const r = run([1, 2, 1], [1, 1, 1]);
  near(r.held, 1000);
  near(r.value, 1125); // 1500 split into 750 + 750, then the first half halves
  assert.equal(r.trades, 2);
});

test("one price that keeps rising: rebalancing falls behind", () => {
  const r = run([1, 2, 4], [1, 1, 1]);
  near(r.held, 2500);
  near(r.value, 2250);
});

test("inside the limit nothing is traded, and both ways end the same", () => {
  const r = run([1, 1.1, 1.2], [1, 1, 1]);
  assert.equal(r.trades, 0);
  near(r.value, r.held);
});

test("costs are taken from the amount that is sold", () => {
  const r = run([1, 2], [1, 1], { cost: 1 });
  near(r.paid, 2.5); // 250 sold
  near(r.value, 1497.5);
  near(r.mix.reduce((sum, m) => sum + m.part, 0), 1);
});

test("half-size trades and letting winners run sell half as much", () => {
  near(run([1, 2], [1, 1], { cost: 1, on: ["half"] }).paid, 1.25);
  near(run([1, 2], [1, 1], { cost: 1, on: ["winners"] }).paid, 1.25);
});

test("an asset without a price at the start is left out, and the others share its part", () => {
  const r = run([1, 1, 1], [null, 1, 9]);
  assert.deepEqual([r.used, r.left], [["A"], ["B"]]);
  near(r.value, 1000);
  assert.equal(run([1, 1], [1, 1], { weights: { A: 0, B: 0 } }).path, undefined);
});

test("the largest fall is measured from the highest point before it", () => near(largestFall([10, 20, 5, 30, 24]), 0.75));

const market = json("prices.json");
const settings = json("rebalancer.json");
const dates = market.prices.BTC.map((_, i) => new Date(Date.parse(market.start) + i * 86400e3).toISOString().slice(0, 10));
const signals = prepare({ dates, prices: market.prices });
const pick = (key) => Object.fromEntries(settings.assets.map((a) => [a.symbol, a[key]]));
const options = { dates, prices: market.prices, signals, weights: pick("weight"), ranges: pick("range"), amount: 1000, band: settings.band, cost: settings.cost, first: dates.length - 1 - daysIn(5) };

test("real prices: 16 assets, no gaps, a mix of 100%, and enough days before the longest start", () => {
  assert.equal(settings.assets.length, 16);
  assert.equal(settings.assets.reduce((sum, a) => sum + a.weight, 0), 100);
  assert.ok(options.first > 395);
  for (const { symbol } of settings.assets) {
    const row = market.prices[symbol];
    assert.equal(row.length, dates.length);
    assert.ok(row.slice(row.findIndex((p) => p !== null)).every((p) => p > 0), `${symbol} has a gap`);
  }
});

test("averages match a direct calculation", () => {
  const d = 1500;
  const part = (s) => market.prices[s].slice(d - 199, d + 1);
  near(signals.average.BTC[d], part("BTC").reduce((a, b) => a + b) / 200);
  const moves = (s) => Array.from({ length: 90 }, (_, k) => Math.log(market.prices[s][d - 89 + k] / market.prices[s][d - 90 + k]));
  const [x, y] = [moves("BTC"), moves("ETH")];
  const mean = (list) => list.reduce((a, b) => a + b) / 90;
  const expected = mean(x.map((v, i) => v * y[i])) - mean(x) * mean(y);
  const at = signals.symbols.indexOf("BTC") * signals.symbols.length + signals.symbols.indexOf("ETH");
  assert.ok(Math.abs(signals.together[d][at] - expected) < 1e-12);
});

test("every technique works alone, together, and for every time on the page", () => {
  for (const years of settings.years) for (const on of [[], TECHNIQUES, ...TECHNIQUES.map((k) => [k])]) {
    const r = replay({ ...options, years, on });
    assert.ok(Number.isFinite(r.value) && r.value > 0, `${years} ${on}`);
    near(r.path[0][1], 1000);
    near(r.mix.reduce((sum, m) => sum + m.part, 0), 1);
    assert.ok(r.mix.every((m) => m.part >= -1e-12));
  }
});

test("no technique can see the future: later prices never change earlier values", () => {
  const cut = dates.length - 300;
  const changed = Object.fromEntries(Object.entries(market.prices).map(([s, row], i) => [s, row.map((p, d) => (p !== null && d >= cut ? p * (1 + ((d + i) % 7) / 3) : p))]));
  const from = dates.length - 1 - daysIn(3);
  const real = replay({ ...options, from, on: TECHNIQUES });
  const other = replay({ ...options, prices: changed, signals: prepare({ dates, prices: changed }), from, on: TECHNIQUES });
  for (let i = 0; i < cut - from; i++) near(other.path[i][1], real.path[i][1]);
  assert.notEqual(real.value, other.value);
});

test("without dollars in the mix the dollar rules do nothing, and nothing breaks", () => {
  const weights = { ...options.weights, USD: 0 };
  near(replay({ ...options, weights, years: 3, on: ["shield", "filter"] }).value, replay({ ...options, weights, years: 3 }).value);
  near(replay({ ...options, weights: { USD: 1 }, years: 3, on: TECHNIQUES }).difference, 0);
});

test("the checks for luck and for one asset", () => {
  const starts = everyStart({ ...options, years: 1, on: TECHNIQUES });
  assert.ok(starts.count > 100 && starts.worst <= starts.middle && starts.middle <= starts.best);
  const one = withoutOne({ ...options, years: 5, on: TECHNIQUES });
  near(one.difference, replay({ ...options, years: 5, on: TECHNIQUES, weights: { ...options.weights, [one.symbol]: 0 } }).difference);
});
