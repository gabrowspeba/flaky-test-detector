import type { Observation } from "./dashboard.js";

export function wilson(k: number, n: number) {
  if (!n) return null;
  const z = 1.959963984540054,
    p = k / n,
    d = n + z * z;
  const mid = (k + (z * z) / 2) / d,
    half = (z * Math.sqrt(k * (1 - p) + (z * z) / 4)) / d;
  return { low: k === 0 ? 0 : mid - half, high: k === n ? 1 : mid + half };
}
const windowSize = 10;
function choose(n: number, k: number) {
  if (k < 0 || k > n) return 0;
  let count = 1;
  for (let i = 1; i <= k; i++) count = (count * (n + 1 - i)) / i;
  return count;
}
// Two-sided Fisher test conditional on the total flaky count.
export function fisher(previous: number, recent: number) {
  const total = previous + recent;
  const weight = (k: number) =>
    choose(windowSize, k) * choose(windowSize, total - k);
  const observed = weight(previous);
  let tail = 0;
  for (let i = 0; i <= windowSize; i++)
    if (weight(i) <= observed) tail += weight(i);
  return tail / choose(2 * windowSize, total);
}
function summarize(list: Observation[]) {
  const eligible = list.filter((o) => o.outcome !== "skipped");
  const count = (a: Observation[]) =>
    a.filter((o) => o.outcome === "flaky").length;
  const runs = eligible.length,
    flaky = count(eligible),
    ci95 = wilson(flaky, runs);
  const risk =
    !ci95 || runs < 10
      ? "Insufficient"
      : ci95.low >= 0.1
        ? "High"
        : flaky
          ? "Watch"
          : "Low";
  const previous = count(eligible.slice(-20, -10)),
    recent = count(eligible.slice(-10));
  const comparison =
    runs < 20
      ? null
      : {
          previous,
          recent,
          windowSize,
          deltaPoints: (recent - previous) * 10,
          p: fisher(previous, recent),
          adjustedP: 1,
        };
  return {
    runs,
    flaky,
    rate: runs ? flaky / runs : null,
    ci95,
    risk,
    comparison,
    trend: "Insufficient",
  };
}
export function keyFor(o: Observation) {
  return JSON.stringify([o.id, o.project, o.browser, o.name]);
}
export function statistics(data: Observation[]) {
  const groups = new Map<string, Observation[]>();
  for (const o of data) {
    const key = keyFor(o);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(o);
  }
  const rows = Array.from(groups, ([key, list]) => {
    const { id, project, browser, name } = list[0]!;
    return { key, id, project, browser, name, ...summarize(list) };
  });
  const ranked = rows
    .filter((r) => r.comparison)
    .sort((a, b) => a.comparison!.p - b.comparison!.p);
  let floor = 0;
  ranked.forEach((row, i) => {
    const c = row.comparison!;
    floor = Math.max(floor, Math.min(1, c.p * (ranked.length - i)));
    c.adjustedP = floor;
    row.trend =
      floor > 0.05
        ? "No signal"
        : c.deltaPoints > 0
          ? "Regression"
          : "Improving";
  });
  return rows;
}
