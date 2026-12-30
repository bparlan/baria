// Rebuilds content/prices.json: five years of weekly prices for /rebalancer/. Prices from DefiLlama. Run: npm run prices
import { readFileSync, writeFileSync } from "node:fs";

const file = (p) => new URL(`../${p}`, import.meta.url);
const { assets } = JSON.parse(readFileSync(file("content/rebalancer.json"), "utf8"));
const DAY = 86400;
const today = Math.floor(Date.now() / 1000 / DAY) * DAY;
const grid = Array.from({ length: 263 }, (_, i) => today - (262 - i) * 7 * DAY); // A little over five years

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
    const data = await getJson(`https://coins.llama.fi/chart/${key}?start=${grid[0]}&span=${grid.length}&period=7d&searchWidth=2d`);
    const series = (data.coins[key]?.prices ?? []).filter(({ price }, i, all) => {
      // Drop one-week glitches: a price more than 3 times away from both its neighbours.
      const near = [all[i - 1], all[i + 1]].filter(Boolean);
      const glitch = near.length === 2 && (near.every((n) => n.price > 3 * price) || near.every((n) => price > 3 * n.price));
      if (glitch) console.warn(`Ignored a price of ${price} for ${symbol}`);
      return !glitch;
    });
    if (!series.length) throw new Error(`No prices for ${symbol}`);
    prices[symbol] = grid.map((time) => {
      if (time < series[0].timestamp - 4 * DAY) return null; // Not traded yet
      const near = series.reduce((a, b) => (Math.abs(b.timestamp - time) < Math.abs(a.timestamp - time) ? b : a));
      if (Math.abs(near.timestamp - time) > 14 * DAY) throw new Error(`No price for ${symbol} near ${new Date(time * 1000).toISOString()}`);
      return Number(near.price.toPrecision(5));
    });
  }),
);
const dates = grid.map((t) => new Date(t * 1000).toISOString().slice(0, 10));
const rows = assets.map(({ symbol }) => `    ${JSON.stringify(symbol)}: ${JSON.stringify(prices[symbol])}`);
writeFileSync(file("content/prices.json"), `{\n  "dates": ${JSON.stringify(dates)},\n  "prices": {\n${rows.join(",\n")}\n  }\n}\n`);
console.log(`${dates.length} weeks, ${dates[0]} to ${dates.at(-1)}, ${assets.length} assets`);
