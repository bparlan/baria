// A line chart in plain SVG with one line, or two when "names" is given, with a crosshair readout and the same numbers as a table.
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs, text) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
};

// Round grid steps: 1, 2 or 5 times a power of ten, giving two to five lines.
export function gridStep(max) {
  const power = 10 ** Math.floor(Math.log10(max || 1));
  return [0.2, 0.5, 1, 2].map((m) => m * power).find((step) => max / step <= 5) ?? 5 * power;
}

let redraw;
export function drawChart({ box, rows, points, lang, usd, label, names }) {
  const day = (iso, options) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang, { timeZone: "UTC", ...options });
  const long = (iso) => day(iso, { day: "numeric", month: "short", year: "numeric" });
  rows.replaceChildren(
    ...[...points].reverse().map(([date, ...values]) => {
      const tr = document.createElement("tr");
      for (const text of [long(date), ...values.map(usd)]) tr.append(Object.assign(document.createElement("td"), { textContent: text }));
      return tr;
    }),
  );

  const draw = () => {
    const width = box.clientWidth;
    if (!width) return;
    const height = Math.min(260, Math.max(190, width * 0.42));
    const pad = { left: 46, right: 10, top: 14, bottom: 26 };
    const times = points.map(([d]) => Date.parse(d));
    const [first, last] = [times[0], times.at(-1)];
    const max = Math.max(...points.flatMap(([, ...values]) => values));
    const step = gridStep(max);
    const top = Math.ceil(max / step) * step;
    const dollars = (v) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(v);
    pad.left = Math.max(46, dollars(top).length * 7.5 + 12); // Room for the longest label
    const x = (t) => pad.left + ((t - first) / (last - first)) * (width - pad.left - pad.right);
    const y = (v) => height - pad.bottom - (v / top) * (height - pad.top - pad.bottom);

    const root = svg("svg", { viewBox: `0 0 ${width} ${height}`, height, role: "img", tabindex: 0, "aria-label": `${label}: ${long(points[0][0])} ${usd(points[0][1])}, ${long(points.at(-1)[0])} ${usd(points.at(-1)[1])}` });
    // The line is a thin opening onto the page's moving colours.
    const colours = ["#ff2400", "#d01010", "#e8a11d", "#bec101", "#0aba27", "#02a985", "#4a4dff", "#ae00f3", "#df00be", "#ff2400"];
    const gradient = svg("linearGradient", { id: `${box.id}-light`, gradientUnits: "userSpaceOnUse", x1: 0, x2: width * 2.4, y1: 0, y2: 0, spreadMethod: "repeat" });
    colours.forEach((colour, i) => gradient.append(svg("stop", { offset: i / (colours.length - 1), "stop-color": colour })));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gradient.append(svg("animateTransform", { attributeName: "gradientTransform", type: "translate", from: "0 0", to: `${-width * 2.4} 0`, dur: "36s", repeatCount: "indefinite" }));
    }
    root.append(gradient);
    for (let v = 0; v <= top; v += step) {
      root.append(svg("line", { class: "grid", x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v) }));
      root.append(svg("text", { x: pad.left - 8, y: y(v) + 4, "text-anchor": "end" }, dollars(v)));
    }
    const ticks = width < 420 ? 3 : 5;
    for (let i = 0; i < ticks; i++) {
      const t = first + ((last - first) * i) / (ticks - 1);
      const anchor = i === 0 ? "start" : i === ticks - 1 ? "end" : "middle";
      root.append(svg("text", { x: x(t), y: height - 6, "text-anchor": anchor }, day(new Date(t).toISOString().slice(0, 10), { month: "short", year: "2-digit" })));
    }
    if (names) root.append(svg("polyline", { class: "line second", points: points.map(([, , v], i) => `${x(times[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ") }));
    root.append(svg("polyline", { class: "line", style: `stroke: url(#${box.id}-light)`, points: points.map(([, v], i) => `${x(times[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ") }));
    root.append(svg("circle", { class: "dot", cx: x(last), cy: y(points.at(-1)[1]), r: 4 }));

    const hair = svg("line", { class: "hair", y1: pad.top, y2: height - pad.bottom });
    const dot = svg("circle", { class: "dot", r: 5 });
    const cursor = svg("g", { visibility: "hidden" });
    cursor.append(hair, dot);
    root.append(cursor);
    const tip = Object.assign(document.createElement("p"), { className: "tip", hidden: true });
    tip.append(document.createElement("b"), document.createElement("span"));

    let index = points.length - 1;
    const show = (i) => {
      index = Math.max(0, Math.min(points.length - 1, i));
      const [date, value, second] = points[index];
      const px = x(times[index]);
      hair.setAttribute("x1", px);
      hair.setAttribute("x2", px);
      dot.setAttribute("cx", px);
      dot.setAttribute("cy", y(value));
      cursor.setAttribute("visibility", "visible");
      tip.children[0].textContent = names ? `${names[0]}: ${usd(value)}` : usd(value);
      tip.children[1].textContent = names ? `${names[1]}: ${usd(second)} · ${long(date)}` : long(date);
      tip.hidden = false;
      tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, px - tip.offsetWidth / 2))}px`;
    };
    const hide = () => {
      cursor.setAttribute("visibility", "hidden");
      tip.hidden = true;
    };
    root.addEventListener("pointermove", (e) => {
      const at = e.clientX - root.getBoundingClientRect().left;
      show(times.reduce((best, t, i) => (Math.abs(x(t) - at) < Math.abs(x(times[best]) - at) ? i : best), 0));
    });
    root.addEventListener("pointerleave", hide);
    root.addEventListener("focus", () => show(index));
    root.addEventListener("blur", hide);
    root.addEventListener("keydown", (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key];
      if (!move) return;
      e.preventDefault();
      show(index + move);
    });
    box.replaceChildren(tip, root);
  };
  draw();
  if (redraw) redraw.disconnect();
  let width = box.clientWidth;
  redraw = new ResizeObserver(() => {
    if (box.clientWidth !== width) {
      width = box.clientWidth;
      draw();
    }
  });
  redraw.observe(box);
}
