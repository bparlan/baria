// View layer: turns one language file + site.json into a full HTML page.
import { textAddress } from "./discovery.mjs";
import { wall } from "./wall.mjs";

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const ext = 'target="_blank" rel="noopener noreferrer"';

function signer(s, explorer, icons) {
  // A signer without a public profile is named by the last four characters of the wallet.
  const tail = `…${s.address.slice(-4)}`;
  const name = s.name ? `<a href="https://x.com/${esc(s.x)}" ${ext}>${icons.x}${esc(s.name)}</a>` : `<span class="mono">${tail}</span>`;
  return `<li>${name} <a class="mono" href="${explorer}/address/${s.address}" ${ext}>${tail}</a></li>`;
}

// A logo is decoration beside a name that is always written out.
export const logo = (root, file, size, dark) => `<img src="${root}logos/${file}" width="${size}" height="${size}" alt="" loading="lazy"${dark ? ' class="dark"' : ""}>`;
export const brandLogo = (root, brands, key, size = 22) => logo(root, brands[key].file, size, brands[key].dark);
export const study = (name) => `<canvas class="study" data-study="${name}" aria-hidden="true"></canvas>`;

export const money = (lang, n) => new Intl.NumberFormat(lang.code, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" }).format(n);
export const longDate = (lang, iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang.code, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

// Facts for search engines. Everything here is also visible on the page.
function structuredData({ lang, t, site, page, title, description, about, updated, graph }) {
  const organization = `${site.url}/#organization`;
  const link = (name) => site.links.find((l) => l.name === name).url;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization", "@id": organization, name: "BariaDAO", alternateName: ["Baria", "Baria DAO"], url: `${site.url}/`, description: t.description, slogan: t.slogan,
        logo: `${site.url}/icon.png`, sameAs: [link("GitHub"), link("Telegram"), link("Discord")],
        founder: { "@type": "Person", "@id": "https://bparlan.com/#person", name: "Barış Parlan", url: "https://bparlan.com/" },
      },
      { "@type": "WebSite", "@id": `${site.url}/#website`, name: "BariaDAO", url: `${site.url}/`, inLanguage: site.languages.map((l) => l.code), publisher: { "@id": organization } },
      { "@type": "WebPage", "@id": page, url: page, name: title, description, inLanguage: lang.code, isPartOf: { "@id": `${site.url}/#website` }, about: { "@id": about ?? organization }, primaryImageOfPage: `${site.url}/share.png`, ...(updated ? { dateModified: updated, publisher: { "@id": organization } } : {}) },
      ...graph,
    ],
  };
}

const social = ({ site, icons, labels }) =>
  site.links
    .map((l) => `<a class="${labels ? "button" : "icon"}" href="${l.url}" ${l.url.startsWith("mailto:") ? "" : ext}${labels ? "" : ` aria-label="${esc(l.name)}"`}>${icons[l.icon]}${labels ? esc(l.name) : ""}</a>`)
    .join(" ");

// The frame every page shares: head, language links, footer. "slug" is "" for the home page.
export function renderShell({ lang, t, site, icons, version, slug, title, description, script, data, body, wide = false, about, updated, graph = [] }) {
  const page = `${site.url}/${lang.path}${slug}`;
  const root = "../".repeat((lang.path + slug).split("/").length - 1) || "./";
  const fonts =
    lang.code === "el"
      ? "family=Noto+Serif+Display:ital@0;1" // Playfair Display has no Greek letters
      : "family=Playfair+Display:ital@0;1";

  return `<!DOCTYPE html>
<html lang="${lang.code}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#000000">
  <link rel="canonical" href="${page}">
${site.languages.map((l) => `  <link rel="alternate" hreflang="${l.code}" href="${site.url}/${l.path}${slug}">`).join("\n")}
  <link rel="alternate" hreflang="x-default" href="${site.url}/${slug}">
  <link rel="alternate" type="text/markdown" href="${site.url}/${textAddress(lang, slug)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="BariaDAO">
  <meta property="og:locale" content="${lang.locale}">
${site.languages.filter((l) => l !== lang).map((l) => `  <meta property="og:locale:alternate" content="${l.locale}">`).join("\n")}
  <meta property="og:image" content="${site.url}/share.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="BariaDAO. ${esc(t.slogan)}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(structuredData({ lang, t, site, page, title, description, about, updated, graph })).replace(/</g, "\\u003c")}</script>
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${page}">
  <link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${root}icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,100..900&${fonts}&display=swap">
  <link rel="stylesheet" href="${root}styles.css?v=${version}">
</head>
<body>
  <a class="skip" href="#main">${esc(t.skip)}</a>
  <div class="backdrop" aria-hidden="true"></div>
  <div class="top">
  <nav class="languages" aria-label="Language">
${site.languages
  .map(
    (l) =>
      `    <a href="${root}${l.path}${slug}" lang="${l.code}" hreflang="${l.code}" aria-label="${l.name}"${l === lang ? ' aria-current="page"' : ""}>${l.label}</a>`,
  )
  .join("\n")}
  </nav>
  <p class="social">${social({ site, icons, labels: false })}</p>
  </div>
  <main id="main" class="container${wide ? " broad" : ""}">
${body}

    <footer class="wide">
      <p class="brand"><a href="https://bparlan.com" ${ext}><b>parlan</b>tech</a></p>
      <p class="note">${esc(t.disclaimer)}</p>
    </footer>
  </main>
  <a class="to-top" href="#top" aria-label="${esc(t.toTop)}" title="${esc(t.toTop)}">${icons.arrow}</a>
  <script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
  <script type="module" src="${root}${script}?v=${version}"></script>
  <script type="module" src="${root}top.js?v=${version}"></script>
</body>
</html>
`;
}

// One study for each roadmap item, in the same order in every language.
const ROADMAP = ["needles", "ridges", "seeds", "pendulum", "voices", "realm"];

export function renderPage({ lang, t, site, history, brands, glossary, glossaryFacts, facts, icons, version }) {
  const [snapshotDate, snapshotValue] = history.at(-1);
  const snapshot = t.safe.snapshot.replace("{date}", longDate(lang, snapshotDate));
  const { safe, support } = site;
  // Only what the browser script needs.
  const root = lang.path ? "../" : "./";
  const data = { lang: lang.code, root, brands, safe, support, history, t: { ...t.safe, snapshot, support: t.support, newsletter: { soon: t.newsletter.soon } } };
  const body = `    <header class="box wide hero">
      <h1>BARIA<span>DAO</span></h1>
      <p class="slogan">${esc(t.slogan)}</p>
      <p class="motto">${t.motto.map((m) => `<span>${esc(m)}</span>`).join(" ")}</p>
      <nav class="tools" aria-label="${esc(t.tools.calculator)}, ${esc(t.tools.rebalancer)}"><a class="tool" href="./calculator/">${study("rails")}<span>${esc(t.tools.calculator)}</span></a> <a class="tool" href="./rebalancer/">${study("balance")}<span>${esc(t.tools.rebalancer)}</span></a></nav>
    </header>

    <section class="box option" id="support">
      <h2>${esc(t.support.title)}</h2>
      <p>${esc(t.support.body)}</p>
      <p class="label">${esc(t.support.textLabel)}</p>
      <blockquote lang="en">${esc(support.statement)}</blockquote>
      <p class="note">${esc(t.support.walletNote)}</p>
      <p class="bottom"><button type="button" id="support-button">${esc(t.support.button)}</button></p>
      <p id="support-status" class="note" role="status"></p>
    </section>
    <section class="box option">
      <h2>${esc(t.support.list)}</h2>
      <p id="support-count">–</p>
      <ul class="rows" id="support-list"></ul>
      <p class="bottom"><a class="button" href="${support.view}" ${ext}>${esc(t.support.view)}</a></p>
    </section>

    <p class="banner" aria-hidden="true"><span>${esc(t.banner[0])}</span><span>${esc(t.banner[1])}</span></p>

    <section class="box wide">
      <h2>${esc(t.about.title)}</h2>
      <p>${esc(t.about.body).replace("ParlanTech", `<a href="https://bparlan.com" ${ext}>ParlanTech</a>`)}</p>
    </section>

    <section class="box wide" id="safe">
      <h2>${esc(t.safe.title)}</h2>
      ${study("knot")}
      <p>${esc(t.safe.body)}</p>
      <p class="label">${esc(t.safe.address)}</p>
      <p><a class="mono address" href="${safe.explorer}/address/${safe.address}" ${ext}>${safe.address}</a></p>
      <p class="total" id="safe-total">${money(lang, snapshotValue)}</p>
      <p class="label">${esc(t.safe.total)}</p>
      <h3>${esc(t.safe.chart)}</h3>
      <div class="chart" id="safe-chart"></div>
      <p class="note">${esc(t.safe.chartNote)}</p>
      <details>
        <summary>${esc(t.safe.table)}</summary>
        <div class="scroll"><table><thead><tr><th scope="col">${esc(t.safe.date)}</th><th scope="col">${esc(t.safe.value)}</th></tr></thead><tbody id="safe-chart-rows">${[...history].reverse().map(([date, value]) => `<tr><td>${longDate(lang, date)}</td><td>${money(lang, value)}</td></tr>`).join("")}</tbody></table></div>
      </details>
      <dl class="facts">
        <div><dt>${esc(t.safe.approvals)}</dt><dd id="safe-threshold">–</dd></div>
        <div><dt>${esc(t.safe.executed)}</dt><dd id="safe-nonce">–</dd></div>
      </dl>
      <h3>${esc(t.safe.holdings)}</h3>
      <div class="stripe" id="safe-stripe" aria-hidden="true"></div>
      <table class="holdings">
        <thead><tr><th scope="col">${esc(t.safe.asset)}</th><th scope="col">${esc(t.safe.amount)}</th><th scope="col">${esc(t.safe.value)}</th></tr></thead>
        <tbody id="safe-holdings"><tr><td>–</td><td>–</td><td>–</td></tr></tbody>
      </table>
      <p class="note">${esc(t.safe.holdingsNote)}</p>
      <div class="columns">
        <div>
          <h3>${esc(t.safe.signers)}</h3>
          <ul class="rows" id="safe-signers">${safe.signers.map((s) => signer(s, safe.explorer, icons)).join("")}</ul>
        </div>
        <div>
          <h3>${esc(t.safe.recent)}</h3>
          <ul class="rows" id="safe-recent"><li>–</li></ul>
        </div>
      </div>
      <p class="note" id="safe-status" role="status">${esc(snapshot)}</p>
      <p class="actions">
        <a class="button" href="${safe.explorer}/address/${safe.address}" ${ext}>${esc(t.safe.explorer)}</a>
        <a class="button" href="${safe.app}" ${ext}>${esc(t.safe.history)}</a>
      </p>
    </section>

    <section class="box wide">
      <h2>${esc(t.protocols.title)}</h2>
      <p>${esc(t.protocols.body)}</p>
${wall({ t, data: { glossary, glossaryFacts, facts }, root, base: "./projects/", size: 40 })}
      <p class="actions"><a class="button" href="./projects/">${esc(t.protocols.button)}</a></p>
    </section>

    <section class="box wide">
      <h2>${esc(t.calculator.home.title)}</h2>
      <p>${esc(t.calculator.home.body)}</p>
      <p class="actions"><a class="button" href="./calculator/">${esc(t.calculator.home.button)}</a></p>
    </section>

    <section class="wide roadmap">
      <div class="heading"><h2>${esc(t.roadmap.title)}</h2><p>${esc(t.roadmap.body)}</p></div>
${t.roadmap.items.map((i, n) => `      <div class="box">${study(ROADMAP[n])}<h3>${esc(i.title)}</h3><p>${esc(i.body)}</p></div>`).join("\n")}
    </section>

    <section class="box wide questions">
      <h2>${esc(t.questions.title)}</h2>
${t.questions.items.map(({ q, a }) => `      <details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join("\n")}
    </section>

    <section class="box wide newsletter" id="newsletter">
      ${study("letter")}
      <h2>${esc(t.newsletter.title)}</h2>
      <p>${esc(t.newsletter.body)}</p>
      <form id="newsletter-form">
        <label for="newsletter-email">${esc(t.newsletter.label)}</label>
        <div class="line"><input id="newsletter-email" type="email" autocomplete="email" required placeholder="${esc(t.newsletter.placeholder)}"><button type="submit">${esc(t.newsletter.button)}</button></div>
      </form>
      <p class="note" id="newsletter-status" role="status"></p>
    </section>

    <section class="box wide">
      <h2>${esc(t.join.title)}</h2>
      <p>${esc(t.join.body)}</p>
      <p class="actions">${social({ site, icons, labels: true })}</p>
    </section>`;
  return renderShell({ lang, t, site, icons, version, slug: "", title: t.title, description: t.description, script: "app.js", data, body });
}
