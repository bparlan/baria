// View layer for /rebalancer/. The numbers in the results come from rebalancer.js in the browser.
import { brandLogo, esc, ext, longDate, renderShell, study } from "./page.mjs";
import { TECHNIQUES } from "./rebalance.js";

export function renderRebalancer({ lang, t, site, rebalancer, history5y, brands, icons, version }) {
  const r = t.rebalancer;
  const { defaults, years, assets, band, cost, sources } = rebalancer;
  const percent = (n) => new Intl.NumberFormat(lang.code, { style: "percent", maximumFractionDigits: 1 }).format(n / 100);
  const root = lang.path ? "../../" : "../";
  const back = `<a class="button back" href="../">${icons.arrow}${esc(t.calculator.back)}</a>`;
  const span = (n) => esc((n === 1 ? r.year : r.years).replace("{n}", n));
  const head = (cells) => `<thead><tr>${cells.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>`;

  const body = `    <header class="box wide calc-title">
      <p>${back}</p>
      ${study("balance")}
      <h1>${esc(r.h1)}</h1>
      <p class="slogan">${esc(r.subtitle)}</p>
      <p>${esc(r.intro)}</p>
      <p class="note">${esc(r.never)}</p>
    </header>

    <form class="box wide" id="rebalancer">
      <h2>${esc(r.form)}</h2>
      <div class="amount"><label for="amount">${esc(r.amount)}</label><input id="amount" type="number" inputmode="decimal" min="1" max="100000000" step="any" value="${defaults.amount}"></div>
      <fieldset class="weights"><legend>${esc(r.mix)}</legend>
${assets.map((a) => `        <div><label for="w-${a.symbol}" title="${esc(a.name)}">${brandLogo(root, brands, a.symbol, 18)}${a.symbol}</label><input id="w-${a.symbol}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${a.weight}" aria-label="${esc(a.name)}"></div>`).join("\n")}
      </fieldset>
      <p class="note" id="sum" role="status"></p>
      <p class="actions"><button type="button" id="default-mix">${esc(r.defaultMix)}</button> <button type="button" id="equal">${esc(r.equal)}</button></p>
    </form>

    <section class="box wide">
      <fieldset class="cases"><legend>${esc(r.since)}</legend>
${years.map((y) => `        <label><input type="radio" name="years" value="${y}"${y === defaults.years ? " checked" : ""}><span>${span(y)}<b id="years-${y}">–</b></span></label>`).join("\n")}
      </fieldset>
      <h2>${esc(r.result)}</h2>
      <p class="total unavailable" id="result" role="status">${esc(r.loading)}</p>
      <p id="explain"></p>
      <dl class="facts">
        <div><dt>${esc(r.rebalanced)}</dt><dd id="value">–</dd></div>
        <div><dt>${esc(r.held)}</dt><dd id="held">–</dd></div>
      </dl>
      <p id="simple"></p>
      <p id="trades"></p>
      <p id="falls"></p>
      <p class="note" id="left"></p>
      <h3>${esc(r.chart)}</h3>
      <p class="legend"><span><i class="key"></i>${esc(r.rebalanced)}</span> <span><i class="key second"></i>${esc(r.held)}</span></p>
      <div class="chart" id="chart"></div>
      <details>
        <summary>${esc(t.safe.table)}</summary>
        <div class="scroll"><table>${head([t.safe.date, r.rebalanced, r.held])}<tbody id="chart-rows"></tbody></table></div>
      </details>
    </section>

    <section class="box wide">
      <h2>${esc(r.luckTitle)}</h2>
      <p>${esc(r.luckBody)}</p>
      <div id="luck">
        <p class="total" id="luck-count">–</p>
        <p id="luck-text"></p>
        <div class="meter" aria-hidden="true"><span id="luck-bar"></span></div>
        <p id="luck-range"></p>
      </div>
      <p id="luck-few" hidden>${esc(r.luckFew)}</p>
      <h3>${esc(r.oneTitle)}</h3>
      <p id="one"></p>
    </section>

    <section class="box wide" id="techniques">
      <h2>${esc(r.techTitle)}</h2>
      <p>${esc(r.techBody)}</p>
      <p class="actions"><button type="button" id="all-on">${esc(r.allOn)}</button> <button type="button" id="all-off">${esc(r.allOff)}</button></p>
      <ul class="techniques">
${TECHNIQUES.map((k) => `        <li><label><input type="checkbox" name="technique" value="${k}" checked><span><b>${esc(r.techniques[k].name)}</b> ${esc(r.techniques[k].text)}</span></label><span class="effect" id="effect-${k}">–</span></li>`).join("\n")}
      </ul>
      <p class="note">${esc(r.effectNote)}</p>
      <h3>${esc(r.untestedTitle)}</h3>
      <ul class="how">${r.untested.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
    </section>

    <section class="box wide">
      <h2>${esc(r.tokensTitle)}</h2>
      <p>${esc(r.tokensBody)}</p>
      <p class="legend"><span><i class="bar-key"></i>${esc(r.part)}</span> <span><i class="mark-key"></i>${esc(r.target)}</span></p>
      <table class="need drift">
        ${head([r.asset, r.price, r.tokens, r.part])}
        <tbody id="drift"></tbody>
      </table>
    </section>

    <section class="box wide">
      <h2>${esc(t.calculator.howTitle)}</h2>
      <ul class="how">${r.how.map((h) => `<li>${esc(h.replace("{cost}", percent(cost)).replace("{band}", band))}</li>`).join("")}</ul>
    </section>

    <section class="box wide">
      <h2>${esc(t.calculator.noteTitle)}</h2>
      <p>${esc(r.note)}</p>
      <p class="note">${esc(t.calculator.date.replace("{date}", longDate(lang, history5y.end)))}. ${esc(t.calculator.sources)}: ${sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
    </section>

    <p class="wide back-row">${back}</p>`;

  const text = Object.fromEntries(["higher", "lower", "same", "bothLost", "bothWon", "simple", "tradesText", "oneTrade", "noTrades", "falls", "left", "sum", "none", "failed", "luckCount", "luckText", "luckRange", "one", "points", "chart", "rebalanced", "held"].map((k) => [k, r[k]]));
  const data = {
    lang: lang.code, root, brands, years, band, cost, prices: `${"../".repeat((lang.path + "rebalancer/").split("/").length - 1)}prices.json?v=${history5y.end}`,
    assets: assets.map(({ symbol, name, weight, range }) => ({ symbol, name, weight, range })), t: text,
  };
  return renderShell({ lang, t, site, icons, version, slug: "rebalancer/", title: r.title, description: r.description, script: "rebalancer.js", data, body });
}
