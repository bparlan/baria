// Generative studies: white lines and points on black. Each one is a seamless loop made from its section's meaning.
// They drift slowly while visible and come alive under the pointer. Canvas elements ask for one with data-study.
const TAU = Math.PI * 2;
const { sin, cos, abs, exp, sqrt, max, min, floor, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// A fixed list of random numbers, so every visit draws the same picture.
const random = (() => {
  let seed = 7;
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
})();
const dice = Array.from({ length: 4000 }, random);
const bell = (i) => sqrt(-2 * Math.log(max(1e-6, dice[i % 4000]))) * cos(TAU * dice[(i * 7 + 3) % 4000]);

// Strokes many short pieces in a few strengths of light, which is far cheaper than one stroke per piece.
function light(c, levels = 12) {
  const paths = Array.from({ length: levels }, () => new Path2D());
  return {
    line(x1, y1, x2, y2, a) {
      const p = paths[max(0, min(levels - 1, floor(a * levels)))];
      p.moveTo(x1, y1);
      p.lineTo(x2, y2);
    },
    dot(x, y, r, a) {
      const p = paths[max(0, min(levels - 1, floor(a * levels)))];
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, TAU);
    },
    stroke(width) {
      c.lineWidth = width;
      paths.forEach((p, i) => ((c.strokeStyle = `rgba(255,255,255,${((i + 1) / levels) ** 1.4})`), c.stroke(p)));
    },
    fill() {
      paths.forEach((p, i) => ((c.fillStyle = `rgba(255,255,255,${((i + 1) / levels) ** 1.4})`), c.fill(p)));
    },
  };
}

// c: canvas context, w and h: size, t: time in loops (0 to 1 repeats), e: energy from 0 (resting) to 1 (hover), o: options.
export const studies = {
  // The Safe: a torus knot that winds as many times as approvals are needed, around as many turns as there are signers.
  knot(c, w, h, t, e, { need = 2, total = 7 }) {
    const l = light(c, 16);
    const size = min(w, h) * 0.335;
    const steps = 340;
    const strands = 9;
    const [ry, rx] = [t * TAU, 0.38 + 0.26 * sin(t * TAU)];
    for (let s = 0; s < strands; s++) {
      const around = (s / strands) * TAU;
      let last;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * TAU;
        const twist = around + a * 3 + t * TAU;
        const tube = 0.085 + 0.05 * sin(a * total + t * TAU * 2);
        const ring = 1 + 0.38 * cos(total * a) + tube * cos(twist);
        let [x, y, z] = [ring * cos(need * a), ring * sin(need * a), 0.38 * sin(total * a) + tube * sin(twist)];
        [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)];
        [x, y] = [x * cos(ry) - y * sin(ry), x * sin(ry) + y * cos(ry)];
        const depth = 8 / (8 - z);
        const px = w / 2 + x * size * depth;
        const py = h / 2 + y * size * depth;
        // Light travels along the thread, one spark for each approval.
        const spark = exp(-((((a / TAU) * need - t * need * 2 + 100) % 1) * 7)) * (0.35 + 0.65 * e);
        if (last) l.line(last[0], last[1], px, py, min(1, 0.1 + 0.5 * smooth(max(0, min(1, (z + 0.8) / 1.6))) + 0.7 * spark));
        last = [px, py];
      }
    }
    l.stroke(0.8);
  },

  // Governance: many needles with their own direction find a common one, and lose it again.
  needles(c, w, h, t, e, _, pointer) {
    const l = light(c);
    const gap = 13;
    const [nx, ny] = [Math.ceil(w / gap) + 1, Math.ceil(h / gap) + 1];
    const [ox, oy] = [(w - (nx - 1) * gap) / 2, (h - (ny - 1) * gap) / 2];
    const fx = pointer ? pointer.x : w / 2 + cos(t * TAU) * w * 0.28;
    const fy = pointer ? pointer.y : h / 2 + sin(t * TAU * 2) * h * 0.26;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const [x, y] = [ox + i * gap, oy + j * gap];
        const own = sin(x * 0.021 + t * TAU) * 1.7 + cos(y * 0.034 - t * TAU) * 1.5 + sin((x + y) * 0.013 + t * TAU * 2);
        const [dx, dy] = [x - fx, y - fy];
        const far = sqrt(dx * dx + dy * dy);
        const agree = smooth(exp(-((far / (w * mix(0.16, 0.42, e))) ** 2)));
        const goal = Math.atan2(dy, dx) + PI / 2;
        const angle = mix(own, goal + Math.round((own - goal) / PI) * PI, agree);
        const size = 3.2 + 3.4 * agree;
        l.line(x - cos(angle) * size, y - sin(angle) * size, x + cos(angle) * size, y + sin(angle) * size, 0.2 + 0.75 * agree);
      }
    }
    l.stroke(1);
  },

  // Treasury tools: a landscape of values, one line in front of the other.
  ridges(c, w, h, t, e) {
    const rows = 24;
    const width = w + 4;
    const left = -2;
    for (let r = 0; r < rows; r++) {
      const f = r / (rows - 1);
      const base = mix(h * 0.36, h * 0.95, f);
      c.beginPath();
      for (let i = 0; i <= 150; i++) {
        const u = i / 150;
        const shape = exp(-(((u - 0.5) / 0.19) ** 2));
        let y = 0;
        for (let k = 1; k <= 5; k++) y += (sin(u * (9 + k * 7) + r * (0.7 + k * 0.37) + t * TAU * (k % 2 ? 1 : -1) * (k > 3 ? 2 : 1)) * 0.5 + 0.5) ** 3 / k;
        const x = left + u * width;
        const top = base - (y * shape * mix(0.11, 0.2, e) + 0.004 * sin(u * 90 + r)) * h;
        if (i) c.lineTo(x, top);
        else c.moveTo(x, top);
      }
      c.fillStyle = "#000";
      c.fill();
      c.strokeStyle = `rgba(255,255,255,${mix(0.25, 0.95, f)})`;
      c.lineWidth = 1;
      c.stroke();
    }
  },

  // Long-term saving: seeds placed by the golden angle, as in a sunflower. Growth passes through them in rings.
  seeds(c, w, h, t, e) {
    const l = light(c);
    const size = Math.hypot(w, h) / 2 + 6; // Far enough to reach the corners
    const count = Math.round((size / 4.35) ** 2);
    for (let i = 1; i < count; i++) {
      const f = sqrt(i / count);
      const a = i * 2.399963 + sin(t * TAU) * 0.35 * (1 - f);
      const wave = max(0, cos((f * 2.5 - t * 2) * TAU)) ** 3;
      const r = f * size * (1 + 0.03 * wave * e);
      const [x, y] = [w / 2 + cos(a) * r, h / 2 + sin(a) * r];
      if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
      l.dot(x, y, 0.6 + f * 0.6 + wave * mix(0.7, 1.7, e), 0.25 + 0.75 * wave);
    }
    l.fill();
  },

  // Education: the curve of a pendulum drawing machine. Simple rules, a rich figure.
  pendulum(c, w, h, t, e) {
    const l = light(c, 10);
    const [sx, sy] = [w * 0.56, h * 0.54];
    const phase = t * TAU;
    let last;
    const steps = 2600;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU * 15;
      const fade = exp(-a * 0.017);
      const x = (sin(a * 2.003 + phase) * 0.62 + sin(a * 3 + 0.6 - phase) * 0.38) * fade;
      const y = (sin(a * 3.002 + 1.3 + phase) * 0.66 + sin(a * 2 - phase) * 0.34) * fade;
      const p = [w / 2 + x * sx, h / 2 + y * sy];
      const run = exp(-(((i / steps - t * 2 + 10) % 1) * 9));
      if (last) l.line(last[0], last[1], p[0], p[1], min(1, 0.22 + 0.28 * fade + run * mix(0.2, 0.75, e)));
      last = p;
    }
    l.stroke(0.7);
  },

  // Communication: two voices. Where their waves meet, the pattern belongs to both.
  voices(c, w, h, t, e, _, pointer) {
    const l = light(c, 14);
    const gap = 5.5;
    const [nx, ny] = [Math.ceil(w / gap) + 1, Math.ceil(h / gap) + 1];
    const [ox, oy] = [(w - (nx - 1) * gap) / 2, (h - (ny - 1) * gap) / 2];
    const one = [w * 0.31, h * 0.5];
    const two = pointer ? [pointer.x, pointer.y] : [w * 0.69, h * 0.5];
    const wave = TAU / 27;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const [x, y] = [ox + i * gap + (j % 2 ? gap / 2 : 0), oy + j * gap];
        const d1 = Math.hypot(x - one[0], y - one[1]);
        const d2 = Math.hypot(x - two[0], y - two[1]);
        const sum = sin(d1 * wave - t * TAU * 5) * exp(-d1 / (w * 0.3)) + sin(d2 * wave - t * TAU * 5) * exp(-d2 / (w * 0.3));
        const v = max(0, sum * 0.95 + 0.1);
        l.dot(x, y, 0.35 + v * mix(1.4, 2.1, e), 0.1 + v * 0.95);
      }
    }
    l.fill();
  },

  // BariaRealm: a cube in four dimensions turning through itself, with the traces of where it was.
  realm(c, w, h, t, e) {
    const l = light(c, 16);
    const size = Math.hypot(w, h) * 0.33;
    const trails = 16;
    for (let k = trails - 1; k >= 0; k--) {
      const a = (t - k * mix(0.0035, 0.007, e)) * TAU;
      const points = [];
      for (let i = 0; i < 16; i++) {
        let [x, y, z, q] = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1];
        [x, q] = [x * cos(a) - q * sin(a), x * sin(a) + q * cos(a)];
        [y, z] = [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];
        const inside = 1.9 / (3 - q);
        [x, y, z] = [x * inside, y * inside, z * inside];
        [x, z] = [x * cos(0.6) - z * sin(0.6), x * sin(0.6) + z * cos(0.6)];
        [y, z] = [y * cos(0.42) - z * sin(0.42), y * sin(0.42) + z * cos(0.42)];
        const near = 4.5 / (4.5 - z);
        points.push([w / 2 + x * size * near * 0.72, h / 2 + y * size * near * 0.72, z]);
      }
      for (let i = 0; i < 16; i++) {
        for (const bit of [1, 2, 4, 8]) {
          if (i & bit) continue;
          const [p, q] = [points[i], points[i | bit]];
          l.line(p[0], p[1], q[0], q[1], (k ? 0.3 * (1 - k / trails) : 0.95) * mix(0.45, 1, smooth(((p[2] + q[2]) / 2 + 1.6) / 3.2)));
        }
      }
    }
    l.stroke(0.8);
  },

  // Projects: a turning globe. Every project is a bright point, tied to the others by arcs that carry light.
  globe(c, w, h, t, e) {
    const l = light(c, 14);
    const size = min(w, h) * 0.38;
    const turn = t * TAU;
    const place = (i, count) => {
      const y = 1 - (2 * (i + 0.5)) / count;
      const r = sqrt(1 - y * y);
      return [r * cos(i * 2.399963), y, r * sin(i * 2.399963)];
    };
    const project = ([x, y, z]) => {
      const [px, pz] = [x * cos(turn) - z * sin(turn), x * sin(turn) + z * cos(turn)];
      const [py, qz] = [y * cos(0.35) - pz * sin(0.35), y * sin(0.35) + pz * cos(0.35)];
      return [w / 2 + px * size, h / 2 + py * size, qz];
    };
    for (let i = 0; i < 700; i++) {
      const [x, y, z] = project(place(i, 700));
      l.dot(x, y, 0.45, 0.06 + 0.2 * smooth((z + 1) / 2));
    }
    l.fill();
    const lines = light(c, 14);
    const nodes = Array.from({ length: 22 }, (_, i) => place(i, 22));
    nodes.forEach((a, i) => {
      for (const step of [3, 8]) {
        const b = nodes[(i + step) % 22];
        let last;
        for (let k = 0; k <= 26; k++) {
          const u = k / 26;
          const p = a.map((v, axis) => v * (1 - u) + b[axis] * u);
          const length = Math.hypot(...p);
          const lift = 1 + 0.34 * sin(u * PI) * (step === 8 ? 1 : 0.6);
          const q = project(p.map((v) => (v / length) * lift));
          const run = exp(-((((u - t * 3 + dice[i * 5 + step] + 10) % 1) + 1) % 1) * 9);
          if (last) lines.line(last[0], last[1], q[0], q[1], (0.05 + 0.2 * smooth((q[2] + 1.3) / 2.6)) + run * mix(0.25, 0.8, e) * smooth((q[2] + 1.3) / 2.6));
          last = q;
        }
      }
    });
    lines.stroke(0.8);
    const bright = light(c);
    for (const node of nodes) {
      const [x, y, z] = project(node);
      bright.dot(x, y, mix(1.2, 2.6, smooth((z + 1) / 2)), 0.25 + 0.75 * smooth((z + 1) / 2));
    }
    bright.fill();
  },

  // Newsletter: a sheet of writing in the wind. The dashes are words; light runs along the lines as if read.
  letter(c, w, h, t, e) {
    const l = light(c, 14);
    const rows = 17;
    const words = 60;
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const near = mix(1, 1.3, v); // The sheet leans away at the top
      const point = (u) => {
        const wave = sin(u * 5.2 - t * TAU * 2 + v * 1.4) * 0.6 + sin(u * 9.5 - t * TAU * 3 - v * 2.1) * 0.25;
        const lift = wave * mix(0.045, 0.085, e) * h * mix(0.6, 1.3, u);
        return [w / 2 + (u - 0.5) * w * 1.04 * near, mix(h * 0.07, h * 0.97, v ** 1.12) + lift, wave];
      };
      let u = 0;
      for (let k = 0; k < words && u < 1; k++) {
        const size = 0.008 + dice[(r * 61 + k * 7) % 4000] * 0.034;
        const end = min(1, u + size);
        const stop = dice[(r * 31) % 4000] < 0.25 ? 0.45 + dice[r * 13] * 0.4 : 1; // Some lines end a paragraph
        if (u > stop) break;
        const [x1, y1, fold] = point(u);
        const [xm, ym] = point((u + end) / 2);
        const [x2, y2] = point(end);
        const read = exp(-((((u + r * 0.31 - t * 3) % 1) + 1) % 1) * 7);
        const a = min(1, (0.16 + 0.2 * v + 0.12 * fold) + read * mix(0.3, 0.8, e));
        l.line(x1, y1, xm, ym, a);
        l.line(xm, ym, x2, y2, a);
        u = end + 0.007;
      }
    }
    l.stroke(1.6);
  },

  // Own the Rails: many tracks run through one narrow point and open again.
  rails(c, w, h, t, e) {
    const l = light(c, 14);
    const tracks = 34;
    for (let k = 0; k < tracks; k++) {
      const s = (k / (tracks - 1)) * 2 - 1;
      let last;
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const v = u * 2 - 1;
        const open = 0.045 + abs(v) ** 1.7 * 0.95;
        const y = h / 2 + s * h * 0.45 * open * cos(v * 1.4 + 0.5 * sin(t * TAU)) + sin(v * 5 + s * 2.2 + t * TAU) * h * 0.05 * (1 - abs(v) * 0.4);
        const run = exp(-((((u - t * 3 + dice[k] + 10) % 1) + 1) % 1) * 8);
        const x = u * w;
        if (last) l.line(last[0], last[1], x, y, (0.1 + 0.14 * (1 - abs(s)) + run * mix(0.35, 0.85, e)) * smooth(min(1, (1 - abs(v)) * 5)));
        last = [x, y];
      }
    }
    l.stroke(0.9);
  },

  // Rebalancer: grains flow between two sides on an endless path, so neither side stays full.
  balance(c, w, h, t, e) {
    const l = light(c);
    const grains = 1500;
    const [sx, sy] = [min(w * 0.4, h * 1.25), h * 0.72];
    for (let i = 0; i < grains; i++) {
      const lap = 1 + (i % 2);
      const a = (dice[i] + t * lap) * TAU;
      const d = 1 + sin(a) ** 2;
      const spread = mix(0.05, 0.075, e) * (0.4 + abs(cos(a)));
      const x = (cos(a) / d) * 1 + bell(i) * spread * 0.9;
      const y = (sin(a) * cos(a)) / d + bell(i + 1999) * spread * 0.8;
      const speed = 0.35 + 0.65 * sin(a) ** 2;
      l.dot(w / 2 + x * sx, h / 2 + y * sy, 0.45 + dice[(i * 3) % 4000] * 0.65, 0.12 + 0.75 * speed * dice[(i * 5) % 4000]);
    }
    l.fill();
  },
};

const SECONDS = { knot: 16, needles: 14, ridges: 12, seeds: 11, pendulum: 18, voices: 9, realm: 13, rails: 10, balance: 14, globe: 20, letter: 15 };
const still = matchMedia("(prefers-reduced-motion: reduce)");

export function startStudies(options = {}) {
  const items = [...document.querySelectorAll("canvas[data-study]")].map((canvas) => {
    const item = { canvas, draw: studies[canvas.dataset.study], loop: SECONDS[canvas.dataset.study], time: 0.18, energy: 0, over: false, visible: false, pointer: null };
    const area = canvas.closest("a, .box") ?? canvas;
    area.addEventListener("pointerenter", () => (item.over = true));
    area.addEventListener("pointerleave", () => ((item.over = false), (item.pointer = null)));
    area.addEventListener("focusin", () => (item.over = true));
    area.addEventListener("focusout", () => (item.over = false));
    // Only a mouse steers the picture. The point glides, so it never jumps.
    canvas.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse") item.goal = { x: event.offsetX, y: event.offsetY };
      item.pointer ??= item.goal && { ...item.goal };
    });
    canvas.addEventListener("pointerleave", () => (item.pointer = item.goal = null));
    return item;
  });

  function paint(item) {
    const { canvas } = item;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return;
    const ratio = min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) [canvas.width, canvas.height] = [Math.round(w * ratio), Math.round(h * ratio)];
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineCap = c.lineJoin = "round";
    item.draw(c, w, h, item.time, smooth(item.energy), options, item.pointer);
  }

  let last = 0;
  let running = false;
  function frame(now) {
    const step = min(0.05, (now - last) / 1000);
    last = now;
    let any = false;
    for (const item of items) {
      if (!item.visible) continue;
      any = true;
      item.energy += ((item.over ? 1 : 0) - item.energy) * min(1, step * 3.5);
      item.time = (item.time + (step / item.loop) * mix(0.16, 1, item.energy)) % 1;
      if (item.pointer && item.goal) for (const k of ["x", "y"]) item.pointer[k] += (item.goal[k] - item.pointer[k]) * min(1, step * 6);
      paint(item);
    }
    running = any && !still.matches && !document.hidden;
    if (running) requestAnimationFrame(frame);
  }
  const wake = () => {
    if (still.matches) items.forEach(paint);
    else if (!running && !document.hidden) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  };
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) items.find((i) => i.canvas === target).visible = isIntersecting;
    wake();
  });
  for (const item of items) {
    paint(item); // The first picture never waits for the animation
    watch.observe(item.canvas);
  }
  // The edge light runs only while it is seen. It joins the backdrop's own clock, so both always show the same colours.
  const backdrop = document.querySelector(".backdrop");
  for (const area of document.querySelectorAll(".box:not(.hero), .tool")) {
    const shine = () => area.classList.add("glow");
    area.addEventListener("pointerenter", shine);
    area.addEventListener("focusin", shine);
    area.addEventListener("transitionend", (event) => {
      if (event.target === area && event.pseudoElement === "::before" && getComputedStyle(area, "::before").opacity === "0") area.classList.remove("glow");
    });
  }
  document.addEventListener("animationstart", (event) => {
    if (event.animationName !== "rainbow" || !event.pseudoElement) return;
    const [clock] = backdrop.getAnimations();
    const edge = event.target.getAnimations({ subtree: true }).find((a) => a.animationName === "rainbow" && a.effect.target === event.target);
    if (clock && edge) edge.startTime = clock.startTime;
  });
  document.addEventListener("visibilitychange", wake);
  addEventListener("resize", () => still.matches && items.forEach(paint));
  return (changes) => Object.assign(options, changes);
}
