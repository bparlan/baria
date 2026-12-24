// Tells Bing, Yandex, Naver, Seznam and Yep that the page changed. Google does not take part. Run after publishing: npm run indexnow
import { readdirSync, readFileSync } from "node:fs";

const { url: site } = JSON.parse(readFileSync(new URL("../content/site.json", import.meta.url), "utf8"));
// The key is public on purpose: the file at the site's root proves that the sender owns the site.
const key = readdirSync(new URL("../src/public/", import.meta.url)).find((f) => /^[0-9a-f]{32}\.txt$/.test(f)).slice(0, -4);
const live = await fetch(`${site}/${key}.txt`);
if (!live.ok || (await live.text()).trim() !== key) throw new Error("The key file is not online yet. Publish the site first.");

const urlList = [...(await (await fetch(`${site}/sitemap.xml`)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList }),
});
console.log(`${urlList.length} pages sent, answer ${res.status} ${res.ok ? "(accepted)" : await res.text()}`);
if (!res.ok) process.exit(1);
