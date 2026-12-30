// The rebalancer's maths, without any page code. It replays past weekly prices; it cannot trade.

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

export const weeksIn = (years) => Math.round((years * 365.25) / 7);

// Compares "rebalance when the mix drifts" with "buy and hold" from the same start.
// weights: { BTC: 30, ... } in any unit. band: percentage points. cost: percent of the amount traded.
// It covers the weeks "from" to "to"; without them, the last "years" years.
export function replay({ dates, prices, weights, amount, years, band, cost, to = dates.length - 1, from = Math.max(0, to - weeksIn(years)) }) {
  // An asset takes part only if it already traded on the first day. The others share its part.
  const wanted = Object.keys(weights).filter((s) => weights[s] > 0);
  const used = wanted.filter((s) => prices[s][from] !== null);
  const total = used.reduce((sum, s) => sum + weights[s], 0);
  const left = wanted.filter((s) => !used.includes(s));
  if (!total) return { used, left, from: dates[from] };
  const target = used.map((s) => weights[s] / total);

  const hold = used.map((s, i) => (amount * target[i]) / prices[s][from]);
  const units = [...hold];
  const path = [];
  const trades = [];
  let paid = 0;
  for (let w = from; w <= to; w++) {
    const price = used.map((s) => prices[s][w]);
    let value = units.reduce((sum, u, i) => sum + u * price[i], 0);
    const drift = units.map((u, i) => (u * price[i]) / value - target[i]);
    if (Math.max(...drift.map(Math.abs)) * 100 > band) {
      const sold = drift.reduce((sum, d) => sum + Math.max(0, d), 0) * value; // The same amount is bought again
      const fee = (sold * cost) / 100;
      value -= fee;
      paid += fee;
      units.forEach((_, i) => (units[i] = (value * target[i]) / price[i]));
      trades.push({ date: dates[w], sold });
    }
    path.push([dates[w], value, hold.reduce((sum, u, i) => sum + u * price[i], 0)]);
  }
  const [, value, held] = path.at(-1);
  const last = used.map((s) => prices[s][to]);
  return {
    used, left, from: dates[from], path, trades, paid, value, held,
    difference: value / held - 1,
    fall: largestFall(path.map((p) => p[1])),
    heldFall: largestFall(path.map((p) => p[2])),
    mix: used.map((symbol, i) => ({ symbol, target: target[i], rebalanced: (units[i] * last[i]) / value, held: (hold[i] * last[i]) / held, change: last[i] / prices[symbol][from] - 1 })),
  };
}

// The same comparison from every possible starting week, to show how much depends on the starting day.
export function everyStart(options) {
  const length = weeksIn(options.years);
  const results = [];
  for (let from = 0; from + length < options.dates.length; from++) {
    const { difference } = replay({ ...options, from, to: from + length });
    if (difference !== undefined) results.push(difference);
  }
  results.sort((a, b) => a - b);
  return { count: results.length, better: results.filter((d) => d > 0).length, worst: results[0], middle: results[Math.floor(results.length / 2)], best: results.at(-1) };
}
