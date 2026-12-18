import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { record } from "../dist/history.js";
import { dashboard } from "../dist/dashboard.js";
test("dashboard escapes embedded titles and filters offline", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "panel-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = join(dir, "history.db"),
    file = join(dir, "panel.html");
  record(db, {
    schemaVersion: 1,
    startedAt: new Date().toISOString(),
    tests: ["Checkout </script><script>alert(1)</script>", "Login"].map(
      (name, i) => ({
        id: String(i),
        titlePath: [name],
        outcome: i ? "expected" : "flaky",
        project: i ? "Mobile" : "Desktop",
        attempts: [],
      }),
    ),
  });
  dashboard(db, file);
  assert.ok(!readFileSync(file, "utf8").includes("<script>alert(1)"));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ offline: true });
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(file).href);
    await page.getByText("50.0%").waitFor();
    await page.getByLabel("Flaky only").check();
    assert.equal(await page.locator("tbody tr").count(), 1);
    await page.getByRole("button", { name: /Checkout/ }).click();
    await page.locator("[aria-expanded=true]").waitFor();
    await page.getByLabel("Project").selectOption("Mobile");
    await page.getByText("No tests match this view.").waitFor();
    await page.getByLabel("Flaky only").uncheck();
    await page.getByRole("button", { name: "Login" }).waitFor();
    await page.getByLabel("Search tests").fill("other");
    await page.getByText("No tests match this view.").waitFor();
  } finally {
    await browser.close();
  }
});
