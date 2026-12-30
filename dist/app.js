// Browser logic: reads the public state of BariaSAFE. The support signature lives in support.js.
import { drawChart } from "./chart.js?v=db9007a9";
import { brandImage } from "./brand.js?v=db9007a9";
import { startStudies } from "./visuals.js?v=db9007a9";
import { startNewsletter } from "./newsletter.js?v=db9007a9";
import { startSupport } from "./support.js?v=db9007a9";
import { startWall } from "./wall.js?v=db9007a9";

const { lang, root, brands, safe, support, history, t } = JSON.parse(document.getElementById("page-data").textContent);
const $ = (id) => document.getElementById(id);
const usd = (n) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" }).format(n);
const amount = (n) => new Intl.NumberFormat(lang, { maximumSignificantDigits: 5 }).format(n);

function el(tag, text, attrs = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
const link = (text, href, cls = "") => el("a", text, { href, class: cls, target: "_blank", rel: "noopener noreferrer" });
function row(...parts) {
  const li = document.createElement("li");
  parts.forEach((p, i) => li.append(i ? " " : "", p));
  return li;
}

async function getJson(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

async function rpcBatch(chain, calls) {
  const body = JSON.stringify(calls.map(([method, params], id) => ({ jsonrpc: "2.0", id, method, params })));
  let lastError;
  for (const url of safe.chains[chain].rpc) {
    try {
      const out = await getJson(url, { method: "POST", headers: { "content-type": "application/json" }, body });
      return calls.map((_, id) => {
        const item = out.find((r) => r.id === id);
        if (!item || typeof item.result !== "string" || item.result === "0x") throw new Error(`No result for call ${id}`);
        return item.result;
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const toUnits = (hex, decimals) => Number(BigInt(hex)) / 10 ** decimals;

const read = (to, data) => ["eth_call", [{ to, data }, "latest"]];
const balanceOf = "0x70a08231" + safe.address.slice(2).toLowerCase().padStart(64, "0");
const balances = (chain) => {
  const tokens = safe.tokens.filter((k) => k.chain === chain);
  return { tokens, calls: tokens.map((k) => (k.address === "native" ? ["eth_getBalance", [safe.address, "latest"]] : read(k.address, balanceOf))) };
};
const chart = (points) => drawChart({ box: $("safe-chart"), rows: $("safe-chart-rows"), points, lang, usd, label: t.chart });

// Balances on every chain and current prices are needed before a total can be shown.
async function showHoldings(chains) {
  const ids = [...new Set(safe.tokens.map((k) => k.price).filter(Boolean))];
  const [held, prices] = await Promise.all([
    Promise.all(chains),
    getJson(safe.prices + ids.join(",")).then((r) => r.coins, (error) => console.error("Prices:", error)),
  ]);
  const list = held.flat().map((h) => ({ ...h, value: h.price ? h.quantity * prices?.[h.price]?.price : undefined }));
  const complete = list.every((h) => !h.price || Number.isFinite(h.value));
  const shown = list.filter((h) => h.quantity > 0 && (!complete || !h.price || h.value >= 1)).sort((a, b) => (complete ? (b.value ?? -1) - (a.value ?? -1) : 0));
  $("safe-holdings").replaceChildren(
    ...shown.map((h) => {
      const tr = document.createElement("tr");
      const { explorer, name } = safe.chains[h.chain];
      const asset = el("td", "");
      asset.append(brandImage(root, brands, h.brand), link(h.symbol, h.address === "native" ? `${explorer}/address/${safe.address}` : `${explorer}/token/${h.address}?a=${safe.address}`));
      if (name) asset.append(" ", el("small", name));
      const value = !h.price ? t.noPrice : complete ? (h.estimate ? "≈ " : "") + usd(h.value) : "–";
      tr.append(asset, el("td", amount(h.quantity), { class: "mono" }), el("td", value, { class: "mono" }));
      return tr;
    }),
  );
  if (!complete) {
    $("safe-total").textContent = t.pricesFailed;
    $("safe-total").classList.add("unavailable");
    return;
  }
  // The treasury as one line, each token in its own colour.
  const priced = shown.filter((h) => h.value);
  $("safe-stripe").replaceChildren(
    ...priced.map((h) => {
      const part = document.createElement("i");
      part.style.flexGrow = h.value;
      part.style.background = brands[h.brand].color;
      return part;
    }),
  );
  const total = list.reduce((sum, h) => sum + (h.value ?? 0), 0);
  $("safe-total").textContent = usd(total);
  const today = new Date().toISOString().slice(0, 10);
  chart([...history.filter(([date]) => date < today), [today, total]]);
}

async function loadState() {
  const base = balances("base");
  const state = rpcBatch("base", [
    read(safe.address, "0xa0e67e2b"), // getOwners()
    read(safe.address, "0xe75235b8"), // getThreshold()
    read(safe.address, "0xaffed0e0"), // nonce()
    ...base.calls,
  ]);
  const eth = balances("eth");
  const quantities = (tokens, hex) => tokens.map((k, i) => ({ ...k, quantity: toUnits(hex[i], k.decimals) }));
  const holdings = showHoldings([
    state.then((r) => quantities(base.tokens, r.slice(3))),
    rpcBatch("eth", eth.calls).then((r) => quantities(eth.tokens, r)),
  ]);
  holdings.catch(() => {}); // Reported below, once the rest of the state is on the page.

  const [ownersHex, threshold, nonce] = await state;
  const words = ownersHex.slice(2).match(/.{64}/g).slice(2);
  const owners = words.map((w) => "0x" + w.slice(24));
  $("safe-threshold").textContent = t.of.replace("{n}", Number(threshold)).replace("{total}", owners.length);
  setStudies({ need: Number(threshold), total: owners.length });
  $("safe-nonce").textContent = Number(nonce);

  // Signers without a public profile are named by their last four characters.
  const known = (address) => safe.signers.findIndex((s) => s.address?.toLowerCase() === address);
  const order = (address) => (known(address) < 0 ? safe.signers.length : known(address));
  const xIcon = $("safe-signers").querySelector("svg");
  $("safe-signers").replaceChildren(
    ...owners
      .sort((a, b) => order(a) - order(b))
      .map((address) => {
        const s = safe.signers[known(address)];
        const tail = "…" + (s?.address ?? address).slice(-4);
        const wallet = link(tail, `${safe.explorer}/address/${address}`, "mono");
        if (!s?.name) return row(el("span", tail, { class: "mono" }), wallet);
        const profile = link(s.name, `https://x.com/${s.x}`);
        if (xIcon) profile.prepend(xIcon.cloneNode(true));
        return row(profile, wallet);
      }),
  );
  await holdings;
  $("safe-status").textContent = t.updated.replace("{time}", new Date().toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" }));
}

function describe(tx) {
  if (tx.to === safe.address && !tx.data && tx.value === "0") return t.cancelled;
  try {
    const name = JSON.parse(tx.origin).name;
    if (typeof name === "string" && name) return name.split(":")[0].slice(0, 40);
  } catch {
    // Older transactions have no app name.
  }
  return t.generic;
}

async function loadRecent() {
  const { results } = await getJson(`${safe.api}/safes/${safe.address}/multisig-transactions/?executed=true&limit=5`);
  $("safe-recent").replaceChildren(
    ...results.map((tx) => {
      const date = new Date(tx.executionDate).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });
      return row(link(`#${tx.nonce} ${describe(tx)}`, `${safe.explorer}/tx/${tx.transactionHash}`), el("span", date, { class: "mono" }));
    }),
  );
}

chart(history);
const setStudies = startStudies({ need: 2, total: safe.signers.length });
loadState().catch((error) => {
  console.error("Safe state:", error);
  $("safe-status").textContent = $("safe-total").classList.contains("unavailable") ? t.failed : `${t.failed} ${t.snapshot}`;
});
loadRecent().catch((error) => {
  console.error("Safe history:", error);
  $("safe-recent").replaceChildren(row(link(t.history, safe.app)));
});
startNewsletter({ t: t.newsletter });
startSupport({ support, t: t.support, lang });
startWall();
