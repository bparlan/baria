// View layer for /projects/ and /projects/<name>/: a table of every project beside the entry of one of them.
// Every tile is a plain link to a page of its own, so readers without scripts, search engines and AI assistants get everything.
import { esc, ext, logo, longDate, renderShell } from "./page.mjs";
import { factsOf, VIEWS, viewsOf } from "./wall.mjs";

const MEASURES = ["size", "paid", "growth"];

// The facts and words of one project.
export function projectParts({ key, t, glossary, glossaryFacts, facts }) {
  const p = glossary.projects[key];
  return { p, f: factsOf(key, { glossary, glossaryFacts, facts }), info: p.calculator ? t.calculator.info[key] : t.projects.info[key] };
}
export const projectKeys = (glossary) => [...glossary.groups.flatMap((group) => group.projects), ...glossary.tools];
const fullName = (p) => (p.symbol && p.symbol !== p.name ? `${p.name} (${p.symbol})` : p.name);
export function projectMeta({ key, t, glossary }) {
  const p = glossary.projects[key];
  const info = p.calculator ? t.calculator.info[key] : t.projects.info[key];
  const fill = (s) => s.replace("{full}", fullName(p)).replace("{name}", p.name).replace("{role}", info.role);
  return { title: fill(t.projects.pageTitle), description: fill(t.projects.pageDescription) };
}

export function formats(lang) {
  return {
    big: (n) => new Intl.NumberFormat(lang.code, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", notation: "compact", maximumSignificantDigits: 3 }).format(n),
    percent: (n) => new Intl.NumberFormat(lang.code, { style: "percent", maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }).format(n / 100),
  };
}
// The four figures of a project as [label, text, known], used by the page and its text copy.
export function figures({ key, lang, t, ...data }) {
  const { p, f } = projectParts({ key, t, ...data });
  const g = t.projects;
  const l = t.calculator.labels;
  const { big, percent } = formats(lang);
  // The calculator's six projects are checked by hand, so a missing number there really means none.
  const money = (n) => (n ? [big(n), true] : [p.calculator || n === 0 ? l.none : g.noData, false]);
  const share = f.toHolders && f.marketCap ? (f.toHolders / f.marketCap) * 100 : 0;
  const paid = money(f.toHolders);
  if (share >= 0.05) paid[0] += ` · ${percent(share)}`;
  const young = p.since === Number(data.glossaryFacts.date.slice(0, 4));
  return [
    [l.cap, ...(f.marketCap ? [big(f.marketCap), true] : [!p.symbol ? g.noToken : key === "aerodrome" ? g.migrating : g.noData, false])],
    [p.symbol ? l.revenue : g.company, ...money(f.revenue)],
    ...(p.symbol ? [[l.holders, ...paid], [l.supply, ...(f.supplyGrowth === null ? [young ? g.young : g.noData, false] : [percent(f.supplyGrowth), true])]] : []),
  ];
}

// "key" is the project whose entry is open, or null for the page of the whole list.
export function renderProjects({ lang, t, site, glossary, glossaryFacts, facts, icons, version, key: open = null }) {
  const g = t.projects;
  const c = t.calculator;
  const l = c.labels;
  const data = { glossary, glossaryFacts, facts };
  const slug = open ? `projects/${open}/` : "projects/";
  const home = open ? "../" : "./"; // The list
  const root = "../".repeat((lang.path + slug).split("/").length - 1);
  const { projects, groups, tools } = glossary;
  const { big, percent } = formats(lang);
  const current = (key) => (key === open ? ' aria-current="page"' : "");

  // What a tile shows for each measure: its text and how full the tile is, from 0 to 1.
  function measured(key) {
    const f = factsOf(key, data);
    const share = f.toHolders !== null && f.marketCap ? (f.toHolders / f.marketCap) * 100 : null;
    const level = (n) => Math.max(0, Math.min(1, n)).toFixed(3);
    return {
      size: f.marketCap ? [big(f.marketCap), level((Math.log10(f.marketCap) - 7) / 5)] : null, // $10 million is empty, $1 trillion is full
      paid: share === null ? null : [percent(share), level(share / 12)],
      growth: f.supplyGrowth === null ? null : [percent(f.supplyGrowth), level(f.supplyGrowth / 40)],
    };
  }
  const tile = (key) => {
    const p = projects[key];
    const m = measured(key);
    const marks = [...(p.held ? ["held"] : []), ...(p.watch ? ["watch"] : [])];
    const note = marks.map((mark) => g[mark]).join(", ");
    return `            <li><a class="tile ${marks.join(" ")}" href="${home}${key}/" data-key="${key}" data-views="${[...(p.held ? ["held"] : []), ...viewsOf(key, data)].join(" ")}"${MEASURES.map((x) => (m[x] ? ` data-${x}="${esc(m[x][0])}" data-${x}-level="${m[x][1]}"` : "")).join("")} aria-label="${esc(fullName(p) + (note ? `, ${note}` : ""))}"${current(key)}>${logo(root, p.logo, 32, p.dark)}<b>${esc(p.symbol)}</b><i></i><span class="fill"></span></a></li>`;
  };
  const choices = (name, label, items) => `<div class="choices" id="${name}" role="group" aria-label="${esc(label)}" hidden><span>${esc(label)}</span>${items.map(([value, text, rule], i) => `<button type="button" data-value="${value}" data-rule="${esc(rule)}" aria-pressed="${i === 0}">${esc(text)}</button>`).join("")}</div>`;

  function entry(key) {
    const { p, info } = projectParts({ key, t, ...data });
    const group = groups.find((x) => x.projects.includes(key))?.key ?? "tools";
    const keys = projectKeys(glossary);
    const near = (step) => keys[(keys.indexOf(key) + step + keys.length) % keys.length];
    const tags = [
      ...(p.held ? [`<li class="held">${esc(g.held)}</li>`] : []),
      ...(p.watch ? [`<li class="watch">${esc(g.watch)}</li>`] : []),
      ...(group === "tools" ? [] : viewsOf(key, data).map((view) => `<li>${esc(g.views[view])}</li>`)),
    ];
    return `<header>${logo(root, p.logo, 44, p.dark)}<div><h1 tabindex="-1">${esc(p.name)}</h1><p>${p.symbol && p.symbol !== p.name ? `<span class="mono">${esc(p.symbol)}</span> · ` : ""}${esc(g.groups[group])}</p></div><a class="close" href="${home}" aria-label="${esc(g.close)}">×</a></header>
        ${tags.length ? `<ul class="tags">${tags.join("")}</ul>` : ""}
        <p class="role">${esc(info.role)}</p>${g.heldNotes[key] ? `\n        <p class="held-note">${esc(g.heldNotes[key])}</p>` : ""}
        <h2>${esc(l.owns)}</h2><p>${esc(info.owns)}</p>
        <h2>${esc(l.route)}</h2><p>${esc(info.route)}</p>
        <h2>${esc(c.risk)}</h2><p>${esc(info.risk)}</p>
        <dl>${figures({ key, lang, t, ...data }).map(([label, text, known]) => `<div><dt>${esc(label)}</dt><dd${known ? "" : ' class="unknown"'}>${esc(text)}</dd></div>`).join("")}</dl>
        <p class="foot"><a href="${home}${near(-1)}/" data-step="-1" rel="prev" aria-label="${esc(g.previous)}">${icons.arrow}</a><a href="${p.url}" ${ext}>${esc(l.visit)}</a><a href="${home}${near(1)}/" data-step="1" rel="next" aria-label="${esc(g.next)}">${icons.arrow}</a></p>
        <p class="small"><time datetime="${glossaryFacts.date}">${esc(c.date.replace("{date}", longDate(lang, glossaryFacts.date)))}</time>. ${esc(g.noAdvice)}</p>`;
  }
  const intro = `<p class="role">${esc(g.subtitle)}</p>
        <p>${esc(g.choose)}</p>
        <p>${esc(g.viewsNote)}</p>
        <p>${esc(g.watchNote)}</p>
        <p>${esc(g.note)}</p>`;

  const body = `    <div class="wide map${open ? " opened" : ""}">
      <section class="list" aria-label="${esc(g.h1)}">
        <p class="up"><a href="${root}${lang.path}">${icons.arrow}${esc(c.back)}</a></p>
        ${open ? `<p class="name"><a href="../">${esc(g.h1)}</a></p>` : `<h1 class="name">${esc(g.h1)}</h1>`}
        ${choices("view", g.views.label, ["all", "held", ...VIEWS].map((v) => [v, v === "held" ? g.heldView : g.views[v], g.rules[v]]))}
        ${choices("measure", g.measures.label, [["none", g.measures.none, ""], ...MEASURES.map((m) => [m, g.measures[m], g.measures.rules[m]])])}
        <p class="rule" role="status">${esc(g.rules.all)}</p>
        <div class="table">
${groups.map((group) => `          <div><p title="${esc(g.groups[group.key])}">${esc(g.columns[group.key])}</p><ul>\n${group.projects.map(tile).join("\n")}\n          </ul></div>`).join("\n")}
        </div>
        <div class="under"><p>${esc(g.groups.tools)}</p><ul>${tools.map((key) => `<li><a href="${home}${key}/" data-key="${key}"${current(key)}>${logo(root, projects[key].logo, 20, projects[key].dark)}${esc(projects[key].name)}</a></li>`).join("")}</ul><p class="marks"><span class="held">${esc(g.held)}</span><span class="watch">${esc(g.watch)}</span></p></div>
      </section>
      <article class="entry" aria-live="polite">
        ${open ? entry(open) : intro}
      </article>
    </div>
${
  open
    ? ""
    : `    <section class="wide about">
      <details><summary>${esc(g.about)}</summary>
        <p>${esc(g.dataNote)}</p>
        <p>${esc(c.date.replace("{date}", longDate(lang, glossaryFacts.date)))}. ${esc(c.sources)}: ${glossary.sources.map((s) => `<a href="${s.url}" ${ext}>${esc(s.name)}</a>`).join(", ")}</p>
      </details>
    </section>
`
}`;

  // For search engines: the list is a glossary, and each project is one term in it.
  const list = `${site.url}/${lang.path}projects/`;
  const term = (key) => {
    const { p, info } = projectParts({ key, t, ...data });
    return { "@type": "DefinedTerm", "@id": `${list}${key}/#term`, name: p.name, ...(p.symbol ? { termCode: p.symbol } : {}), description: info.role, url: `${list}${key}/`, sameAs: p.url };
  };
  const crumbs = [["BariaDAO", `${site.url}/${lang.path}`], [g.h1, list], ...(open ? [[projects[open].name, `${list}${open}/`]] : [])];
  const graph = [
    { "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    open ? { ...term(open), inDefinedTermSet: `${list}#terms` } : { "@type": "DefinedTermSet", "@id": `${list}#terms`, name: g.h1, description: g.description, inLanguage: lang.code, hasDefinedTerm: projectKeys(glossary).map(term) },
  ];
  const { title, description } = open ? projectMeta({ key: open, t, glossary }) : g;
  return renderShell({ lang, t, site, icons, version, slug, title, description, script: "projects.js", data: {}, body, wide: true, about: open ? `${list}${open}/#term` : `${list}#terms`, updated: glossaryFacts.date, graph });
}
