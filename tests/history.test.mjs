import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { record, history } from "../dist/history.js";
test("history deduplicates imports, ignores skips and counts retries", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "history-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = join(dir, "history.db");
  const r = {
    schemaVersion: 1,
    startedAt: new Date().toISOString(),
    tests: [
      {
        id: "a",
        titlePath: ["login"],
        project: "desktop",
        outcome: "flaky",
        attempts: [
          { retry: 0, durationMs: 3 },
          { retry: 1, durationMs: 7 },
        ],
      },
    ],
  };
  record(db, r);
  record(db, r);
  r.tests[0].outcome = "skipped";
  record(db, r);
  const [a] = history(db);
  assert.deepEqual([a.runs, a.flaky, a.retryMs], [1, 1, 7]);
});
