// The logo wall of the home page, and the rules that decide which view a project belongs to.
import { esc, logo } from "./page.mjs";

export const VIEWS = ["foundations", "earners", "frontier"];

// The facts of one project, wherever they are kept.
export const factsOf = (key, { glossary, glossaryFacts, facts }) => (glossary.projects[key].calculator ? facts.facts[key] : glossaryFacts.facts[key]);

export function viewsOf(key, data) {
  const { foundations, earners, frontier } = data.glossary.views;
  const { since } = data.glossary.projects[key];
  const { marketCap, toHolders } = factsOf(key, data);
  const paid = (amount) => amount > 0 && marketCap > 0 && (amount / marketCap) * 100 >= earners.minPaid;
  const age = Number(data.glossaryFacts.date.slice(0, 4)) - since;
  const member = {
    foundations: marketCap >= foundations.minValue && age >= foundations.minYears,
    earners: earners.also.includes(key) || (paid(toHolders) && paid(data.glossaryFacts.month[key] * (365 / 30))),
    frontier: frontier.includes(key),
  };
  return VIEWS.filter((view) => member[view]);
}

export function wall({ t, data, root, base, size }) {
  const g = t.projects;
  const { projects, groups, tools } = data.glossary;
  const item = (key, views) => {
    const p = projects[key];
    return `          <li${views ? ` data-views="${viewsOf(key, data).join(" ")}"` : ""}><a href="${base}${key}/">${logo(root, p.logo, size, p.dark)}<span>${esc(p.name)}${p.held ? `<small class="held">${esc(g.held)}</small>` : ""}${p.watch ? `<small>${esc(g.watch)}</small>` : ""}</span></a></li>`;
  };
  return `      <div class="wall">
        <div class="views" role="group" aria-label="${esc(g.views.label)}" hidden>
${["all", ...VIEWS].map((view) => `          <button type="button" data-view="${view}" data-rule="${esc(g.rules[view])}" aria-pressed="${view === "all"}">${esc(g.views[view])}</button>`).join("\n")}
        </div>
        <p class="rule" role="status">${esc(g.rules.all)}</p>
        <ul class="logos">
${groups.flatMap((group) => group.projects).map((key) => item(key, true)).join("\n")}
        </ul>
        <h3>${esc(g.groups.tools)}</h3>
        <ul class="logos">
${tools.map((key) => item(key)).join("\n")}
        </ul>
      </div>`;
}
