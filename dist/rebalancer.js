// Browser logic for /rebalancer/. It only replays past prices. Nothing that is typed here leaves the page.
import { drawChart } from "./chart.js?v=56ca1b8f";
import { brandName } from "./brand.js?v=56ca1b8f";
import { startStudies } from "./visuals.js?v=56ca1b8f";
import { daysIn, everyStart, prepare, replay, TECHNIQUES, withoutOne } from "./rebalance.js?v=56ca1b8f";

const { lang, root, brands, years, band, cost, assets, prices: file, t } = JSON.parse(document.getElementById("page-data").textContent);
const $ = (id) => document.getElementById(id);
const number = (options) => (n) => new Intl.NumberFormat(lang, options).format(n);
const usd = number({ style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
const percent = number({ style: "percent", maximumFractionDigits: 0 });
const signed = number({ style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const signedWhole = number({ style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" });
const points = number({ maximumFractionDigits: 1, signDisplay: "exceptZero" });
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const names = Object.fromEntries(assets.map((a) => [a.symbol, a.name]));
const ranges = Object.fromEntries(assets.map((a) => [a.symbol, a.range]));
const boxes = Object.fromEntries(TECHNIQUES.map((k) => [k, document.querySelector(`[name=technique][value=${k}]`)]));
let market;

// An empty or impossible entry falls back to the nearest allowed value.
function read(input) {
  const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : Number(input.min);
  return Math.min(Number(input.max), Math.max(Number(input.min), value));
}

function assetRow({ symbol, target, part, tokens, change }, _, mix) {
  const widest = Math.max(...mix.flatMap((m) => [m.target, m.part]));
  const tr = document.createElement("tr");
  for (const content of [brandName(root, brands, symbol), signedWhole(change), signedWhole(tokens)]) {
    const td = document.createElement("td");
    td.append(content);
    tr.append(td);
  }
  const cell = document.createElement("td");
  const bar = Object.assign(document.createElement("div"), { className: "bar" });
  const fillBar = document.createElement("span");
  const mark = document.createElement("i");
  fillBar.style.background = brands[symbol].color;
  fillBar.style.width = `${(part / widest) * 100}%`;
  mark.style.left = `${(target / widest) * 100}%`;
  bar.append(fillBar, mark);
  cell.append(number({ style: "percent", maximumFractionDigits: 1 })(part), bar);
  tr.append(cell);
  return tr;
}

let later;
function update() {
  clearTimeout(later);
  const weights = Object.fromEntries(assets.map((a) => [a.symbol, read($(`w-${a.symbol}`))]));
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  $("sum").textContent = Math.abs(sum - 100) < 0.05 ? "" : fill(t.sum, { sum: number({ style: "percent", maximumFractionDigits: 1 })(sum / 100) });
  const on = TECHNIQUES.filter((k) => boxes[k].checked);
  const options = { ...market, weights, ranges, amount: read($("amount")), band, cost, on };
  const results = Object.fromEntries(years.map((y) => [y, replay({ ...options, years: y })]));
  for (const y of years) $(`years-${y}`).textContent = results[y].path ? signed(results[y].difference) : "–";

  const chosen = Number(document.querySelector("[name=years]:checked").value);
  const r = results[chosen];
  $("left").textContent = r.left.length ? fill(t.left, { names: new Intl.ListFormat(lang).format(r.left.map((s) => names[s])) }) : "";
  $("result").classList.toggle("unavailable", !r.path);
  if (!r.path) {
    $("result").textContent = t.none;
    for (const id of ["value", "held", ...TECHNIQUES.map((k) => `effect-${k}`)]) $(id).textContent = "–";
    for (const id of ["explain", "simple", "trades", "falls", "one"]) $(id).textContent = "";
    for (const id of ["chart", "chart-rows", "drift"]) $(id).replaceChildren();
    $("luck").hidden = $("luck-few").hidden = true;
    return;
  }

  $("result").textContent = signed(r.difference);
  const [low, high] = [Math.min(r.value, r.held), Math.max(r.value, r.held)];
  $("explain").textContent = [
    fill(Math.abs(r.difference) < 0.0005 ? t.same : r.difference > 0 ? t.higher : t.lower, { amount: usd(options.amount), difference: number({ style: "percent", maximumFractionDigits: 1 })(Math.abs(r.difference)) }),
    high < options.amount ? t.bothLost : low > options.amount ? t.bothWon : "",
  ].join(" ");
  $("value").textContent = usd(r.value);
  $("held").textContent = usd(r.held);
  $("simple").textContent = on.length ? fill(t.simple, { band, difference: signed(replay({ ...options, years: chosen, on: [] }).difference) }) : "";
  $("trades").textContent = fill(r.trades === 0 ? t.noTrades : r.trades === 1 ? t.oneTrade : t.tradesText, { count: r.trades, cost: usd(r.paid) });
  $("falls").textContent = fill(t.falls, { rebalanced: percent(r.fall), held: percent(r.heldFall) });
  $("drift").replaceChildren(...r.mix.map(assetRow));
  // One point a week is enough for the chart and keeps the table readable.
  const weekly = r.path.filter((_, i) => (r.path.length - 1 - i) % 7 === 0);
  drawChart({ box: $("chart"), rows: $("chart-rows"), points: weekly, lang, usd, label: t.chart, names: [t.rebalanced, t.held] });

  // The slower checks follow after the page has shown the result.
  later = setTimeout(() => {
    for (const k of TECHNIQUES) {
      const other = replay({ ...options, years: chosen, on: boxes[k].checked ? on.filter((x) => x !== k) : [...on, k] }).difference;
      const effect = (boxes[k].checked ? r.difference - other : other - r.difference) * 100;
      $(`effect-${k}`).textContent = fill(t.points, { n: points(effect) });
    }
    const one = withoutOne({ ...options, years: chosen });
    $("one").textContent = one ? fill(t.one, { name: names[one.symbol], without: signed(one.difference), difference: signed(r.difference) }) : "";
    const luck = everyStart({ ...options, years: chosen });
    const few = luck.count < 20;
    $("luck").hidden = few;
    $("luck-few").hidden = !few;
    if (few) return;
    $("luck-count").textContent = fill(t.luckCount, luck);
    $("luck-text").textContent = fill(t.luckText, luck);
    $("luck-bar").style.width = `${(luck.better / luck.count) * 100}%`;
    $("luck-range").textContent = fill(t.luckRange, { worst: signed(luck.worst), middle: signed(luck.middle), best: signed(luck.best) });
  }, 60);
}

startStudies();
$("rebalancer").addEventListener("submit", (e) => e.preventDefault());
try {
  const res = await fetch(file);
  if (!res.ok) throw new Error(`Prices answered ${res.status}`);
  const { start, prices } = await res.json();
  const dates = prices.BTC.map((_, i) => new Date(Date.parse(start) + i * 86400e3).toISOString().slice(0, 10));
  market = { dates, prices, signals: prepare({ dates, prices }), first: dates.length - 1 - daysIn(Math.max(...years)) };

  const setWeights = (weight) => {
    for (const a of assets) $(`w-${a.symbol}`).value = weight(a);
    update();
  };
  const setTechniques = (checked) => {
    for (const k of TECHNIQUES) boxes[k].checked = checked;
    update();
  };
  $("default-mix").addEventListener("click", () => setWeights((a) => a.weight));
  $("equal").addEventListener("click", () => setWeights(() => 100 / assets.length));
  $("all-on").addEventListener("click", () => setTechniques(true));
  $("all-off").addEventListener("click", () => setTechniques(false));
  $("main").addEventListener("input", update);
  update();
} catch (error) {
  console.error(error);
  $("result").textContent = t.failed;
}
