// Rebuilds content/history.json: the weekly USD value of BariaSAFE.
// Balances come from replaying the Safe's public transfers; prices from DefiLlama. Run: npm run history
import { readFileSync, writeFileSync } from "node:fs";

const file = (p) => new URL(`../${p}`, import.meta.url);
const { safe } = JSON.parse(readFileSync(file("content/site.json"), "utf8"));
const START = Date.UTC(2025, 8, 18) / 1000; // first transfer into the Safe
const WEEK = 7 * 86400;
const now = Math.floor(Date.now() / 1000);
const AERO = "base:0x940181a94A35A4569E4529A3CDfB74e38FD98631";
const USDC = "base:0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const ETH = "coingecko:ethereum";

// Tokens the Safe held in the past and has since sold or moved.
const past = [
  ["base", "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf"],
  ["base", "0x0555E30da8f98308EdB960aa94C0Db47230d2B9c"],
  ["base", "0xc3De830EA07524a0761646a6a4e4be0e114a3C83"],
  ["base", "0x226A2FA2556C48245E57cd1cbA4C6c9e67077DD2"],
  ["base", "0x940181a94A35A4569E4529A3CDfB74e38FD98631"],
  ["base", "0x0000000f2eB9f69274678c76222B35eEc7588a65"],
  ["base", "0x3A43AEC53490CB9Fa922847385D82fe25d0E9De7"],
  ["eth", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", USDC],
  ["arb1", "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", USDC],
  ["arb1", "native", ETH],
].map(([chain, address, price]) => ({ chain, address, price: price ?? `${chain}:${address}` }));

// AERO locked as a veNFT, or on its way into sAERO Maxi, which token transfers alone do not show.
const locked = [
  { from: "2026-07-19T00:00:00Z", to: "2026-12-19T08:56:23Z", amount: 65.604, price: AERO },
  { from: "2026-12-18T13:52:18Z", to: "2026-12-19T08:56:23Z", amount: 71.1, price: AERO },
];

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`${url} answered ${res.status}`);
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

async function transfers(chain) {
  const out = [];
  let url = `https://api.safe.global/tx-service/${chain}/api/v1/safes/${safe.address}/transfers/?limit=100`;
  while (url) {
    const page = await getJson(url);
    out.push(...page.results);
    url = page.next;
  }
  return out;
}

const chains = ["base", "eth", "arb1"];
const all = Object.fromEntries(await Promise.all(chains.map(async (c) => [c, await transfers(c)])));
const me = safe.address.toLowerCase();

// Running balance of one token as [time, balance] steps.
function steps({ chain, address }) {
  const moves = all[chain]
    .filter((t) => (address === "native" ? t.type === "ETHER_TRANSFER" : t.tokenAddress?.toLowerCase() === address.toLowerCase()))
    .map((t) => {
      const value = Number(t.value) / 10 ** (address === "native" ? 18 : t.tokenInfo.decimals);
      return [Date.parse(t.executionDate) / 1000, (t.to.toLowerCase() === me ? value : 0) - (t.from.toLowerCase() === me ? value : 0)];
    })
    .sort((a, b) => a[0] - b[0]);
  let sum = 0;
  const running = moves.map(([time, change]) => [time, (sum += change)]);
  // A negative low point means an incoming transfer is missing from the service; treat it as an opening balance.
  const opening = -Math.min(0, ...running.map(([, v]) => v));
  return running.map(([time, v]) => [time, v + opening]);
}

const assets = [...safe.tokens.filter((t) => t.price), ...past].map((t) => ({ price: t.price, steps: steps(t) })).filter((a) => a.steps.length);
const ids = [...new Set([...assets, ...locked].map((a) => a.price))];
const grid = [];
for (let t = START; t < now - WEEK / 2; t += WEEK) grid.push(t);

const prices = {};
await Promise.all(
  ids.map(async (id) => {
    const [weekly, latest] = await Promise.all([
      getJson(`https://coins.llama.fi/chart/${id}?start=${START}&span=${grid.length}&period=7d&searchWidth=2d`),
      getJson(`https://coins.llama.fi/prices/current/${id}`),
    ]);
    const series = [...(weekly.coins[id]?.prices ?? []), latest.coins[id]].filter(Boolean);
    // Drop one-week glitches in the source: a price more than 3 times away from both its neighbours.
    prices[id] = series.filter(({ price }, i) => {
      const near = [series[i - 1], series[i + 1]].filter(Boolean);
      const glitch = near.length === 2 && (near.every((n) => n.price > 3 * price) || near.every((n) => price > 3 * n.price));
      if (glitch) console.warn(`Ignored a price of ${price} for ${id}`);
      return !glitch;
    });
  }),
);
function priceAt(id, time) {
  const near = prices[id].reduce((a, b) => (Math.abs(b.timestamp - time) < Math.abs(a.timestamp - time) ? b : a), { timestamp: Infinity });
  if (Math.abs(near.timestamp - time) > 2 * WEEK) throw new Error(`No price for ${id} near ${new Date(time * 1000).toISOString()}`);
  return near.price;
}

const points = [...grid, now].map((time) => {
  let value = 0;
  for (const a of assets) {
    const amount = a.steps.findLast(([t]) => t <= time)?.[1] ?? 0;
    if (amount > 1e-9) value += amount * priceAt(a.price, time);
  }
  for (const l of locked) if (Date.parse(l.from) / 1000 <= time && time < Date.parse(l.to) / 1000) value += l.amount * priceAt(l.price, time);
  return [new Date(time * 1000).toISOString().slice(0, 10), Math.round(value * 100) / 100];
});
writeFileSync(file("content/history.json"), `[\n${points.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n]\n`);
console.log(`${points.length} points, ${points[0]} to ${points.at(-1)}`);
