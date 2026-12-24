// Fails if BariaSAFE holds a token worth more than $1 that content/site.json does not list, because the total would be too low.
import { readFileSync } from "node:fs";

const { safe } = JSON.parse(readFileSync(new URL("../content/site.json", import.meta.url), "utf8"));
const me = safe.address.toLowerCase();
const llama = { base: "base", eth: "ethereum" };
const missing = [];
for (const chain of ["base", "eth"]) {
  const held = new Map();
  let url = `https://api.safe.global/tx-service/${chain}/api/v1/safes/${safe.address}/transfers/?limit=100`;
  while (url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    const page = await res.json();
    for (const t of page.results.filter((t) => t.type === "ERC20_TRANSFER" && t.tokenInfo)) {
      const token = held.get(t.tokenAddress) ?? { symbol: t.tokenInfo.symbol, amount: 0 };
      const value = Number(t.value) / 10 ** t.tokenInfo.decimals;
      token.amount += (t.to.toLowerCase() === me ? value : 0) - (t.from.toLowerCase() === me ? value : 0);
      held.set(t.tokenAddress, token);
    }
    url = page.next;
  }
  const listed = new Set(safe.tokens.filter((k) => k.chain === chain).map((k) => k.address.toLowerCase()));
  const unknown = [...held].filter(([address, k]) => k.amount > 0 && !listed.has(address.toLowerCase()));
  if (!unknown.length) continue;
  // Spam tokens have no market price, so they drop out here.
  const { coins } = await (await fetch(`https://coins.llama.fi/prices/current/${unknown.map(([a]) => `${llama[chain]}:${a}`).join(",")}`)).json();
  for (const [address, k] of unknown) {
    const value = k.amount * (coins[`${llama[chain]}:${address}`]?.price ?? 0);
    if (value > 1) missing.push(`${k.symbol} (${chain} ${address}), about $${value.toFixed(2)}`);
  }
}
if (missing.length) {
  console.error(`Add to content/site.json:\n${missing.join("\n")}`);
  process.exit(1);
}
console.log("Every token worth more than $1 is listed.");
