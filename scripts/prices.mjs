// Rebuilds content/prices.json: daily prices for /rebalancer/, five years plus the year before that the averages need.
// Prices from DefiLlama. Run: npm run prices
import { readFileSync, writeFileSync } from "node:fs";

const file = (p) => new URL(`../${p}`, import.meta.url);
const { assets } = JSON.parse(readFileSync(file("content/rebalancer.json"), "utf8"));
const DAY = 86400;
const DAYS = 2230;
const PART = 500; // The most days the source gives in one answer
const start = Math.floor(Date.now() / 1000 / DAY) * DAY - (DAYS - 1) * DAY;
const date = (i) => new Date((start + i * DAY) * 1000).toISOString().slice(0, 10);

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${url} answered ${res.status}`);
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

const prices = {};
await Promise.all(
  assets.map(async ({ symbol, id }) => {
    const key = `coingecko:${id}`;
    const parts = await Promise.all(
      Array.from({ length: Math.ceil(DAYS / PART) }, (_, i) =>
        getJson(`https://coins.llama.fi/chart/${key}?start=${start + i * PART * DAY}&span=${Math.min(PART, DAYS - i * PART)}&period=1d&searchWidth=12h`),
      ),
    );
    const row = Array(DAYS).fill(null);
    for (const part of parts) for (const { timestamp, price } of part.coins[key]?.prices ?? []) row[Math.round((timestamp - start) / DAY)] = price;
    row.length = DAYS;
    const first = row.findIndex((p) => p !== null);
    if (first < 0) throw new Error(`No prices for ${symbol}`);
    let missing = 0;
    for (let i = first + 1; i < DAYS; i++) {
      missing = row[i] === null ? missing + 1 : 0;
      if (missing > 5) throw new Error(`No price for ${symbol} near ${date(i)}`);
      row[i] ??= row[i - 1];
    }
    for (let i = first + 1; i < DAYS - 1; i++) {
      // Drop one-day glitches: far above or far below both neighbours.
      const near = [row[i - 1], row[i + 1]];
      if (!near.every((n) => row[i] > 1.6 * n) && !near.every((n) => n > 1.6 * row[i])) continue;
      console.warn(`Ignored a price of ${row[i]} for ${symbol} on ${date(i)}`);
      row[i] = row[i - 1];
    }
    prices[symbol] = row.map((p) => (p === null ? null : Number(p.toPrecision(5))));
  }),
);
const rows = assets.map(({ symbol }) => `${JSON.stringify(symbol)}:${JSON.stringify(prices[symbol])}`);
writeFileSync(file("content/prices.json"), `{"start":"${date(0)}","prices":{\n${rows.join(",\n")}\n}}\n`);
console.log(`${DAYS} days, ${date(0)} to ${date(DAYS - 1)}, ${assets.length} assets`);
