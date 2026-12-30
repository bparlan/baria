import { VIEWS, viewsOf } from "./wall.mjs";
import { SLICES } from "./model.js";
import { longDate } from "./page.mjs";
import { figures, projectKeys, projectMeta, projectParts } from "./projects-page.mjs";
import { daysIn, everyStart, replay, TECHNIQUES, withoutOne } from "./rebalance.js";

// Files for search engines and AI assistants, made from the same content as the page.
// Text copies end in .md.txt so that any web server sends them as readable text instead of a download.
export const textAddress = (lang, slug = "") => `${lang.path}${slug}index.md.txt`;

const list = (items) => items.map((i) => `- ${i}`).join("\n");
const usd = (n) => `$${n.toFixed(2)}`;

export function pageText({ lang, t, site, history, glossary }) {
  const { safe, support } = site;
  const [date, value] = history.at(-1);
  const signers = safe.signers.map((s) => `${s.name ? `[${s.name}](https://x.com/${s.x}) ` : ""}[…${s.address.slice(-4)}](${safe.explorer}/address/${s.address})`);
  return [
    `# ${t.title}`,
    `Source: ${site.url}/${lang.path}`,
    `> ${t.description}`,
    t.motto.join(" "),
    `## ${t.about.title}`,
    t.about.body,
    `## ${t.safe.title}`,
    t.safe.body,
    list([
      `${t.safe.address}: [${safe.address}](${safe.explorer}/address/${safe.address})`,
      `${t.safe.total}: ${usd(value)} (${date})`,
      `${t.safe.signers}: ${signers.join(", ")}`,
      `[${t.safe.history}](${safe.app})`,
    ]),
    `### ${t.safe.chart}`,
    t.safe.chartNote,
    `| ${t.safe.date} | ${t.safe.value} |\n|---|---|\n${history.filter((_, i) => (history.length - 1 - i) % 4 === 0).map(([d, v]) => `| ${d} | ${usd(v)} |`).join("\n")}`,
    `## ${t.support.title}`,
    t.support.body,
    `${t.support.textLabel}: "${support.statement}"`,
    `[${t.support.view}](${support.view})`,
    `## ${t.protocols.title}`,
    t.protocols.body,
    list([...glossary.groups.flatMap((group) => group.projects), ...glossary.tools].map((key) => `[${glossary.projects[key].name}](${glossary.projects[key].url}): ${(t.projects.info[key] ?? t.calculator.info[key]).role}`)),
    `## ${t.roadmap.title}`,
    t.roadmap.body,
    list(t.roadmap.items.map((i) => `${i.title}: ${i.body}`)),
    `## ${t.questions.title}`,
    ...t.questions.items.map(({ q, a }) => `### ${q}\n\n${a}`),
    `## ${t.join.title}`,
    t.join.body,
    list(site.links.map((l) => `[${l.name}](${l.url})`)),
    t.disclaimer,
  ].join("\n\n") + "\n";
}

export function calculatorText({ lang, t, site, calculator, facts }) {
  const c = t.calculator;
  const l = c.labels;
  const big = (n) => new Intl.NumberFormat("en", { style: "currency", currency: "USD", notation: "compact", maximumSignificantDigits: 3 }).format(n);
  const times = (a, b) => l.times.replace("{n}", Math.round(a / b));
  return [
    `# ${c.title}`,
    `Source: ${site.url}/${lang.path}calculator/`,
    `> ${c.description}`,
    c.intro,
    `## ${c.howTitle}`,
    list(c.how),
    list(Object.values(c.cases).map((k) => `${k.name}: ${k.text}`)),
    `## ${c.sliceTitle}`,
    c.sliceIntro,
    c.sliceBody.replace("{size}", big(calculator.compare.marketCap)).replace("{slice}", big(calculator.compare.marketCap / SLICES)),
    c.sliceNote,
    `### ${c.methodTitle}`,
    c.method.map((m, i) => `${i + 1}. ${m}`).join("\n"),
    `## ${c.pastTitle}`,
    c.pastBody.replace("{then}", big(facts.sector.past)).replace("{now}", big(facts.sector.now)),
    `| ${c.pastHead.join(" | ")} |\n|---|---|---|---|\n${calculator.projects
      .map((p) => {
        const f = facts.facts[p.id];
        return `| ${p.symbol} | ${f.price5y ? `$${f.price5y.toFixed(2)}` : c.noPrice} | $${f.price} | ${f.price5y ? `${Math.round((f.price / f.price5y - 1) * 100)}%` : "–"} |`;
      })
      .join("\n")}`,
    `## ${c.factsTitle}`,
    c.factsBody,
    ...calculator.projects.flatMap((p) => {
      const f = facts.facts[p.id];
      return [
        `### ${p.name} (${p.symbol})`,
        list([
          `${l.role}: ${c.info[p.id].role}`,
          `${l.owns}: ${c.info[p.id].owns}`,
          `${l.route}: ${c.info[p.id].route}`,
          `${c.risk}: ${c.info[p.id].risk}`,
          `${l.cap}: ${big(f.marketCap)}`,
          `${l.revenue}: ${f.revenue ? big(f.revenue) : l.none}`,
          `${l.holders}: ${f.toHolders ? big(f.toHolders) : l.none}`,
          ...(f.revenue ? [`${l.ratio}: ${times(f.marketCap, f.revenue)}`] : []),
          `${l.supply}: ${f.supplyGrowth}%`,
          `${l.stake}: ${p.stake ? `${p.stake}%` : l.none}`,
          `[${l.target}](${p.targetSource}): $${p.target}`,
        ]),
      ];
    }),
    `## ${c.noteTitle}`,
    c.note,
    c.date.replace("{date}", facts.date),
    `${c.sources}: ${calculator.sources.map((s) => `[${s.name}](${s.url})`).join(", ")}`,
  ].join("\n\n") + "\n";
}

export function rebalancerText({ lang, t, site, rebalancer, history5y }) {
  const r = t.rebalancer;
  const { band, cost, assets, years: choices } = rebalancer;
  const { dates, prices, signals } = history5y;
  const pick = (key) => Object.fromEntries(assets.map((a) => [a.symbol, a[key]]));
  const options = { dates, prices, signals, weights: pick("weight"), ranges: pick("range"), amount: 1000, band, cost, first: dates.length - 1 - daysIn(Math.max(...choices)) };
  const rows = choices.map((years) => {
    const all = replay({ ...options, years, on: TECHNIQUES });
    const simple = replay({ ...options, years });
    const starts = everyStart({ ...options, years, on: TECHNIQUES });
    return `| ${(years === 1 ? r.year : r.years).replace("{n}", years)} | $${Math.round(all.value)} | $${Math.round(simple.value)} | $${Math.round(all.held)} | ${(all.difference * 100).toFixed(1)}% | ${starts.count < 20 ? "–" : r.luckCount.replace("{better}", starts.better).replace("{count}", starts.count)} |`;
  });
  const longest = { ...options, years: Math.max(...choices), on: TECHNIQUES };
  const one = withoutOne(longest);
  const percent = (n) => `${(n * 100).toFixed(1)}%`;
  return [
    `# ${r.title}`,
    `Source: ${site.url}/${lang.path}rebalancer/`,
    `> ${r.description}`,
    r.intro,
    r.never,
    `## ${r.result}`,
    r.textResult,
    `| ${r.textHead.join(" | ")} |\n|---|---|---|---|---|---|\n${rows.join("\n")}`,
    `### ${r.oneTitle}`,
    `${r.years.replace("{n}", longest.years)}: ${r.one.replace("{name}", assets.find((a) => a.symbol === one.symbol).name).replace("{without}", percent(one.difference)).replace("{difference}", percent(replay(longest).difference))}`,
    `## ${r.mix}`,
    list(assets.map((a) => `${a.name} (${a.symbol}): ${a.weight}%`)),
    `## ${r.techTitle}`,
    list(TECHNIQUES.map((k) => `${r.techniques[k].name} ${r.techniques[k].text}`)),
    `### ${r.untestedTitle}`,
    list(r.untested),
    `## ${t.calculator.howTitle}`,
    list(r.how.map((h) => h.replace("{cost}", `${cost}%`).replace("{band}", band))),
    `## ${t.calculator.noteTitle}`,
    r.note,
    t.calculator.date.replace("{date}", history5y.end),
    `${t.calculator.sources}: ${rebalancer.sources.map((s) => `[${s.name}](${s.url})`).join(", ")}`,
  ].join("\n\n") + "\n";
}

const projectLines = ({ key, lang, t, ...data }) => {
  const { p, info } = projectParts({ key, t, ...data });
  const g = t.projects;
  const l = t.calculator.labels;
  const marks = [...(p.held ? [g.held] : []), ...(p.watch ? [g.watch] : [])];
  return list([
    ...(marks.length ? [`BariaDAO: ${marks.join(", ")}`] : []),
    ...(g.heldNotes[key] ? [g.heldNotes[key]] : []),
    `${l.role}: ${info.role}`, `${l.owns}: ${info.owns}`, `${l.route}: ${info.route}`, `${t.calculator.risk}: ${info.risk}`,
    ...figures({ key, lang, t, ...data }).map(([label, text]) => `${label}: ${text}`),
    `${l.visit}: ${p.url}`,
  ]);
};

export function projectText({ key, lang, t, site, ...data }) {
  const { title, description } = projectMeta({ key, t, glossary: data.glossary });
  const date = t.calculator.date.replace("{date}", longDate(lang, data.glossaryFacts.date));
  return [`# ${title}`, `Source: ${site.url}/${lang.path}projects/${key}/`, `> ${description}`, projectLines({ key, lang, t, ...data }), `${date}. ${t.projects.dataNote}`, t.projects.noAdvice].join("\n\n") + "\n";
}

export function projectsText({ lang, t, site, ...data }) {
  const { glossary } = data;
  const g = t.projects;
  const listed = glossary.groups.flatMap((group) => group.projects);
  const names = (keys) => list(keys.map((key) => glossary.projects[key].name));
  return [
    `# ${g.title}`,
    `Source: ${site.url}/${lang.path}projects/`,
    `> ${g.description}`,
    `## ${g.heldView}`, g.rules.held, names(listed.filter((key) => glossary.projects[key].held)),
    ...VIEWS.flatMap((view) => [`## ${g.views[view]}`, g.rules[view], names(listed.filter((key) => viewsOf(key, data).includes(view)))]),
    `${g.viewsNote} ${g.watchNote}`,
    ...[...glossary.groups, { key: "tools", projects: glossary.tools }].flatMap((group) => [
      `## ${g.groups[group.key]}`,
      ...group.projects.flatMap((key) => {
        const p = glossary.projects[key];
        return [`### [${p.name}](${site.url}/${lang.path}projects/${key}/)${p.symbol ? ` (${p.symbol})` : ""}`, projectLines({ key, lang, t, ...data })];
      }),
    ]),
    `## ${t.calculator.noteTitle}`,
    `${g.note} ${g.dataNote}`,
    `${t.calculator.sources}: ${glossary.sources.map((s) => `[${s.name}](${s.url})`).join(", ")}`,
  ].join("\n\n") + "\n";
}

export function llmsText({ site, texts, history, glossary }) {
  const t = texts.en;
  const [date, value] = history.at(-1);
  return [
    "# BariaDAO",
    `> ${t.description}`,
    list([
      "By: [Barış Parlan](https://bparlan.com), ParlanTech",
      `Treasury (BariaSAFE, a Safe on Base): ${site.safe.address}, ${usd(value)} on ${date}`,
      "Token: none. Deposits: not accepted",
      "Status: early. Roadmap items are not available yet",
    ]),
    `## Pages\n\n${list(site.languages.flatMap((l) => [`[${texts[l.code].title}](${site.url}/${textAddress(l)}): ${l.name}`, `[${texts[l.code].calculator.title}](${site.url}/${textAddress(l, "calculator/")}): ${l.name}`, `[${texts[l.code].projects.title}](${site.url}/${textAddress(l, "projects/")}): ${l.name}`, `[${texts[l.code].rebalancer.title}](${site.url}/${textAddress(l, "rebalancer/")}): ${l.name}`]))}`,
    `## Projects explained\n\n${list(projectKeys(glossary).map((key) => `[${glossary.projects[key].name}](${site.url}/${textAddress(site.languages[0], `projects/${key}/`)}): ${projectParts({ key, t, glossary, glossaryFacts: { facts: {} }, facts: { facts: {} } }).info.role}`))}`,
    `## Links\n\n${list(site.links.map((l) => `[${l.name}](${l.url})`))}`,
  ].join("\n\n") + "\n";
}

// Everyone may read everything: search engines, AI assistants and AI training.
export const robotsText = (site) => `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`;

export function sitemap({ site, pages }) {
  const urls = pages.flatMap(({ slug, updated }) => {
    const versions = [...site.languages.map((l) => [l.code, l.path]), ["x-default", ""]]
      .map(([code, path]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${site.url}/${path}${slug}"/>`)
      .join("\n");
    return site.languages.map((l) => `  <url>\n    <loc>${site.url}/${l.path}${slug}</loc>\n    <lastmod>${updated}</lastmod>\n${versions}\n  </url>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}
