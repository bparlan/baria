// View layer for /calculator/. The numbers in the results come from calculator.js in the browser.
import { SLICES } from "./model.js";
import { brandLogo, esc, ext, longDate, renderShell, study } from "./page.mjs";

export function renderCalculator({ lang, t, site, calculator, facts, brands, icons, version }) {
  const c = t.calculator;
  const l = c.labels;
  const { defaults, projects, cases } = calculator;
  const big = (n) => new Intl.NumberFormat(lang.code, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", notation: "compact", maximumSignificantDigits: 3 }).format(n);
  const price = (n) => new Intl.NumberFormat(lang.code, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: n < 1000 ? 2 : 0 }).format(n);
  const percent = (n) => new Intl.NumberFormat(lang.code, { style: "percent", maximumFractionDigits: 1 }).format(n / 100);
  const field = (id, label, min, max, step = 1, value = defaults[id]) =>
    `<label for="${id}">${esc(label)}</label><input id="${id}" name="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${value}">`;
  const change = ({ price: now, price5y }) => (price5y ? percent(Math.round((now / price5y - 1) * 100)) : "–");
  const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

  const card = (p) => {
    const f = facts.facts[p.id];
    const info = c.info[p.id];
    return `      <div class="box project">
        <h3>${brandLogo(root, brands, p.symbol, 28)}${esc(p.name)} <span class="mono">${p.symbol}</span></h3>
        <p><b>${esc(l.role)}:</b> ${esc(info.role)}</p>
        <p><b>${esc(l.owns)}:</b> ${esc(info.owns)}</p>
        <p><b>${esc(l.route)}:</b> ${esc(info.route)}</p>
        <p><b>${esc(c.risk)}:</b> ${esc(info.risk)}</p>
        <dl>
          ${fact(esc(l.cap), big(f.marketCap))}
          ${fact(esc(l.revenue), f.revenue ? big(f.revenue) : esc(l.none))}
          ${fact(esc(l.holders), f.toHolders ? big(f.toHolders) : esc(l.none))}
          ${fact(esc(l.ratio), f.revenue ? esc(l.times.replace("{n}", new Intl.NumberFormat(lang.code).format(Math.round(f.marketCap / f.revenue)))) : "–")}
          ${fact(esc(l.supply), percent(f.supplyGrowth))}
          ${fact(esc(l.stake), p.stake ? `<a href="${p.stakeSource}" ${ext}>${esc(l.year.replace("{n}", percent(p.stake)))}</a>` : esc(l.none))}
          ${fact(esc(l.target), `<a href="${p.targetSource}" ${ext}>${price(p.target)}</a>`)}
        </dl>
        <p class="actions"><a class="button" href="${p.url}" ${ext}>${esc(l.visit)}</a></p>
      </div>`;
  };

  // The size comparison, with the numbers filled in.
  const sliceBody = c.sliceBody.replace("{size}", big(calculator.compare.marketCap)).replace("{slice}", price(calculator.compare.marketCap / SLICES));
  const root = lang.path ? "../../" : "../";
  const back = `<a class="button back" href="../">${icons.arrow}${esc(c.back)}</a>`;

  const body = `    <header class="box wide calc-title">
      <p>${back}</p>
      ${study("rails")}
      <h1 lang="en">${esc(c.h1)}</h1>
      <p class="slogan">${esc(c.subtitle)}</p>
      <p>${esc(c.intro)}</p>
    </header>

    <form class="box wide" id="calculator">
      <h2>${esc(c.form)}</h2>
      <div class="fields">
        <div>${field("start", c.start, 0, 100000000)}</div>
        <div>${field("monthly", c.monthly, 0, 1000000)}</div>
        <div>${field("years", c.years, 1, 20)}</div>
      </div>
      <fieldset><legend>${esc(c.projects)}</legend>
${projects.map((p) => `        <label class="check"><input type="checkbox" name="project" value="${p.id}" checked> ${brandLogo(root, brands, p.symbol)} ${esc(p.name)}</label>`).join("\n")}
      </fieldset>
    </form>

    <section class="box wide">
      <fieldset class="cases"><legend>${esc(c.case)}</legend>
${Object.keys(cases)
  .map((k) => `        <label><input type="radio" name="case" value="${k}"${k === "slow" ? " checked" : ""}><span>${esc(c.cases[k].name)}<b id="case-${k}">–</b></span></label>`)
  .join("\n")}
      </fieldset>
      <p id="result-case"></p>
      <h2 id="result-title">${esc(c.result.replace("{years}", defaults.years))}</h2>
      <p class="total" id="result" role="status">–</p>
      <p id="staking"></p>
      <dl class="facts">
        <div><dt>${esc(c.paid)}</dt><dd id="paid">–</dd></div>
        <div><dt>${esc(c.real)}</dt><dd id="real">–</dd></div>
      </dl>
      <p id="income"></p>
      <h3>${esc(c.chart)}</h3>
      <div class="chart" id="chart"></div>
      <p class="note">${esc(c.chartNote)}</p>
      <details>
        <summary>${esc(t.safe.table)}</summary>
        <div class="scroll"><table><thead><tr><th scope="col">${esc(t.safe.date)}</th><th scope="col">${esc(t.safe.value)}</th></tr></thead><tbody id="chart-rows"></tbody></table></div>
      </details>
    </section>

    <section class="box wide">
      <h2>${esc(c.needTitle)}</h2>
      <p>${esc(c.needBody)}</p>
      <table class="need">
        <thead><tr><th scope="col">${esc(c.project)}</th><th scope="col">${esc(c.multiple)}</th><th scope="col">${esc(c.value)}</th><th scope="col">${esc(c.income)}</th></tr></thead>
        <tbody id="need"></tbody>
      </table>
    </section>

    <section class="box wide">
      <h2>${esc(c.sliceTitle)}</h2>
      <p>${esc(c.sliceIntro)}</p>
      <table class="need">
        <thead><tr>${c.sliceHead.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody id="slices"></tbody>
      </table>
      <p>${esc(sliceBody)} <a href="${calculator.compare.source}" ${ext}>${esc(c.sources)}</a></p>
      <p class="note">${esc(c.sliceNote)}</p>
      <h3>${esc(c.methodTitle)}</h3>
      <ol class="how">${c.method.map((m) => `<li>${esc(m)}</li>`).join("")}</ol>
    </section>

    <section class="box wide">
      <h2>${esc(c.pastTitle)}</h2>
      <p>${esc(c.pastBody.replace("{then}", big(facts.sector.past)).replace("{now}", big(facts.sector.now)))}</p>
      <table>
        <thead><tr>${c.pastHead.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${projects.map((p) => `<tr><td>${p.symbol}</td><td>${facts.facts[p.id].price5y ? price(facts.facts[p.id].price5y) : esc(c.noPrice)}</td><td>${price(facts.facts[p.id].price)}</td><td>${change(facts.facts[p.id])}</td></tr>`).join("")}</tbody>
      </table>
    </section>

    <section class="wide roadmap">
      <div class="heading"><h2>${esc(c.factsTitle)}</h2><p>${esc(c.factsBody)} <a href="../projects/">${esc(t.protocols.button)}</a></p></div>
${projects.map(card).join("\n")}
    </section>

    <section class="box wide">
      <h2>${esc(c.howTitle)}</h2>
      <ul class="how">${c.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
    </section>

    <section class="box wide">
      <h2>${esc(c.noteTitle)}</h2>
      <p>${esc(c.note)}</p>
      <p class="note">${esc(c.date.replace("{date}", longDate(lang, facts.date)))}. ${esc(c.sources)}: ${calculator.sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
    </section>

    <p class="wide back-row">${back}</p>`;

  const data = {
    lang: lang.code,
    today: facts.date,
    root,
    brands,
    targetDate: calculator.targetDate,
    cases,
    inflation: defaults.inflation,
    floor: calculator.floor,
    compare: { marketCap: calculator.compare.marketCap },
    projects: projects.map(({ id, symbol, stake, target }) => ({ id, symbol, stake, target, ...facts.facts[id] })),
    t: { cases: c.cases, staking: c.staking, noStaking: c.noStaking, result: c.result, monthlyIncome: c.monthlyIncome, chart: c.chart, now: c.now, noIncome: c.noIncome, larger: c.larger, none: c.none },
  };
  return renderShell({ lang, t, site, icons, version, slug: "calculator/", title: c.title, description: c.description, script: "calculator.js", data, body });
}
