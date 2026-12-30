// Rebuilds content/glossary-facts.json: today's facts for /projects/. The calculator's six projects have their own file.
// Run: npm run glossary. It takes about four minutes, because CoinGecko limits free requests.
import { readFileSync, writeFileSync } from "node:fs";

const file = (p) => new URL(`../${p}`, import.meta.url);
const { projects } = JSON.parse(readFileSync(file("content/glossary.json"), "utf8"));
const list = Object.entries(projects).filter(([, p]) => !p.calculator);

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${url} answered ${res.status}`);
    await new Promise((r) => setTimeout(r, 30000));
  }
}
// The sum over a project's parts, or null where the source has no number.
async function yearly(slugs, kind) {
  const parts = await Promise.all(
    slugs.map(async (slug) => {
      const res = await fetch(`https://api.llama.fi/summary/fees/${slug}?dataType=${kind}`, { signal: AbortSignal.timeout(20000) });
      return res.ok ? (await res.json()).total1y ?? null : null;
    }),
  );
  const known = parts.filter((n) => n !== null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0)) : null;
}

const ids = list.map(([, p]) => p.id).filter(Boolean);
const markets = await getJson(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids.join(",")}`);
const facts = {};
for (const [key, p] of list) {
  const m = markets.find((x) => x.id === p.id);
  if (p.id && !m?.market_cap) throw new Error(`No market value for ${key}`);
  let supplyGrowth = null;
  if (p.id && !p.stable) {
    await new Promise((r) => setTimeout(r, 13000)); // One at a time, for the same limit
    const chart = await getJson(`https://api.coingecko.com/api/v3/coins/${p.id}/market_chart?vs_currency=usd&days=365&interval=daily`);
    const [cap, price] = [chart.market_caps[0][1], chart.prices[0][1]];
    if (cap && price) supplyGrowth = Math.round((m.circulating_supply / (cap / price) - 1) * 1000) / 10;
  }
  const [revenue, toHolders] = p.fees ? await Promise.all([yearly(p.fees, "dailyRevenue"), yearly(p.fees, "dailyHoldersRevenue")]) : [null, null];
  facts[key] = { marketCap: m?.market_cap ?? null, supplyGrowth, revenue, toHolders };
  console.log(key, JSON.stringify(facts[key]));
}
writeFileSync(file("content/glossary-facts.json"), JSON.stringify({ date: new Date().toISOString().slice(0, 10), facts }, null, 2) + "\n");
