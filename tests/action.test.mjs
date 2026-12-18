import { test } from "node:test";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
function invoke(t, file, gate = "false", workspace = process.cwd()) {
  const dir = mkdtempSync(join(tmpdir(), "detector-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "outputs"),
    summary = join(dir, "summary");
  const result = spawnSync(process.execPath, ["action/index.cjs"], {
    encoding: "utf8",
    env: {
      ...process.env,
      GITHUB_WORKSPACE: workspace,
      INPUT_REPORT: file,
      "INPUT_FAIL-ON-FLAKY": gate,
      GITHUB_OUTPUT: output,
      GITHUB_STEP_SUMMARY: summary,
    },
  });
  return { ...result, output, summary };
}
test("JUnit action computes percentage", (t) => {
  const r = invoke(t, "examples/runs.json");
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    readFileSync(r.output, "utf8"),
    /candidates=1\ntotal=3\nflaky-rate=33.33/,
  );
});
test("gate preserves summary and excludes skipped tests", (t) => {
  const r = invoke(t, "examples/playwright.json", "true");
  assert.equal(r.status, 1, r.stderr);
  assert.match(readFileSync(r.summary, "utf8"), /checkout/);
  assert.match(readFileSync(r.output, "utf8"), /total=2\nflaky-rate=50.00/);
});
test("invalid inputs never pass", (t) => {
  for (const f of ["missing.json", "package.json"])
    assert.equal(invoke(t, f).status, 2);
  assert.equal(invoke(t, "examples/runs.json", "bad").status, 2);
  assert.match(
    invoke(t, "../package.json", "false", "examples").stderr,
    /inside the workspace/,
  );
});
