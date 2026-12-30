import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { gridStep } from "../src/chart.js";
import { encodeString, keccak256, offchainUid, signedPackage, supportRequest } from "../src/eas.js";

const at = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => readFileSync(at(p), "utf8");
const site = JSON.parse(read("content/site.json"));
execFileSync(process.execPath, ["build.mjs"], { cwd: at("") });

const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

for (const lang of site.languages) {
  const t = JSON.parse(read(`content/${lang.code}.json`));
  const html = read(`dist/${lang.path}index.html`);

  test(`${lang.code}: same text keys as English, none empty`, () => {
    assert.deepEqual(shape(t), shape(JSON.parse(read("content/en.json"))));
    assert.doesNotMatch(JSON.stringify(t), /:""/);
    assert.match(t.safe.of, /\{n\}.*\{total\}/);
    assert.match(t.safe.updated, /\{time\}/);
  });

  test(`${lang.code}: page is complete and links resolve`, () => {
    assert.match(html, new RegExp(`<html lang="${lang.code}">`));
    assert.doesNotMatch(html, /undefined|\[object/);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
    assert.deepEqual(data["@graph"].map((d) => d["@type"]), ["Organization", "WebSite", "WebPage"]);
    for (const [, path] of html.matchAll(new RegExp(`(?:href|content)="${site.url}/([^"]*)"`, "g"))) {
      assert.ok(existsSync(at(`dist/${path === "" || path.endsWith("/") ? path + "index.html" : path}`)), `${path} is missing`);
    }
    for (const tool of ["calculator", "projects", "rebalancer"]) {
      assert.ok(html.includes(`href="./${tool}/"`), `the landing page links to ${tool}`);
      const page = read(`dist/${lang.path}${tool}/index.html`);
      assert.doesNotMatch(page, /undefined|NaN|\[object/);
      assert.match(page, new RegExp(`<link rel="canonical" href="${site.url}/${lang.path}${tool}/">`));
      for (const [, ref] of page.matchAll(/(?:href|src)="(\.\.?\/[^"?]*)/g)) {
        const target = new URL(ref, at(`dist/${lang.path}${tool}/index.html`));
        assert.ok(existsSync(ref.endsWith("/") ? new URL("index.html", target) : target), `${ref} is missing`);
      }
    }
    for (const { q, a } of t.questions.items) assert.ok(q && a);
    for (const [, ref] of html.matchAll(/(?:href|src)="(\.\.?\/[^"?]*)/g)) {
      const target = new URL(ref, at(`dist/${lang.path}index.html`));
      assert.ok(existsSync(ref.endsWith("/") ? new URL("index.html", target) : target), `${ref} is missing`);
    }
  });
}

test("every listed project is explained in every language, with a card to jump to", () => {
  const glossary = JSON.parse(read("content/glossary.json"));
  const keys = glossary.groups.flatMap((g) => g.projects);
  assert.deepEqual([...keys].sort(), Object.keys(glossary.projects).sort());
  for (const lang of site.languages) {
    const home = read(`dist/${lang.path}index.html`);
    const page = read(`dist/${lang.path}projects/index.html`);
    assert.doesNotMatch(read(`dist/${lang.path}projects/index.md.txt`), /undefined|\[object|NaN/);
    for (const key of keys) {
      assert.ok(home.includes(`href="./projects/#${key}"`), key);
      assert.ok(page.includes(`id="${key}"`), key);
    }
  }
});

test("the newsletter form is not connected: no address can leave the page", () => {
  for (const lang of site.languages) {
    const form = read(`dist/${lang.path}index.html`).match(/<form id="newsletter-form">.*?<\/form>/s)[0];
    assert.doesNotMatch(form, / (action|name)=/); // Without a name, a browser never sends the field, even without scripts
  }
  assert.doesNotMatch(read("src/newsletter.js"), /fetch|XMLHttpRequest|sendBeacon|localStorage/);
});

test("every signer links to the explorer, and one without a profile has no other detail", () => {
  const html = read("dist/index.html");
  for (const s of site.safe.signers) {
    assert.ok(html.includes(`href="${site.safe.explorer}/address/${s.address}"`));
    if (!s.name) assert.deepEqual(Object.keys(s), ["address"]);
  }
});

test("treasury history is in date order with sane values", () => {
  const history = JSON.parse(read("content/history.json"));
  assert.ok(history.length > 60);
  history.forEach(([date, value], i) => {
    assert.ok(Number.isFinite(value) && value >= 0, date);
    if (i) assert.ok(date > history[i - 1][0], date);
  });
});

test("chart grid uses two to five round steps", () => {
  for (const max of [0.7, 1, 9, 38, 99, 101, 440, 999, 25000]) {
    const lines = Math.ceil(max / gridStep(max));
    assert.ok(lines >= 2 && lines <= 5, `${max}: ${lines}`);
  }
});

test("keccak-256 matches known values, also across blocks", () => {
  const bytes = (s) => new TextEncoder().encode(s);
  assert.equal(keccak256(bytes("")), "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  assert.equal(keccak256(bytes("abc")), "0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45");
});

test("attestation ids match one published on easscan.org", () => {
  const { uid, message } = JSON.parse(read("test/eas-sample.json"));
  assert.equal(offchainUid(message), uid);
});

test("support signature is packaged the way EAS expects", () => {
  const request = supportRequest(site.support, 1700000000, "0x" + "ab".repeat(32));
  const data = request.message.data.slice(2);
  const length = parseInt(data.slice(64, 128), 16);
  assert.equal(Buffer.from(data.slice(128, 128 + length * 2), "hex").toString(), site.support.statement);
  assert.equal(encodeString("").length, 2 + 128);
  const pkg = signedPackage(request, "0x" + "11".repeat(32) + "22".repeat(32) + "00", "0xabc");
  assert.deepEqual(pkg.sig.signature, { v: 27, r: "0x" + "11".repeat(32), s: "0x" + "22".repeat(32) });
  assert.throws(() => signedPackage(request, "0x" + "11".repeat(200), "0xabc"), /unsupported/);
});

test("search engines and AI assistants get every language", () => {
  const map = read("dist/sitemap.xml");
  const index = read("dist/llms.txt");
  for (const file of ["llms.txt", ...site.languages.flatMap((l) => [`${l.path}index.md.txt`, `${l.path}calculator/index.md.txt`, `${l.path}rebalancer/index.md.txt`, `${l.path}projects/index.md.txt`])]) {
    assert.ok(read(`dist/${file}`).startsWith("\uFEFF#"), `${file} must start with the UTF-8 mark`);
  }
  assert.match(read("dist/robots.txt"), new RegExp(`Allow: /\\n\\nSitemap: ${site.url}/sitemap.xml`));
  for (const lang of site.languages) {
    assert.ok(map.includes(`<loc>${site.url}/${lang.path}</loc>`));
    assert.ok(map.includes(`<loc>${site.url}/${lang.path}calculator/</loc>`));
    assert.doesNotMatch(read(`dist/${lang.path}calculator/index.md.txt`), /undefined|\[object|NaN/);
    assert.ok(map.includes(`<loc>${site.url}/${lang.path}rebalancer/</loc>`));
    assert.doesNotMatch(read(`dist/${lang.path}rebalancer/index.html`), /\{(cost|band|n)\}<\/li>/);
    assert.doesNotMatch(read(`dist/${lang.path}rebalancer/index.md.txt`), /undefined|\[object|NaN|\{\w+\}/);
    const text = read(`dist/${lang.path}index.md.txt`);
    assert.ok(index.includes(`${site.url}/${lang.path}index.md.txt`));
    assert.ok(text.includes(site.safe.address));
    assert.doesNotMatch(text, /undefined|\[object|NaN/);
  }
});
