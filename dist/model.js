// The calculator's maths, without any page code. Growth rates are per year; amounts are in US dollars.

// Fast change does not last, so its yearly rate halves each five years.
// Returns how many years of today's full rate have passed after t years.
export const fadedYears = (t) => (5 / Math.LN2) * (1 - 0.5 ** (t / 5));

// Fast growth slows down towards a normal yearly rate (the floor), and never below it. Slower growth stays as it is.
export function growthIndex(rate, floor, t) {
  const normal = Math.log(1 + Math.min(rate, floor) / 100);
  return Math.exp(normal * t + (Math.log(1 + rate / 100) - normal) * fadedYears(t));
}

// One slice is one 20-millionth of a project, about what one bitcoin is of all bitcoins.
export const SLICES = 20e6;

// New tokens arrive at last year's pace until the maximum supply is reached.
export function supplyIndex({ supply, maxSupply, supplyGrowth }, t) {
  const grown = (1 + supplyGrowth / 100) ** t;
  return maxSupply ? Math.min(grown, Math.max(1, maxSupply / supply)) : grown;
}

export const pastRate = ({ price, price5y }) => (price5y ? (price / price5y) ** (1 / 5) - 1 : null);

// Price after t years, as a multiple of today's price.
export function priceMultiple(project, kase, t, { averagePast, yearsToTarget, floor }) {
  if (kase.targets) return (project.target / project.price) ** (Math.min(t, yearsToTarget) / yearsToTarget) * growthIndex(floor, floor, Math.max(0, t - yearsToTarget));
  if (kase.past) return (1 + (pastRate(project) ?? averagePast)) ** fadedYears(t);
  return growthIndex((kase.growth * kase.reach) / 100, floor, t) / supplyIndex(project, t);
}

export function simulate({ projects, kase, start, monthly, years, inflation, floor, today, targetDate }) {
  const known = projects.map(pastRate).filter((r) => r !== null);
  const context = {
    floor,
    averagePast: known.length ? known.reduce((a, b) => a + b, 0) / known.length : -0.15,
    yearsToTarget: (Date.parse(targetDate) - Date.parse(today)) / (365.25 * 86400e3),
  };
  const n = projects.length;
  const tokens = projects.map(() => start / n); // Counted in dollars at today's price
  const path = [[0, start]];
  for (let month = 1; month <= years * 12; month++) {
    const t = month / 12;
    let value = 0;
    projects.forEach((p, i) => {
      const multiple = priceMultiple(p, kase, t, context);
      tokens[i] = tokens[i] * (1 + p.stake / 100) ** (1 / 12) + monthly / n / multiple;
      value += tokens[i] * multiple;
    });
    if (month % 12 === 0) path.push([t, value]);
  }
  const value = path.at(-1)[1];
  return {
    invested: start + monthly * 12 * years,
    value,
    real: value / (1 + inflation / 100) ** years,
    path,
    projects: projects.map((p, i) => {
      const multiple = priceMultiple(p, kase, years, context);
      const marketCap = p.marketCap * multiple * supplyIndex(p, years);
      const slices = (tokens[i] / p.price / (p.supply * supplyIndex(p, years))) * SLICES;
      return { symbol: p.symbol, slices, multiple, price: p.price * multiple, marketCap, incomeNeeded: p.revenue ? (p.revenue * marketCap) / p.marketCap : null };
    }),
  };
}
