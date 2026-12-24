// Rebuilds content/projects.json: today's facts about the projects in the calculator. Run: npm run projects
// It takes about two minutes, because CoinGecko limits free requests.
import { readFileSync, writeFileSync } from "node:fs";

const file = (p) => new URL(`../${p}`, import.meta.url);
const { projects } = JSON.parse(readFileSync(file("content/calculator.json"), "utf8"));
const YEAR = 365.25 * 86400;
const now = Math.floor(Date.now() / 1000);

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${url} answered ${res.status}`);
    await new Promise((r) => setTimeout(r, 30000));
  }
}
const ids = projects.map((p) => `coingecko:${p.id}`).join(",");
const pastPrices = async (years) => (await getJson(`https://coins.llama.fi/prices/historical/${Math.round(now - years * YEAR)}/${ids}`)).coins;
const yearly = async (slug, kind) => (slug ? Math.round((await getJson(`https://api.llama.fi/summary/fees/${slug}?dataType=${kind}`)).total1y) : null);
const nearest = (list, date) => list.reduce((a, b) => (Math.abs(b.date - date) < Math.abs(a.date - date) ? b : a));

const [markets, oneYear, fiveYears, tvl] = await Promise.all([
  getJson(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${projects.map((p) => p.id).join(",")}`),
  pastPrices(1),
  pastPrices(5),
  getJson("https://api.llama.fi/v2/historicalChainTvl"),
]);

const facts = {};
for (const p of projects) {
  const m = markets.find((x) => x.id === p.id);
  await new Promise((r) => setTimeout(r, 15000)); // One at a time, for the same limit
  const chart = await getJson(`https://api.coingecko.com/api/v3/coins/${p.id}/market_chart?vs_currency=usd&days=365&interval=daily`);
  const supplyThen = chart.market_caps[0][1] / chart.prices[0][1];
  const [revenue, toHolders] = await Promise.all([yearly(p.fees, "dailyRevenue"), yearly(p.fees, "dailyHoldersRevenue")]);
  facts[p.id] = {
    price: m.current_price,
    marketCap: m.market_cap,
    supply: m.circulating_supply,
    maxSupply: p.id === "bitcoin" ? m.max_supply : p.id === "ethereum" ? null : m.total_supply,
    supplyGrowth: Math.round((m.circulating_supply / supplyThen - 1) * 10000) / 100,
    revenue,
    toHolders,
    price1y: oneYear[`coingecko:${p.id}`]?.price ?? null,
    price5y: fiveYears[`coingecko:${p.id}`]?.price ?? null,
  };
}
const sector = { now: Math.round(tvl.at(-1).tvl), past: Math.round(nearest(tvl, now - 5 * YEAR).tvl) };
writeFileSync(file("content/projects.json"), JSON.stringify({ date: new Date().toISOString().slice(0, 10), sector, facts }, null, 2) + "\n");
console.log(JSON.stringify({ sector, facts }, null, 1));
