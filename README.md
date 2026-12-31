# BariaDAO

**Decentralised Collective Intelligence**

The site at [baria.bparlan.com](https://baria.bparlan.com), in English, Turkish and Greek. It introduces BariaDAO and shows the public state of BariaSAFE, a multi-signature treasury on Base, read live in the visitor's browser.

## Change the content

- `content/en.json`, `content/tr.json`, `content/el.json`: all text, one file per language with the same keys.
- `content/site.json`: treasury address, tokens, signers, the support statement and contact links.
- `content/calculator.json`: projects, futures, staking rates and bank targets for `/calculator/`.
- `/projects/` is a table of all projects; each one also has its own page, `/projects/<name>/`. `src/projects.js` swaps the entry in place, and without scripts the tiles are ordinary links.
- `content/glossary.json`: the projects on `/projects/` and in the logo wall, which ones we hold, the tools we use, the "watch" marks and the rules of the three views. Aerodrome is added to Earners by hand while its market value cannot be measured; `content/glossary-facts.json` holds their figures (`npm run glossary`). Texts are in the language files.
- `content/rebalancer.json`: the starting mix, limits and trading cost for `/rebalancer/`. The ten techniques are in `src/rebalance.js`. `content/prices.json` holds six years of daily prices (`npm run prices`).
- `content/projects.json`: today's prices, supply and income of those projects. Generated, do not edit by hand.
- `content/history.json`: weekly treasury value for the chart. Generated, do not edit by hand.

A token without `price` is shown as "no price" and left out of the total. `estimate` marks one valued through its underlying asset. If the Safe buys a new token, add it to `site.json`. If it sells one completely, move it to `past` in `scripts/history.mjs` so the chart keeps its history.

Changing the support statement starts a new, empty supporter list, because only signatures of the exact text are counted.

List a signer without a public profile by `address` only, with no name. The page then names them by the last four characters.

## Build and check

Needs Node 20 or newer. There is nothing to install.

```bash
npm test
```

This rebuilds `dist/`, which is the published site, then checks that the languages match and that internal links resolve. `npm run build` only rebuilds. `npm run history` refreshes the chart data from public sources, then rebuilds; run it every week or so. `npm run projects` does the same for the calculator, in about two minutes, and `npm run prices` for the rebalancer. The page adds today's value by itself. Commit `dist/` along with your changes.

GitHub does this every Monday (`.github/workflows/refresh.yml`): it refreshes all four, runs the tests and commits the result. The run fails, and GitHub sends an email, if the Safe holds a token worth more than $1 that `site.json` does not list. Staking rates and bank targets stay manual.

## Own the Rails, the calculator

`src/model.js` holds all the maths and `test/model.test.mjs` checks it. It multiplies sector growth, the share of it that reaches the token, new token supply and staking rewards. The results are invented futures, not forecasts: keep the past prices, the risks and the note about BariaSAFE's own holdings on the page.

Staking rates and bank targets in `content/calculator.json` are entered by hand. Check them and their sources when you refresh the data. The text about each project in the language files may need a change too, for example if a project starts or stops buying its token.

## Search engines and AI assistants

The build writes `robots.txt`, `sitemap.xml`, `llms.txt` and a plain-text copy of each language (`index.md.txt`) from the content files. The page itself holds all text and the latest saved treasury value, so readers that do not run JavaScript still see facts.

After publishing, run `npm run indexnow` to tell Bing, Yandex and others. Google reads the sitemap by itself; use "Request indexing" in Search Console for important changes.

## Layout

- `src/page.mjs`: page template
- `src/discovery.mjs`: files for search engines and AI assistants
- `src/public/`: share image, icon and IndexNow key, copied as they are
- `nginx.conf`: used by the `Dockerfile`
- `src/app.js`, `src/chart.js`: live treasury data and the value chart
- `src/calculator-page.mjs`, `src/calculator.js`, `src/model.js`: the calculator's page, controls and maths
- `src/support.js`, `src/eas.js`: free wallet signatures, stored publicly with the [Ethereum Attestation Service](https://attest.org) on Base
- `scripts/history.mjs`: rebuilds the chart data
- Newsletter: a plain link (`newsletter` in `content/site.json`) to the sign-up page of the letters. This site has no email field and collects no address
- `src/top.js`: the back-to-top button, whose border shows how far the page has been read
- `src/visuals.js`: the looping line and point drawings. Each is a function of time and size, and `data-study` on a canvas chooses one
- `content/brands.json`: logo file and colour of each token
- `src/styles.css`, `src/logos/`, `src/icons/`: design, logos and icons

## Connect

[X](https://x.com/bparlan) · [Telegram](https://t.me/zincirgezen) · [Discord](https://discord.gg/CYndkWzBhP) · [Email](mailto:bparlan@bparlan.com)

## License

This project is open-source. Please refer to the license file for details.

Copyright (C) 2026 Barış Parlan. The code is licensed under the [GNU Affero General Public License v3.0](LICENSE). You can use, study, change and share it, also commercially. If you share a changed version, or let people use one over a network, you must offer them its source code under the same license.

Packages in `node_modules` keep their own licenses. Contributions are welcome and are accepted under the same license.

## Disclaimer

This software is provided "as is" without warranty. Always ensure proper security measures when dealing with cryptocurrencies.
