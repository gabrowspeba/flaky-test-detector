import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseJUnit } from "../dist/junit.js";
import { analyze } from "../dist/analyze.js";
const cli = (...args) =>
  spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8" });
test("isolates revisions and environments", () => {
  const r = analyze("examples/runs.json");
  assert.equal(r.candidates, 1);
  assert.equal(r.groups.length, 3);
  const [g] = r.groups;
  assert.deepEqual(
    [g.commit, g.environment, g.passes, g.failures, g.failureRate],
    ["b2", "windows", 1, 1, 0.5],
  );
  assert.equal(cli("examples/runs.json").status, 0);
  assert.equal(cli("examples/runs.json", "--fail-on-flaky").status, 1);
  assert.equal(cli("missing.json").status, 2);
});
test("nested suites, XML escaping, errors and skips", () => {
  const r = parseJUnit(
    '<testsuites><testsuite name="outer"><testsuite name="inner"><testcase name="x &amp; y"><error/></testcase><testcase name="z"><skipped/></testcase></testsuite></testsuite></testsuites>',
  );
  assert.deepEqual(r[0].suite, ["outer", "inner"]);
  assert.equal(r[0].name, "x & y");
  assert.deepEqual(
    r.map((t) => t.outcome),
    ["fail", "skip"],
  );
});
test("rejects invalid and ambiguous inputs", () => {
  for (const xml of [
    "<testsuite>",
    "<html/>",
    "<!DOCTYPE x><testsuite/>",
    '<testsuite><testcase name="x"/><testcase name="x"/></testsuite>',
    '<testsuite><testcase name="x"><flakyFailure/></testcase></testsuite>',
  ])
    assert.throws(() => parseJUnit(xml));
});
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "flaky-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "runs.json");
  const runs = [1, 2].map((attempt) => ({
    attempt,
    run: "ci",
    report: attempt + ".xml",
    commit: "abc",
    environment: "node",
  }));
  writeFileSync(file, JSON.stringify(runs));
  return { file, dir, runs };
}
test("skip cannot create a candidate and repeated inputs are rejected", (t) => {
  const { dir, file, runs } = setup(t);
  for (const r of runs)
    writeFileSync(
      join(dir, r.report),
      '<testsuite><testcase name="x">' +
        (r.attempt === 1 ? "" : "<skipped/>") +
        "</testcase></testsuite>",
    );
  const result = analyze(file);
  assert.equal(result.candidates, 0);
  assert.equal(result.groups[0].skipped, 1);
  writeFileSync(file, JSON.stringify([runs[0], runs[0]]));
  assert.throws(() => analyze(file), /Duplicate/);
});
test("real Playwright JUnit reports from separate attempts", (t) => {
  const { dir, file, runs } = setup(t);
  for (const r of runs) {
    const p = spawnSync(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "tests/checkout.spec.ts",
        "--reporter=junit",
        "--output",
        join(dir, "output"),
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          OUTCOME: r.attempt === 1 ? "fail" : "pass",
          PLAYWRIGHT_JUNIT_OUTPUT_FILE: join(dir, r.report),
        },
      },
    );
    assert.equal(p.status, r.attempt === 1 ? 1 : 0, p.stderr + p.stdout);
  }
  const out = cli(file, "--json");
  assert.equal(out.status, 0, out.stderr);
  const result = JSON.parse(out.stdout);
  assert.equal(result.candidates, 1);
  assert.deepEqual(
    result.groups[0].evidence.map((e) => e.outcome),
    ["fail", "pass"],
  );
});
