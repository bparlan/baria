// View layer for /projects/: every project the treasury uses or holds, or that we follow, explained the same way.
import { esc, ext, logo, longDate, renderShell, study } from "./page.mjs";
import { factsOf, viewsOf, wall } from "./wall.mjs";

// The facts and words of one project.
export function projectParts({ key, t, glossary, glossaryFacts, facts }) {
  const p = glossary.projects[key];
  return { p, f: factsOf(key, { glossary, glossaryFacts, facts }), info: p.calculator ? t.calculator.info[key] : t.projects.info[key] };
}

export function renderProjects({ lang, t, site, glossary, glossaryFacts, facts, icons, version }) {
  const g = t.projects;
  const c = t.calculator;
  const l = c.labels;
  const root = lang.path ? "../../" : "../";
  const big = (n) => new Intl.NumberFormat(lang.code, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", notation: "compact", maximumSignificantDigits: 3 }).format(n);
  const percent = (n) => new Intl.NumberFormat(lang.code, { style: "percent", maximumFractionDigits: 1 }).format(n / 100);
  const fact = (label, value) => `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
  const back = `<a class="button back" href="../">${icons.arrow}${esc(c.back)}</a>`;
  const data = { glossary, glossaryFacts, facts };
  const year = Number(glossaryFacts.date.slice(0, 4));

  const card = (key) => {
    const { p, f, info } = projectParts({ key, t, glossary, glossaryFacts, facts });
    // The calculator's six projects are checked by hand, so a missing number there really means none.
    const money = (n) => (n ? big(n) : esc(p.calculator || n === 0 ? l.none : g.noData));
    // How much of its market value a project gave to holders in a year.
    const share = f.toHolders && f.marketCap && f.toHolders / f.marketCap >= 0.0005 ? ` (${percent((f.toHolders / f.marketCap) * 100)})` : "";
    const rows = [
      fact(l.cap, f.marketCap ? big(f.marketCap) : esc(!p.symbol ? g.noToken : key === "aerodrome" ? g.migrating : g.noData)),
      fact(p.symbol ? l.revenue : g.company, money(f.revenue)),
      ...(p.symbol ? [fact(l.holders, money(f.toHolders) + share), fact(l.supply, f.supplyGrowth === null ? esc(p.since === year ? g.young : g.noData) : percent(f.supplyGrowth))] : []),
    ];
    const labels = [...(p.watch ? [g.watch] : []), ...(glossary.tools.includes(key) ? [] : viewsOf(key, data).map((view) => g.views[view]))];
    return `      <article class="box project" id="${key}">
        <h3>${logo(root, p.logo, 32, p.dark)}${esc(p.name)}${p.symbol && p.symbol !== p.name ? ` <span class="mono">${p.symbol}</span>` : ""}</h3>${labels.length ? `
        <p class="tags">${labels.map((x) => `<span>${esc(x)}</span>`).join("")}</p>` : ""}
        <p><b>${esc(l.role)}:</b> ${esc(info.role)}</p>
        <p><b>${esc(l.owns)}:</b> ${esc(info.owns)}</p>
        <p><b>${esc(l.route)}:</b> ${esc(info.route)}</p>
        <p><b>${esc(c.risk)}:</b> ${esc(info.risk)}</p>
        <dl>
          ${rows.join("\n          ")}
        </dl>
        <p class="actions"><a class="button" href="${p.url}" ${ext}>${esc(l.visit)}</a></p>
      </article>`;
  };

  const body = `    <header class="box wide calc-title">
      <p>${back}</p>
      ${study("globe")}
      <h1>${esc(g.h1)}</h1>
      <p class="slogan">${esc(g.subtitle)}</p>
      <p>${esc(g.intro)}</p>
${wall({ t, data, root, base: "", size: 36 })}
    </header>

${[...glossary.groups, { key: "tools", projects: glossary.tools }]
  .map(
    (group) => `    <section class="wide roadmap plain">
      <div class="heading"><h2>${esc(g.groups[group.key])}</h2>${group.key === "tools" ? `<p>${esc(g.toolsBody)}</p>` : ""}</div>
${group.projects.map(card).join("\n")}
    </section>`,
  )
  .join("\n\n")}

    <section class="box wide">
      <h2>${esc(c.noteTitle)}</h2>
      <p>${esc(g.note)}</p>
      <p>${esc(g.viewsNote)} ${esc(g.watchNote)}</p>
      <p class="note">${esc(g.dataNote)}</p>
      <p class="note">${esc(c.date.replace("{date}", longDate(lang, glossaryFacts.date)))}. ${esc(c.sources)}: ${glossary.sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
    </section>

    <p class="wide back-row">${back}</p>`;
  return renderShell({ lang, t, site, icons, version, slug: "projects/", title: g.title, description: g.description, script: "projects.js", data: {}, body });
}
