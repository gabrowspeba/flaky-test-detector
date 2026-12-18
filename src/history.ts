import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
type Entry = {
  id: string;
  titlePath: string[];
  project: string;
  browserName: string | null;
  outcome: string;
  attempts: { retry: number; durationMs: number }[];
};
type Report = { schemaVersion: number; startedAt: string; tests: Entry[] };
export function record(path: string, r: Report) {
  if (
    r.schemaVersion !== 1 ||
    !Array.isArray(r.tests) ||
    !Number.isFinite(Date.parse(r.startedAt))
  )
    throw Error("Invalid Playwright detector report");
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS observations(run TEXT, time TEXT, id TEXT, name TEXT, project TEXT, browser TEXT, outcome TEXT, retryMs INTEGER, PRIMARY KEY(run,id)); BEGIN IMMEDIATE",
    );
    const insert = db.prepare(
      "INSERT OR IGNORE INTO observations VALUES(?,?,?,?,?,?,?,?)",
    );
    const run = createHash("sha256").update(JSON.stringify(r)).digest("hex");
    for (const t of r.tests) {
      if (
        !t.id ||
        !["expected", "unexpected", "flaky", "skipped"].includes(t.outcome) ||
        !Array.isArray(t.attempts)
      )
        throw Error("Invalid test");
      const ms = t.attempts.reduce(
        (sum, a) => sum + (a.retry > 0 ? a.durationMs : 0),
        0,
      );
      insert.run(
        run,
        r.startedAt,
        t.id,
        t.titlePath.join(" › "),
        t.project,
        t.browserName ?? "",
        t.outcome,
        ms,
      );
    }
    db.exec("COMMIT");
  } finally {
    db.close();
  }
}
export type Row = {
  id: string;
  name: string;
  project: string;
  browser: string;
  runs: number;
  flaky: number;
  failed: number;
  retryMs: number;
  lastSeen: string;
};
export function history(path: string) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db
      .prepare(
        `SELECT id,name,project,browser,count(*) runs,sum(outcome='flaky') flaky,sum(outcome='unexpected') failed,sum(retryMs) retryMs,max(time) lastSeen FROM observations WHERE outcome!='skipped' GROUP BY id,name,project,browser ORDER BY flaky DESC,retryMs DESC`,
      )
      .all() as Row[];
  } finally {
    db.close();
  }
}
