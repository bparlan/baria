// Browser logic for /projects/. Every tile is a real link; here the entry changes in place instead of loading a page.
const map = document.querySelector(".map");
const list = map.querySelector(".list");
const rule = list.querySelector(".rule");
const table = list.querySelector(".table");
const tiles = [...table.querySelectorAll(".tile")];
const links = [...list.querySelectorAll("[data-key]")];
const phone = matchMedia("(max-width: 900px)");
const chosen = { view: "all", measure: "none" };
const backdrop = document.querySelector(".backdrop");

// The address changes without a new page, so every relative link must be made full first.
function complete(node, base) {
  for (const [tag, name] of [["a[href]", "href"], ["img[src]", "src"]]) for (const el of node.querySelectorAll(tag)) el.setAttribute(name, new URL(el.getAttribute(name), base).href);
  return node;
}
complete(document.body, location.href);
for (const icon of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')) icon.href = icon.href;

const pages = new Map();
function page(url) {
  if (!pages.has(url)) {
    const loading = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url} answered ${res.status}`);
      return complete(new DOMParser().parseFromString(await res.text(), "text/html"), url);
    });
    loading.catch(() => pages.delete(url));
    pages.set(url, loading);
  }
  return pages.get(url);
}

let latest = 0;
async function show(url, { push = true, focus = false } = {}) {
  const turn = ++latest;
  let next;
  try {
    next = await page(url);
  } catch {
    location.href = url; // The ordinary way still works
    return;
  }
  if (turn !== latest) return;
  if (push) history.pushState(null, "", url);
  document.title = next.title;
  for (const s of ['link[rel="canonical"]', 'meta[name="description"]']) document.querySelector(s).replaceWith(next.querySelector(s).cloneNode());
  document.querySelector(".languages").replaceWith(next.querySelector(".languages").cloneNode(true));
  const opened = next.querySelector(".map").classList.contains("opened");
  const key = opened ? new URL(url).pathname.split("/").at(-2) : null;
  const old = map.querySelector(".entry");
  const entry = next.querySelector(".entry").cloneNode(true);
  // On a phone the entry leaves the page flow and slides up. The table must not jump under the finger.
  const before = table.getBoundingClientRect().top;
  const was = old.classList.contains("sheet");
  if (opened && phone.matches) entry.classList.add("sheet", ...(was ? ["again"] : []));
  old.replaceWith(entry);
  map.classList.toggle("opened", opened && !phone.matches);
  if (phone.matches) scrollBy({ top: table.getBoundingClientRect().top - before, behavior: "instant" });
  for (const a of links) a.dataset.key === key ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (focus && opened && phone.matches) entry.querySelector("h1").focus({ preventScroll: true });
  if (!opened && was) links.find((a) => a.dataset.key === lastKey)?.focus({ preventScroll: true });
  lastKey = key ?? lastKey;
}
let lastKey = links.find((a) => a.hasAttribute("aria-current"))?.dataset.key;

const inView = (a) => chosen.view === "all" || (a.dataset.views ?? "").split(" ").includes(chosen.view);
function step(by) {
  const around = links.filter(inView);
  const at = around.findIndex((a) => a.hasAttribute("aria-current"));
  show(around[(at + by + around.length + (at < 0 && by < 0 ? 1 : 0)) % around.length].href);
}
const isOpen = () => links.some((a) => a.hasAttribute("aria-current"));
const close = () => map.querySelector(".entry .close")?.click();

map.addEventListener("click", (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const a = event.target.closest("a");
  if (!a || !a.matches("[data-key], [data-step], .close, .name a")) return;
  event.preventDefault();
  if (a.dataset.step) step(Number(a.dataset.step));
  else show(a.href, { focus: true });
});
// The page of a tile is fetched when the pointer reaches it, so it is there when it is clicked.
const ready = (event) => {
  const a = event.target.closest?.("[data-key]");
  if (a) page(a.href).catch(() => {});
};
list.addEventListener("pointerover", ready);
list.addEventListener("focusin", ready);
addEventListener("popstate", () => show(location.href.split("#")[0], { push: false }));
addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || !isOpen()) return;
  if (event.key === "Escape") close();
  if (event.key === "ArrowRight") step(1);
  if (event.key === "ArrowLeft") step(-1);
});
let start = null;
map.addEventListener("touchstart", (event) => {
  const sheet = event.target.closest(".sheet");
  start = sheet && event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, top: sheet.scrollTop <= 0 } : null;
}, { passive: true });
map.addEventListener("touchend", (event) => {
  if (!start) return;
  const [x, y] = [event.changedTouches[0].clientX - start.x, event.changedTouches[0].clientY - start.y];
  if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1);
  else if (y > 90 && start.top) close();
}, { passive: true });

// Views fade the tiles outside them. Measures fill each tile like a glass, with the colours behind the page.
function paint() {
  const { view, measure } = chosen;
  const buttons = [...list.querySelectorAll(".choices button")];
  for (const b of buttons) b.setAttribute("aria-pressed", chosen[b.parentElement.id] === b.dataset.value);
  const text = (id) => buttons.find((b) => b.parentElement.id === id && b.dataset.value === chosen[id]).dataset.rule;
  rule.textContent = view === "all" && measure !== "none" ? text("measure") : [text("view"), measure === "none" ? "" : text("measure")].filter(Boolean).join(" ");
  table.classList.toggle("measuring", measure !== "none");
  for (const tile of tiles) {
    tile.classList.toggle("out", !inView(tile));
    if (measure !== "none") tile.querySelector("i").textContent = tile.dataset[measure] ?? "–";
    tile.querySelector(".fill").style.height = `${(tile.dataset[`${measure}Level`] ?? 0) * 40}%`;
  }
  const [clock] = backdrop.getAnimations();
  if (clock) for (const a of table.getAnimations({ subtree: true })) if (a.animationName === "rainbow") a.startTime = clock.startTime;
}
for (const group of list.querySelectorAll(".choices")) {
  group.hidden = false;
  group.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    chosen[group.id] = button.dataset.value;
    paint();
  });
}
