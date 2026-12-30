// View layer for /projects/: every project the treasury uses or holds, or that we follow, explained the same way.
import { esc, ext, logo, longDate, renderShell, study } from "./page.mjs";

// The facts and words of one project, wherever they are kept.
export function projectParts({ key, t, glossary, glossaryFacts, facts }) {
  const p = glossary.projects[key];
  return { p, f: p.calculator ? facts.facts[key] : glossaryFacts.facts[key], info: p.calculator ? t.calculator.info[key] : t.projects.info[key] };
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
  const keys = glossary.groups.flatMap((group) => group.projects);

  const card = (key) => {
    const { p, f, info } = projectParts({ key, t, glossary, glossaryFacts, facts });
    // The calculator's six projects are checked by hand, so a missing number there really means none.
    const money = (n) => (n ? big(n) : esc(p.calculator || n === 0 ? l.none : g.noData));
    const rows = p.stable
      ? [fact(l.cap, big(f.marketCap))]
      : [
          fact(l.cap, f.marketCap ? big(f.marketCap) : esc(!p.symbol ? g.noToken : key === "aerodrome" ? g.migrating : g.noData)),
          fact(p.symbol ? l.revenue : g.company, money(f.revenue)),
          ...(p.symbol ? [fact(l.holders, money(f.toHolders)), fact(l.supply, f.supplyGrowth === null ? esc(g.noData) : percent(f.supplyGrowth))] : []),
        ];
    return `      <article class="box project" id="${key}">
        <h3>${logo(root, p.logo, 32, p.dark)}${esc(p.name)}${p.symbol && p.symbol !== p.name ? ` <span class="mono">${p.symbol}</span>` : ""}</h3>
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
      <ul class="logos">
${keys.map((key) => `        <li><a href="#${key}">${logo(root, glossary.projects[key].logo, 36, glossary.projects[key].dark)}<span>${esc(glossary.projects[key].name)}</span></a></li>`).join("\n")}
      </ul>
    </header>

${glossary.groups
  .map(
    (group) => `    <section class="wide roadmap plain">
      <div class="heading"><h2>${esc(g.groups[group.key])}</h2></div>
${group.projects.map(card).join("\n")}
    </section>`,
  )
  .join("\n\n")}

    <section class="box wide">
      <h2>${esc(c.noteTitle)}</h2>
      <p>${esc(g.note)}</p>
      <p class="note">${esc(g.dataNote)}</p>
      <p class="note">${esc(c.date.replace("{date}", longDate(lang, glossaryFacts.date)))}. ${esc(c.sources)}: ${glossary.sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
    </section>

    <p class="wide back-row">${back}</p>`;
  return renderShell({ lang, t, site, icons, version, slug: "projects/", title: g.title, description: g.description, script: "projects.js", data: {}, body });
}
