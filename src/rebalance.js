// The rebalancer's maths, without any page code. It replays past daily prices; it cannot trade.
// Every decision uses only prices up to the day before, so nothing is known in advance.

export const TECHNIQUES = ["benefit", "shield", "filter", "strength", "volatility", "ranges", "winners", "half", "pairs", "vote"];
export const daysIn = (years) => Math.round(years * 365.25);
const YEAR = 365;
const WINDOW = 90; // Days used to measure how assets move together
const WEAK_USD = 0.25; // Dollar part while Bitcoin is below its 200-day average
const PAIRS = [["AAVE", "LINK"], ["ETH", "AERO"]];

// Averages, swings and relations for every day. Slow to make, so it is made once and shared by all replays.
export function prepare({ dates, prices }) {
  const symbols = Object.keys(prices);
  const days = dates.length;
  const count = symbols.length;
  const empty = () => Array(days).fill(null);
  const average = {}; // Mean price of 200 days
  const change = {}; // Price change over 90 days
  const steps = {}; // Daily log change
  for (const s of symbols) {
    const p = prices[s];
    const first = p.findIndex((x) => x !== null);
    [average[s], change[s], steps[s]] = [empty(), empty(), empty()];
    let sum = 0;
    for (let d = first; d < days; d++) {
      sum += p[d] - (d - 200 >= first ? p[d - 200] : 0);
      if (d - 199 >= first) average[s][d] = sum / 200;
      if (d - 90 >= first) change[s][d] = p[d] / p[d - 90] - 1;
      if (d > first) steps[s][d] = Math.log(p[d] / p[d - 1]);
    }
  }

  // Is Ethereum swinging less than its own middle value of the last year?
  const swings = steps.ETH.map((_, d) => {
    if (d < 30 || steps.ETH[d - 29] === null) return null;
    const part = steps.ETH.slice(d - 29, d + 1);
    const mean = part.reduce((a, b) => a + b) / 30;
    return part.reduce((a, b) => a + (b - mean) ** 2, 0) / 30;
  });
  const calm = swings.map((x, d) => {
    if (d < YEAR + 30 || x === null) return null;
    const past = swings.slice(d - YEAR, d).filter((v) => v !== null).sort((a, b) => a - b);
    return x < past[Math.floor(past.length / 2)];
  });

  // How far a price pair is from its own 90-day average, in standard deviations.
  const pairs = PAIRS.filter((pair) => pair.every((s) => prices[s])).map(([a, b]) => {
    const ratio = dates.map((_, d) => (prices[a][d] !== null && prices[b][d] !== null ? Math.log(prices[a][d] / prices[b][d]) : null));
    const stretch = ratio.map((x, d) => {
      if (d < WINDOW || ratio[d - WINDOW + 1] === null) return null;
      const part = ratio.slice(d - WINDOW + 1, d + 1);
      const mean = part.reduce((m, v) => m + v) / WINDOW;
      const deviation = Math.sqrt(part.reduce((m, v) => m + (v - mean) ** 2, 0) / WINDOW);
      return deviation ? (x - mean) / deviation : 0;
    });
    return { a, b, stretch };
  });

  // Covariance of daily changes over the window, as one flat table per day.
  const moves = symbols.map((s) => steps[s].map((x) => x ?? 0));
  const sums = new Float64Array(count);
  const products = new Float64Array(count * count);
  const together = dates.map((_, d) => {
    for (let i = 0; i < count; i++) {
      const add = moves[i][d];
      const drop = d >= WINDOW ? moves[i][d - WINDOW] : 0;
      sums[i] += add - drop;
      for (let j = i; j < count; j++) products[i * count + j] += add * moves[j][d] - (d >= WINDOW ? drop * moves[j][d - WINDOW] : 0);
    }
    if (d < WINDOW) return null;
    const table = new Float64Array(count * count);
    for (let i = 0; i < count; i++) for (let j = i; j < count; j++) table[i * count + j] = table[j * count + i] = products[i * count + j] / WINDOW - (sums[i] * sums[j]) / WINDOW ** 2;
    return table;
  });
  return { symbols, average, change, calm, pairs, together };
}

// Compares rebalancing with buy and hold from the same start, for the days "from" to "to" or the last "years" years.
// weights: { BTC: 20, ... } in any unit. on: names from TECHNIQUES. band: percentage points. cost: percent of the amount sold.
// ranges: { BTC: [0.8, 2], ... }, the lowest and highest part of an asset as multiples of its target.
export function replay({ dates, prices, signals, weights, amount, years, band, cost, ranges = {}, on = [], to = dates.length - 1, from = Math.max(0, to - daysIn(years)) }) {
  // An asset takes part only if it already traded on the first day. The others share its part.
  const wanted = Object.keys(weights).filter((s) => weights[s] > 0);
  const used = wanted.filter((s) => prices[s][from] !== null);
  const left = wanted.filter((s) => !used.includes(s));
  const total = used.reduce((sum, s) => sum + weights[s], 0);
  if (!total) return { used, left };
  const use = Object.fromEntries(on.map((name) => [name, true]));
  const base = used.map((s) => weights[s] / total);
  const price = used.map((s) => prices[s]);
  const usd = used.indexOf("USD");
  const hold = base.map((w, i) => (amount * w) / price[i][from]);
  let units = [...hold];
  let paid = 0;
  let trades = 0;
  const path = [];

  const { average, change, calm, pairs, together, symbols } = signals ?? {};
  const place = signals && used.map((s) => symbols.indexOf(s));
  const covariance = (day, i, j) => together[day][place[i] * symbols.length + place[j]];
  // Middle growth per day of a mix if no asset had a trend: the gain that comes from swings alone.
  const growth = (day, mix) => {
    let own = 0;
    let joint = 0;
    for (let i = 0; i < mix.length; i++) {
      own += mix[i] * covariance(day, i, i);
      for (let j = 0; j < mix.length; j++) joint += mix[i] * mix[j] * covariance(day, i, j);
    }
    return (own - joint) / 2;
  };

  // Today's target mix, after the techniques that change it.
  function targets(day, now, weak) {
    let goal = [...base];
    if (use.strength) {
      const ranked = used.map((s, i) => (i === usd ? null : change[s][day]));
      const sorted = ranked.filter((x) => x !== null).sort((a, b) => a - b);
      if (sorted.length >= 6) {
        const low = sorted[Math.floor(sorted.length / 3)];
        const high = sorted[Math.ceil((2 * sorted.length) / 3) - 1];
        const lean = weak ? 0.15 : 0.25;
        const crypto = (mix) => mix.reduce((sum, w, i) => (i === usd ? sum : sum + w), 0);
        const before = crypto(goal);
        goal = goal.map((w, i) => (ranked[i] === null ? w : ranked[i] >= high ? w * (1 + lean) : ranked[i] < low ? w * (1 - lean) : w));
        const scale = before / crypto(goal);
        goal = goal.map((w, i) => (i === usd ? w : w * scale));
      }
    }
    if (use.pairs) {
      for (const { a, b, stretch } of pairs) {
        const [i, j] = [used.indexOf(a), used.indexOf(b)];
        if (i < 0 || j < 0 || stretch[day] === null || Math.abs(stretch[day]) < 2) continue;
        const shift = 0.15 * Math.min(goal[i], goal[j]) * Math.sign(stretch[day]);
        goal[i] -= shift;
        goal[j] += shift;
      }
    }
    if (usd < 0 || used.length === 1) return goal;
    if (use.shield && weak) {
      const dollars = Math.max(goal[usd], WEAK_USD);
      const scale = goal[usd] < 1 ? (1 - dollars) / (1 - goal[usd]) : 1;
      goal = goal.map((w, i) => (i === usd ? dollars : w * scale));
    }
    if (use.filter) {
      // Do not buy an asset that is below its own 200-day average and also behind Bitcoin. Keep the dollars.
      let kept = 0;
      goal = goal.map((w, i) => {
        const s = used[i];
        const falling = average[s][day] !== null && price[i][day] < average[s][day] && change[s][day] < change.BTC[day];
        if (i === usd || !falling || now[i] >= w) return w;
        kept += w - now[i];
        return now[i];
      });
      goal[usd] += kept;
    }
    return goal;
  }

  // Three simple opinions; two must agree.
  function vote(day, weak, changes) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < used.length; i++) {
      for (let j = i + 1; j < used.length; j++) {
        const scale = Math.sqrt(covariance(day, i, i) * covariance(day, j, j));
        if (i === usd || j === usd || !scale) continue;
        sum += covariance(day, i, j) / scale;
        count++;
      }
    }
    const harvester = calm[day] === false; // Prices swing enough
    const protector = !weak || (usd >= 0 && changes[usd] >= 0); // The market is healthy, or dollars grow
    const skeptic = count > 0 && sum / count < 0.7; // The assets do not all move together
    return harvester + protector + skeptic >= 2;
  }

  for (let d = from; d <= to; d++) {
    const values = units.map((u, i) => u * price[i][d]);
    let value = values.reduce((a, b) => a + b, 0);
    if (d > from) {
      const day = d - 1;
      const now = values.map((v) => v / value);
      const weak = Boolean(signals) && average.BTC[day] !== null && prices.BTC[day] < average.BTC[day];
      const goal = signals ? targets(day, now, weak) : base;
      const limit = (use.volatility && calm[day] !== null ? (calm[day] ? 6 : 2.5) : band) / 100;
      const outside = now.some((w, i) => {
        const [low, high] = (use.ranges && ranges[used[i]]) || [-Infinity, Infinity];
        return Math.abs(w - goal[i]) > limit || w < goal[i] * low || w > goal[i] * high;
      });
      if (outside) {
        let changes = goal.map((w, i) => w * value - values[i]);
        if (use.winners) {
          // Sell only half of what grew too large, and share that money among the assets to buy.
          changes = changes.map((c, i) => (c < 0 && i !== usd ? c / 2 : c));
          const sales = changes.reduce((sum, c) => sum + Math.max(0, -c), 0);
          const buys = changes.reduce((sum, c) => sum + Math.max(0, c), 0);
          changes = changes.map((c) => (c > 0 ? (c * sales) / buys : c));
        }
        if (use.half) changes = changes.map((c) => c / 2);
        const sold = changes.reduce((sum, c) => sum + Math.max(0, -c), 0);
        const fee = (sold * cost) / 100;
        let go = sold > 0;
        if (go && use.benefit && together[day]) go = (growth(day, values.map((v, i) => (v + changes[i]) / value)) - growth(day, now)) * YEAR * value > fee;
        if (go && use.vote && together[day]) go = vote(day, weak, changes);
        if (go) {
          units = units.map((u, i) => Math.max(0, u + (changes[i] > 0 ? changes[i] * (1 - cost / 100) : changes[i]) / price[i][d]));
          value -= fee;
          paid += fee;
          trades++;
        }
      }
    }
    path.push([dates[d], value, hold.reduce((sum, u, i) => sum + u * price[i][d], 0)]);
  }

  const [, value, held] = path.at(-1);
  return {
    used, left, path, trades, paid, value, held,
    difference: value / held - 1,
    fall: largestFall(path.map((p) => p[1])),
    heldFall: largestFall(path.map((p) => p[2])),
    mix: used.map((symbol, i) => ({ symbol, target: base[i], part: (units[i] * price[i][to]) / value, tokens: units[i] / hold[i] - 1, change: price[i][to] / price[i][from] - 1 })),
  };
}

// The largest fall from an earlier high, as a share of that high.
export function largestFall(values) {
  let high = 0;
  let fall = 0;
  for (const v of values) {
    high = Math.max(high, v);
    fall = Math.max(fall, 1 - v / high);
  }
  return fall;
}

// The same comparison from many starting days, two weeks apart, to show how much depends on the start.
export function everyStart(options) {
  const length = daysIn(options.years);
  const results = [];
  for (let to = options.dates.length - 1; to - length >= options.first; to -= 14) {
    const { difference } = replay({ ...options, from: to - length, to });
    if (difference !== undefined) results.push(difference);
  }
  results.sort((a, b) => a - b);
  return { count: results.length, better: results.filter((d) => d > 0).length, worst: results[0], middle: results[Math.floor(results.length / 2)], best: results.at(-1) };
}

// Which single asset does the result depend on most? Leaves out each asset in turn.
export function withoutOne(options) {
  const results = replay(options).used
    .filter((symbol) => symbol !== "USD")
    .map((symbol) => ({ symbol, difference: replay({ ...options, weights: { ...options.weights, [symbol]: 0 } }).difference }))
    .filter((r) => r.difference !== undefined);
  return results.length ? results.reduce((a, b) => (b.difference < a.difference ? b : a)) : null;
}
