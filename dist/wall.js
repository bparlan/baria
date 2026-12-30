// Choosing a view brings its projects to the front of the logo wall; the others stay, faded, so the whole list is always there.
export function startWall() {
  const wall = document.querySelector(".wall");
  const list = wall.querySelector(".logos");
  const items = [...list.children];
  const buttons = [...wall.querySelectorAll("[data-view]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  function show(button) {
    const { view, rule } = button.dataset;
    const inside = (li) => view === "all" || li.dataset.views.split(" ").includes(view);
    const before = new Map(items.map((li) => [li, li.getBoundingClientRect()]));
    for (const b of buttons) b.setAttribute("aria-pressed", b === button);
    wall.querySelector(".rule").textContent = rule;
    for (const li of items) li.classList.toggle("out", !inside(li));
    list.append(...items.filter(inside), ...items.filter((li) => !inside(li)));
    if (still.matches) return;
    items.forEach((li) => {
      const now = li.getBoundingClientRect();
      const [x, y] = [before.get(li).left - now.left, before.get(li).top - now.top];
      li.getAnimations().forEach((a) => a.id === "move" && a.cancel());
      if (x || y) li.animate({ transform: [`translate(${x}px, ${y}px)`, "none"] }, { id: "move", duration: 750, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    });
  }
  wall.querySelector(".views").hidden = false;
  wall.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (button) show(button);
  });
}
