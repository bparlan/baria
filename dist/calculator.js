// Browser logic for /calculator/. Nothing that is typed here leaves the page.
import { drawChart } from "./chart.js?v=a53403bc";
import { startStudies } from "./visuals.js?v=a53403bc";
import { brandName } from "./brand.js?v=a53403bc";
import { simulate, SLICES } from "./model.js?v=a53403bc";

const { lang, today, targetDate, cases, inflation, floor, compare, projects, root, brands, t } = JSON.parse(document.getElementById("page-data").textContent);
const $ = (id) => document.getElementById(id);
const form = $("calculator");
const usd = (n, options = {}) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0, ...options }).format(n);
const big = (n) => usd(n, { notation: "compact", maximumFractionDigits: undefined, maximumSignificantDigits: 3 });
const times = (n) => `${new Intl.NumberFormat(lang, { maximumSignificantDigits: 2 }).format(n)}×`;

function row(cells) {
  const tr = document.createElement("tr");
  for (const cell of cells) {
    const td = document.createElement("td");
    td.append(...[cell].flat());
    tr.append(td);
  }
  return tr;
}
const count = (n) => new Intl.NumberFormat(lang, { maximumSignificantDigits: 2 }).format(n);
const small = (text) => Object.assign(document.createElement("small"), { textContent: text });

// An empty or impossible entry falls back to the nearest allowed value.
function read(id) {
  const input = $(id);
  const value = input.valueAsNumber;
  const clean = Math.min(Number(input.max), Math.max(Number(input.min), Number.isFinite(value) ? value : Number(input.min)));
  return Math.round(clean);
}

function update() {
  const chosen = projects.filter((p) => form.querySelector(`[value="${p.id}"]`).checked);
  const selected = document.querySelector("[name=case]:checked").value;
  $("result-case").textContent = t.cases[selected].text;
  const years = read("years");
  $("result-title").textContent = t.result.replace("{years}", years);
  $("result").classList.toggle("unavailable", !chosen.length);
  if (!chosen.length) {
    $("result").textContent = t.none;
    for (const id of ["paid", "real", ...Object.keys(cases).map((k) => `case-${k}`)]) $(id).textContent = "–";
    for (const id of ["need", "slices", "chart", "chart-rows"]) $(id).replaceChildren();
    $("income").textContent = $("staking").textContent = "";
    return;
  }
  const input = { start: read("start"), monthly: read("monthly"), years, inflation, floor, today, targetDate };
  const results = Object.fromEntries(Object.entries(cases).map(([k, kase]) => [k, simulate({ ...input, kase, projects: chosen })]));
  for (const [k, r] of Object.entries(results)) $(`case-${k}`).textContent = usd(r.value);
  const result = results[selected];

  $("result").textContent = usd(result.value);
  const withoutStaking = simulate({ ...input, kase: cases[selected], projects: chosen.map((p) => ({ ...p, stake: 0 })) });
  $("staking").textContent = chosen.some((p) => p.stake) ? t.staking.replace("{amount}", usd(result.value - withoutStaking.value)) : t.noStaking;
  $("paid").textContent = usd(result.invested);
  $("real").textContent = usd(result.real);
  $("income").textContent = t.monthlyIncome.replace("{amount}", usd((result.real * 0.04) / 12));
  $("need").replaceChildren(
    ...result.projects.map((r, i) => row([brandName(root, brands, r.symbol), times(r.multiple), [big(r.marketCap), small(t.now.replace("{amount}", big(chosen[i].marketCap)))], r.incomeNeeded === null ? t.noIncome : [big(r.incomeNeeded), small(t.now.replace("{amount}", big(chosen[i].revenue)))]])),
  );
  $("slices").replaceChildren(
    ...result.projects.map((r, i) => {
      const p = chosen[i];
      const cost = (p.price * p.supply) / SLICES;
      const growth = compare.marketCap / p.marketCap;
      return row([brandName(root, brands, r.symbol), usd(cost), count(r.slices), growth > 1 ? times(growth) : t.larger]);
    }),
  );
  const firstYear = Number(today.slice(0, 4));
  const points = result.path.map(([year, value]) => [`${firstYear + year}${today.slice(4)}`, value]);
  drawChart({ box: $("chart"), rows: $("chart-rows"), points, lang, usd, label: t.chart });
}

document.getElementById("main").addEventListener("input", update);
startStudies();
form.addEventListener("submit", (e) => e.preventDefault());
update();
