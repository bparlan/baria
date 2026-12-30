// View layer for /rebalancer/. The numbers in the results come from rebalancer.js in the browser.
import { esc, ext, longDate, renderShell } from "./page.mjs";

export function renderRebalancer({ lang, t, site, rebalancer, history5y, icons, version }) {
  const r = t.rebalancer;
  const { defaults, years, bands, assets, cost } = rebalancer;
  const percent = (n) => new Intl.NumberFormat(lang.code, { style: "percent", maximumFractionDigits: 1 }).format(n / 100);
  const back = `<a class="button back" href="../">${icons.arrow}${esc(t.calculator.back)}</a>`;
  const span = (n) => esc((n === 1 ? r.year : r.years).replace("{n}", n));

  const body = `    <header class="box wide calc-title">
      <p>${back}</p>
      <h1>${esc(r.h1)}</h1>
      <p class="slogan">${esc(r.subtitle)}</p>
      <p>${esc(r.intro)}</p>
      <p class="note">${esc(r.never)}</p>
    </header>

    <form class="box wide" id="rebalancer">
      <h2>${esc(r.form)}</h2>
      <div class="fields two">
        <div><label for="amount">${esc(r.amount)}</label><input id="amount" type="number" inputmode="decimal" min="1" max="100000000" step="any" value="${defaults.amount}"></div>
        <div><label for="band">${esc(r.band)}</label><select id="band">${bands.map((b) => `<option value="${b}"${b === defaults.band ? " selected" : ""}>${esc(r.points.replace("{n}", b))}</option>`).join("")}</select></div>
      </div>
      <p class="note">${esc(r.bandNote)}</p>
      <fieldset class="weights"><legend>${esc(r.mix)}</legend>
${assets.map((a) => `        <div><label for="w-${a.symbol}">${esc(a.name)}</label><input id="w-${a.symbol}" name="${a.symbol}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${a.weight}"></div>`).join("\n")}
      </fieldset>
      <p class="note" id="sum" role="status"></p>
      <p class="actions"><button type="button" id="conservative">${esc(r.conservative)}</button> <button type="button" id="equal">${esc(r.equal)}</button></p>
    </form>

    <section class="box wide">
      <fieldset class="cases"><legend>${esc(r.since)}</legend>
${years.map((y) => `        <label><input type="radio" name="years" value="${y}"${y === defaults.years ? " checked" : ""}><span>${span(y)}<b id="years-${y}">–</b></span></label>`).join("\n")}
      </fieldset>
      <h2>${esc(r.result)}</h2>
      <p class="total" id="result" role="status">–</p>
      <p id="explain"></p>
      <dl class="facts">
        <div><dt>${esc(r.rebalanced)}</dt><dd id="value">–</dd></div>
        <div><dt>${esc(r.held)}</dt><dd id="held">–</dd></div>
      </dl>
      <p id="trades"></p>
      <p id="falls"></p>
      <p class="note" id="left"></p>
      <h3>${esc(r.chart)}</h3>
      <p class="legend"><span><i class="key"></i>${esc(r.rebalanced)}</span> <span><i class="key second"></i>${esc(r.held)}</span></p>
      <div class="chart" id="chart"></div>
      <details>
        <summary>${esc(t.safe.table)}</summary>
        <div class="scroll"><table><thead><tr><th scope="col">${esc(t.safe.date)}</th><th scope="col">${esc(r.rebalanced)}</th><th scope="col">${esc(r.held)}</th></tr></thead><tbody id="chart-rows"></tbody></table></div>
      </details>
    </section>

    <section class="box wide">
      <h2>${esc(r.driftTitle)}</h2>
      <p>${esc(r.driftBody)}</p>
      <p class="legend"><span><i class="bar-key"></i>${esc(r.heldNow)}</span> <span><i class="mark-key"></i>${esc(r.target)}</span></p>
      <table class="need drift">
        <thead><tr><th scope="col">${esc(r.asset)}</th><th scope="col">${esc(r.price)}</th><th scope="col">${esc(r.target)}</th><th scope="col">${esc(r.heldNow)}</th></tr></thead>
        <tbody id="drift"></tbody>
      </table>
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
    </section>

    <section class="box wide">
      <h2>${esc(t.calculator.howTitle)}</h2>
      <ul class="how">${r.how.map((h) => `<li>${esc(h.replace("{cost}", percent(cost)))}</li>`).join("")}</ul>
    </section>

    <section class="box wide">
      <h2>${esc(t.calculator.noteTitle)}</h2>
      <p>${esc(r.note)}</p>
      <p class="note">${esc(t.calculator.date.replace("{date}", longDate(lang, history5y.dates.at(-1))))}. ${esc(t.calculator.sources)}: ${rebalancer.sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
    </section>

    <p class="wide back-row">${back}</p>`;

  const text = Object.fromEntries(["higher", "lower", "same", "bothLost", "bothWon", "tradesText", "oneTrade", "noTrades", "falls", "left", "sum", "none", "luckCount", "luckText", "luckRange", "chart", "rebalanced", "held"].map((k) => [k, r[k]]));
  const data = { lang: lang.code, years, cost, assets: assets.map(({ symbol, name, weight }) => ({ symbol, name, weight })), ...history5y, t: text };
  return renderShell({ lang, t, site, icons, version, slug: "rebalancer/", title: r.title, description: r.description, script: "rebalancer.js", data, body });
}
