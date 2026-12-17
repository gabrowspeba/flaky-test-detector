import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
  readFileSync,
  cpSync,
} from "node:fs";
import { join, resolve } from "node:path";

test("Playwright loads the reporter by package name and preserves retries", (t) => {
  const cwd = mkdtempSync(resolve("reporter-fixture-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const pkg = join(cwd, "node_modules", "flaky-test-detector");
  mkdirSync(pkg, { recursive: true });
  cpSync("package.json", join(pkg, "package.json"));
  cpSync("dist", join(pkg, "dist"), { recursive: true });
  writeFileSync(
    join(cwd, "playwright.config.ts"),
    `
 import {defineConfig} from '@playwright/test';
 const strict=process.env.GATE==='1';
 export default defineConfig({
 retries:1, workers:1,
 projects:[{name:'desktop',use:{browserName:'firefox'}}],
 reporter:[['list'],['flaky-test-detector/reporter',strict?{
 outputFile:'artifacts/flaky.json',failOnFlaky:true,includeErrors:true
 }:{}]]
 });
 `,
  );
  writeFileSync(
    join(cwd, "demo.spec.ts"),
    `
 import {test,expect} from '@playwright/test';
 test('stable',()=>{});
 test.skip('ignored',()=>{});
 test('retry',({},info)=>{expect(info.retry,'fixture failure').toBe(1)});
 `,
  );
  for (const gate of [false, true]) {
    const p = spawnSync(
      process.execPath,
      [resolve("node_modules/@playwright/test/cli.js"), "test"],
      {
        cwd,
        encoding: "utf8",
        env: { ...process.env, GATE: gate ? "1" : "0" },
      },
    );
    assert.equal(p.status, gate ? 1 : 0, p.stdout + p.stderr);
    const text = readFileSync(
      join(cwd, gate ? "artifacts/flaky.json" : "flaky-results/report.json"),
      "utf8",
    );
    const data = JSON.parse(text);
    assert.equal(data.candidates, 1);
    assert.equal(data.total, 3);
    assert.equal(data.gateFailed, gate);
    assert.equal(
      data.tests.find((t) => t.title === "ignored").outcome,
      "skipped",
    );
    const flaky = data.tests.find((t) => t.title === "retry");
    assert.equal(flaky.outcome, "flaky");
    assert.equal(flaky.project, "desktop");
    assert.equal(flaky.browserName, "firefox");
    assert.deepEqual(
      flaky.attempts.map((a) => [a.retry, a.status]),
      [
        [0, "failed"],
        [1, "passed"],
      ],
    );
    assert.equal(flaky.attempts[0].errorCount, 1);
    assert.equal(text.includes("fixture failure"), gate);
    assert.ok(
      flaky.attempts.every((a) => a.workerIndex >= 0 && a.durationMs >= 0),
    );
  }
});
