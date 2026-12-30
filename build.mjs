// Builds the static site into dist/. No dependencies: `npm run build`.
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { renderCalculator } from "./src/calculator-page.mjs";
import { calculatorText, llmsText, pageText, projectText, projectsText, rebalancerText, robotsText, sitemap, textAddress } from "./src/discovery.mjs";
import { prepare } from "./src/rebalance.js";
import { renderPage } from "./src/page.mjs";
import { projectKeys, renderProjects } from "./src/projects-page.mjs";
import { renderRebalancer } from "./src/rebalancer-page.mjs";

const here = (path) => new URL(path, import.meta.url);
const text = (path) => readFileSync(here(path), "utf8");
const json = (path) => JSON.parse(text(path));

const site = json("content/site.json");
const history = json("content/history.json");
const calculator = json("content/calculator.json");
const facts = json("content/projects.json");
const glossary = json("content/glossary.json");
const glossaryFacts = json("content/glossary-facts.json");
const rebalancer = json("content/rebalancer.json");
const market = json("content/prices.json");
const days = market.prices.BTC.map((_, i) => new Date(Date.parse(market.start) + i * 86400e3).toISOString().slice(0, 10));
const history5y = { dates: days, prices: market.prices, end: days.at(-1), signals: prepare({ dates: days, prices: market.prices }) };
const svgs = (dir) =>
  Object.fromEntries(
    readdirSync(here(dir))
      .filter((f) => f.endsWith(".svg"))
      .map((f) => [f.slice(0, -4), text(dir + f).trim().replace("<svg", '<svg aria-hidden="true"').replaceAll('"#fff"', '"currentColor"')]),
  );
const brands = json("content/brands.json");
const icons = svgs("src/icons/");
const scripts = ["app.js", "brand.js", "calculator.js", "chart.js", "eas.js", "model.js", "newsletter.js", "projects.js", "rebalance.js", "rebalancer.js", "support.js", "top.js", "visuals.js", "wall.js"];
// Changes whenever the script or styles change, so caches never serve an old copy.
const version = createHash("sha256").update([...scripts, "styles.css"].map((f) => text(`src/${f}`)).join("")).digest("hex").slice(0, 8);

rmSync(here("dist/"), { recursive: true, force: true });
const texts = Object.fromEntries(site.languages.map((l) => [l.code, json(`content/${l.code}.json`)]));
for (const lang of site.languages) {
  mkdirSync(here(`dist/${lang.path}calculator/`), { recursive: true });
  writeFileSync(here(`dist/${lang.path}index.html`), renderPage({ lang, t: texts[lang.code], site, history, brands, glossary, glossaryFacts, facts, icons, version }));
  mkdirSync(here(`dist/${lang.path}projects/`), { recursive: true });
  writeFileSync(here(`dist/${lang.path}projects/index.html`), renderProjects({ lang, t: texts[lang.code], site, glossary, glossaryFacts, facts, icons, version }));
  for (const key of projectKeys(glossary)) {
    mkdirSync(here(`dist/${lang.path}projects/${key}/`), { recursive: true });
    writeFileSync(here(`dist/${lang.path}projects/${key}/index.html`), renderProjects({ lang, t: texts[lang.code], site, glossary, glossaryFacts, facts, icons, version, key }));
  }
  mkdirSync(here(`dist/${lang.path}rebalancer/`), { recursive: true });
  writeFileSync(here(`dist/${lang.path}rebalancer/index.html`), renderRebalancer({ lang, t: texts[lang.code], site, rebalancer, history5y, brands, icons, version }));
  writeFileSync(here(`dist/${lang.path}calculator/index.html`), renderCalculator({ lang, t: texts[lang.code], site, calculator, facts, brands, icons, version }));
}
// The host sends .txt files without a character set. This mark at the start tells browsers and readers it is UTF-8.
const utf8 = "\uFEFF";
for (const lang of site.languages) {
  const t = texts[lang.code];
  writeFileSync(here(`dist/${textAddress(lang)}`), utf8 + pageText({ lang, t, site, history, glossary }));
  writeFileSync(here(`dist/${textAddress(lang, "calculator/")}`), utf8 + calculatorText({ lang, t, site, calculator, facts }));
  writeFileSync(here(`dist/${textAddress(lang, "projects/")}`), utf8 + projectsText({ lang, t, site, glossary, glossaryFacts, facts }));
  for (const key of projectKeys(glossary)) writeFileSync(here(`dist/${textAddress(lang, `projects/${key}/`)}`), utf8 + projectText({ key, lang, t, site, glossary, glossaryFacts, facts }));
  writeFileSync(here(`dist/${textAddress(lang, "rebalancer/")}`), utf8 + rebalancerText({ lang, t, site, rebalancer, history5y }));
}
writeFileSync(here("dist/llms.txt"), utf8 + llmsText({ site, texts, history, glossary }));
cpSync(here("content/prices.json"), here("dist/prices.json"));
writeFileSync(here("dist/robots.txt"), robotsText(site));
writeFileSync(here("dist/sitemap.xml"), sitemap({ site, pages: [{ slug: "", updated: history.at(-1)[0] }, { slug: "calculator/", updated: facts.date }, { slug: "projects/", updated: glossaryFacts.date }, ...projectKeys(glossary).map((key) => ({ slug: `projects/${key}/`, updated: glossaryFacts.date })), { slug: "rebalancer/", updated: history5y.end }] }));
cpSync(here("src/logos/"), here("dist/logos/"), { recursive: true, filter: (path) => !path.endsWith(".md") });
cpSync(here("src/public/"), here("dist/"), { recursive: true }); // Share image, icon and IndexNow key
for (const file of ["styles.css", "favicon.svg"]) cpSync(here(`src/${file}`), here(`dist/${file}`));
for (const file of scripts) writeFileSync(here(`dist/${file}`), text(`src/${file}`).replace(/from "(\.\/[a-z]+\.js)"/g, `from "$1?v=${version}"`));
console.log(`Built ${site.languages.length} languages (version ${version})`);
