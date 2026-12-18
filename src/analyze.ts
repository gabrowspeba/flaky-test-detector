import { readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseJUnit, type Outcome } from "./junit.js";

type Evidence = {
  run: string;
  attempt: number;
  report: string;
  outcome: Outcome;
};
type Group = {
  suite: string[];
  className: string;
  name: string;
  commit: string;
  environment: string;
  evidence: Evidence[];
};

export function analyze(manifest: string, checkPath?: (path: string) => void) {
  const runs: unknown = JSON.parse(
    readFileSync(manifest, "utf8").replace(/^\uFEFF/, ""),
  );
  if (!Array.isArray(runs) || !runs.length)
    throw Error("Expected a non-empty array of runs");
  const groups = new Map<string, Group>();
  const files = new Set<string>(),
    attempts = new Set<string>();
  for (const item of runs) {
    if (
      !item ||
      !["run", "commit", "environment", "report"].every(
        (k) => typeof item[k] === "string" && item[k].trim(),
      )
    )
      throw Error(
        "Each entry needs run, commit, environment and report strings",
      );
    const { run, commit, environment, report, attempt = 1 } = item;
    if (!Number.isSafeInteger(attempt) || attempt < 1)
      throw Error("Invalid attempt");
    const id = JSON.stringify([run, commit, environment, attempt]);
    const path = realpathSync(resolve(dirname(manifest), report));
    checkPath?.(path);
    if (attempts.has(id) || files.has(path))
      throw Error("Duplicate attempt or report: " + report);
    attempts.add(id);
    files.add(path);
    try {
      for (const { suite, className, name, outcome } of parseJUnit(
        readFileSync(path, "utf8"),
      )) {
        const key = JSON.stringify([
          suite,
          className,
          name,
          commit,
          environment,
        ]);
        const group: Group = groups.get(key) ?? {
          suite,
          className,
          name,
          commit,
          environment,
          evidence: [],
        };
        group.evidence.push({ run, attempt, report, outcome });
        groups.set(key, group);
      }
    } catch (e) {
      throw Error(report + ": " + (e as Error).message);
    }
  }
  const results = Array.from(groups.values(), (g) => {
    const count = (o: Outcome) =>
      g.evidence.filter((e) => e.outcome === o).length;
    const passes = count("pass"),
      failures = count("fail"),
      skipped = count("skip");
    return {
      ...g,
      passes,
      failures,
      skipped,
      failureRate: passes + failures ? failures / (passes + failures) : null,
      candidate: passes > 0 && failures > 0,
    };
  }).sort(
    (a, b) =>
      Number(b.candidate) - Number(a.candidate) ||
      Math.min(b.passes, b.failures) - Math.min(a.passes, a.failures) ||
      b.failures - a.failures,
  );
  return {
    reports: runs.length,
    candidates: results.filter((g) => g.candidate).length,
    groups: results,
  };
}
