#!/usr/bin/env node
import { parseArgs } from "node:util";
import { analyze } from "./analyze.js";
const usage =
  "Usage: flaky-test-detector <runs.json> [--json] [--fail-on-flaky]\n  dashboard [database] [output.html]\n  stats [database]\n  history [database]\n  import <database> <reports...>";
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      "fail-on-flaky": { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(usage);
  } else {
    const [file] = positionals;
    if (file === "stats") {
      const { statistics } = await import("./stats.js");
      const { observations } = await import("./dashboard.js");
      const rows = statistics(
        observations(positionals[1] ?? "flaky-results/history.db"),
      );
      console.log(
        JSON.stringify(
          rows.map(({ key, ...row }) => row),
          null,
          2,
        ),
      );
    } else if (file === "dashboard") {
      const output = positionals[2] ?? "flaky-results/dashboard.html";
      (await import("./dashboard.js")).dashboard(
        positionals[1] ?? "flaky-results/history.db",
        output,
      );
      console.log(output);
    } else if (file === "history" || file === "import") {
      const { history, record } = await import("./history.js");
      const db = positionals[1] ?? "flaky-results/history.db";
      if (file === "import") {
        if (!positionals[2]) throw Error("import <database> <report.json>");
        for (const path of positionals.slice(2))
          record(
            db,
            JSON.parse((await import("node:fs")).readFileSync(path, "utf8")),
          );
      }
      console.log(JSON.stringify(history(db), null, 2));
    } else {
      if (!file || positionals.length !== 1) throw Error(usage);
      const result = analyze(file);
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(
          result.reports +
            " reports | " +
            result.groups.length +
            " groups | " +
            result.candidates +
            " flaky candidate" +
            (result.candidates === 1 ? "" : "s"),
        );
        for (const g of result.groups.filter((g) => g.candidate)) {
          console.log(
            [...g.suite, g.className, g.name].filter(Boolean).join(" > ") +
              " [" +
              g.commit +
              " / " +
              g.environment +
              "]",
          );
          console.log(
            "  " +
              g.passes +
              " pass, " +
              g.failures +
              " fail, " +
              g.skipped +
              " skipped",
          );
          for (const e of g.evidence)
            console.log(
              "  " +
                e.run +
                " #" +
                e.attempt +
                " " +
                e.outcome +
                " " +
                e.report,
            );
        }
      }
      if (result.candidates && values["fail-on-flaky"]) process.exitCode = 1;
    }
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 2;
}
