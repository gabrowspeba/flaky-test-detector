import { appendFileSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { analyze } from "./analyze.js";

function playwright(report: any) {
  if (
    report?.schemaVersion !== 1 ||
    !Array.isArray(report.tests) ||
    report.total !== report.tests.length
  )
    throw Error("Expected detector JSON v1 or a JUnit manifest");
  const names: string[] = [];
  let total = 0;
  for (const t of report.tests) {
    if (
      !Array.isArray(t?.titlePath) ||
      !t.titlePath.every((part: unknown) => typeof part === "string") ||
      !["expected", "unexpected", "skipped", "flaky"].includes(t.outcome)
    )
      throw Error("Invalid Playwright test");
    if (t.outcome !== "skipped") total++;
    if (t.outcome === "flaky") names.push(t.titlePath.join(" / "));
  }
  return { total, names, format: "Playwright" };
}

function run() {
  const root = realpathSync(process.env.GITHUB_WORKSPACE ?? process.cwd());
  function check(path: string) {
    const rel = relative(root, path);
    if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel))
      throw Error("Reports must be inside the workspace");
  }
  const gate = (process.env["INPUT_FAIL-ON-FLAKY"] ?? "false")
    .trim()
    .toLowerCase();
  if (!["true", "false"].includes(gate))
    throw Error("fail-on-flaky must be true or false");
  const file = realpathSync(
    resolve(root, process.env.INPUT_REPORT || "flaky-results/report.json"),
  );
  check(file);
  const report = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const { names, total, format } = Array.isArray(report)
    ? (() => {
        const { groups } = analyze(file, check);
        return {
          names: groups
            .filter((g) => g.candidate)
            .map((g) =>
              [...g.suite, g.className, g.name, g.commit, g.environment].join(
                " / ",
              ),
            ),
          total: groups.filter((g) => g.passes + g.failures > 0).length,
          format: "JUnit",
        };
      })()
    : playwright(report);
  const rate = (total ? (100 * names.length) / total : 0).toFixed(2);
  const status =
    format +
    " · " +
    names.length +
    " candidates / " +
    total +
    " eligible (" +
    rate +
    "%)";
  const lines = names
    .slice(0, 20)
    .map((n) => "- `" + n.replace(/[\x00-\x1f`<>]/g, " ").slice(0, 220) + "`");
  appendFileSync(
    process.env.GITHUB_OUTPUT!,
    "candidates=" +
      names.length +
      "\ntotal=" +
      total +
      "\nflaky-rate=" +
      rate +
      "\n",
  );
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY!,
    [
      "## Flaky Test Detector",
      status,
      "",
      ...lines,
      names.length > 20 ? "Showing the first 20 candidates." : "",
      "",
    ].join("\n"),
  );
  console.log(status);
  if (gate === "true" && names.length) process.exitCode = 1;
}
try {
  run();
} catch (e) {
  console.error(
    "Detector error: " + (e as Error).message.replace(/[\r\n]/g, " "),
  );
  process.exitCode = 2;
}
