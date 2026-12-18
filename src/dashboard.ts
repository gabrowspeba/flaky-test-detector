import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
export type Observation = {
  id: string;
  time: string;
  name: string;
  project: string;
  browser: string;
  outcome: string;
  retryMs: number;
};
export function observations(path: string) {
  const db = new DatabaseSync(path, { readOnly: true });

  try {
    return db
      .prepare(
        "SELECT id,time,name,project,browser,outcome,retryMs FROM observations ORDER BY julianday(time),time,run",
      )
      .all() as Observation[];
  } finally {
    db.close();
  }
}
export function dashboard(path: string, target: string) {
  if (!/\.html?$/i.test(target) || resolve(path) === resolve(target))
    throw Error("Choose a separate .html output file");
  const data = observations(path);
  const js = readFileSync(new URL("./panel.js", import.meta.url), "utf8");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flaky Test Detector | Run history</title><body><main></main><script type="application/json" id="data">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
  );
}
