// Browser logic for /rebalancer/. It only replays past prices. Nothing that is typed here leaves the page.
import { drawChart } from "./chart.js?v=4cae8e10";
import { everyStart, replay } from "./rebalance.js?v=4cae8e10";

const { lang, years, cost, assets, dates, prices, t } = JSON.parse(document.getElementById("page-data").textContent);
const $ = (id) => document.getElementById(id);
const usd = (n) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(n);
const percent = (n, digits = 1) => new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: digits }).format(n);
const signed = (n, digits = 1) => new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: digits, signDisplay: "exceptZero" }).format(n);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

// An empty or impossible entry falls back to the nearest allowed value.
function read(input) {
  const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : Number(input.min);
  return Math.min(Number(input.max), Math.max(Number(input.min), value));
}

function driftRow({ symbol, target, held, change }, _, mix) {
  const widest = Math.max(...mix.flatMap((m) => [m.target, m.held]));
  const tr = document.createElement("tr");
  for (const text of [symbol, signed(change, 0), percent(target)]) tr.append(Object.assign(document.createElement("td"), { textContent: text }));
  const cell = document.createElement("td");
  const bar = Object.assign(document.createElement("div"), { className: "bar" });
  const part = document.createElement("span");
  const mark = document.createElement("i");
  part.style.width = `${(held / widest) * 100}%`;
  mark.style.left = `${(target / widest) * 100}%`;
  bar.append(part, mark);
  cell.append(percent(held), bar);
  tr.append(cell);
  return tr;
}

function update() {
  const weights = Object.fromEntries(assets.map((a) => [a.symbol, read($(`w-${a.symbol}`))]));
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  $("sum").textContent = Math.abs(sum - 100) < 0.05 ? "" : fill(t.sum, { sum: percent(sum / 100) });
  const options = { dates, prices, weights, amount: read($("amount")), band: Number($("band").value), cost };
  const results = Object.fromEntries(years.map((y) => [y, replay({ ...options, years: y })]));
  for (const y of years) $(`years-${y}`).textContent = results[y].path ? signed(results[y].difference) : "–";

  const chosen = Number(document.querySelector("[name=years]:checked").value);
  const r = results[chosen];
  const names = Object.fromEntries(assets.map((a) => [a.symbol, a.name]));
  $("left").textContent = r.left.length ? fill(t.left, { names: new Intl.ListFormat(lang).format(r.left.map((s) => names[s])) }) : "";
  $("result").classList.toggle("unavailable", !r.path);
  $("luck").hidden = !r.path;
  if (!r.path) {
    $("result").textContent = t.none;
    for (const id of ["value", "held"]) $(id).textContent = "–";
    for (const id of ["explain", "trades", "falls"]) $(id).textContent = "";
    for (const id of ["chart", "chart-rows", "drift"]) $(id).replaceChildren();
    $("luck-few").hidden = true;
    return;
  }

  $("result").textContent = signed(r.difference);
  $("explain").textContent = fill(Math.abs(r.difference) < 0.0005 ? t.same : r.difference > 0 ? t.higher : t.lower, { amount: usd(options.amount), difference: percent(Math.abs(r.difference)) });
  const [low, high] = [Math.min(r.value, r.held), Math.max(r.value, r.held)];
  if (high < options.amount) $("explain").append(` ${t.bothLost}`);
  if (low > options.amount) $("explain").append(` ${t.bothWon}`);
  $("value").textContent = usd(r.value);
  $("held").textContent = usd(r.held);
  $("trades").textContent = fill(r.trades.length === 0 ? t.noTrades : r.trades.length === 1 ? t.oneTrade : t.tradesText, { count: r.trades.length, cost: usd(r.paid) });
  $("falls").textContent = fill(t.falls, { rebalanced: percent(r.fall, 0), held: percent(r.heldFall, 0) });
  $("drift").replaceChildren(...r.mix.map(driftRow));
  drawChart({ box: $("chart"), rows: $("chart-rows"), points: r.path, lang, usd, label: t.chart, names: [t.rebalanced, t.held] });

  const luck = everyStart({ ...options, years: chosen });
  const few = luck.count < 20;
  $("luck").hidden = few;
  $("luck-few").hidden = !few;
  if (few) return;
  $("luck-count").textContent = fill(t.luckCount, luck);
  $("luck-text").textContent = fill(t.luckText, luck);
  $("luck-bar").style.width = `${(luck.better / luck.count) * 100}%`;
  $("luck-range").textContent = fill(t.luckRange, { worst: signed(luck.worst), middle: signed(luck.middle), best: signed(luck.best) });
}

function setWeights(weight) {
  for (const a of assets) $(`w-${a.symbol}`).value = weight(a);
  update();
}
$("conservative").addEventListener("click", () => setWeights((a) => a.weight));
$("equal").addEventListener("click", () => setWeights(() => Math.round(10000 / assets.length) / 100));
$("main").addEventListener("input", update);
$("rebalancer").addEventListener("submit", (e) => e.preventDefault());
update();
