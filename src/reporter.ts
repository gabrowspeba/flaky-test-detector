import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
} from "@playwright/test/reporter";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

export interface ReporterOptions {
  outputFile?: string;
  database?: string;
  failOnFlaky?: boolean;
  includeErrors?: boolean;
}

export default class FlakyReporter implements Reporter {
  private suite?: Suite;
  private root = process.cwd();
  constructor(private options: ReporterOptions = {}) {}
  printsToStdio() {
    return false;
  }
  onBegin(config: FullConfig, suite: Suite) {
    this.root = config.rootDir;
    this.suite = suite;
  }
  async onEnd(result: FullResult) {
    const tests = (this.suite?.allTests() ?? []).map((test) => {
      const project = test.parent.project();
      return {
        id: test.id,
        title: test.title,
        titlePath: test.titlePath().filter(Boolean),
        file: relative(this.root, test.location.file).replaceAll("\\", "/"),
        line: test.location.line,
        project: project?.name ?? "",
        browserName: project?.use.browserName ?? null,
        repeatEachIndex: test.repeatEachIndex,
        expectedStatus: test.expectedStatus,
        outcome: test.outcome(),
        attempts: test.results.map((r) => ({
          retry: r.retry,
          status: r.status,
          durationMs: r.duration,
          workerIndex: r.workerIndex,
          parallelIndex: r.parallelIndex,
          errorCount: r.errors.length,
          ...(this.options.includeErrors
            ? {
                errors: r.errors.map(
                  (e) => e.message ?? e.value ?? "Unknown error",
                ),
              }
            : {}),
        })),
      };
    });
    const candidates = tests.filter((t) => t.outcome === "flaky").length;
    const gateFailed =
      !!this.options.failOnFlaky &&
      candidates > 0 &&
      result.status === "passed";
    const report = {
      schemaVersion: 1,
      startedAt: result.startTime.toISOString(),
      durationMs: result.duration,
      originalStatus: result.status,
      gateFailed,
      total: tests.length,
      candidates,
      tests,
    };
    try {
      const file = resolve(
        this.options.outputFile ?? "flaky-results/report.json",
      );
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify(report, null, 2) + "\n", "utf8");
      if (this.options.database)
        (await import("./history.js")).record(this.options.database, report);
      console.log(
        "[flaky-test-detector] " +
          candidates +
          " flaky / " +
          tests.length +
          " tests -> " +
          relative(process.cwd(), file),
      );
    } catch (e) {
      console.error("[flaky-test-detector] Cannot write report:", e);
      if (result.status === "passed") return { status: "failed" as const };
    }
    if (gateFailed) return { status: "failed" as const };
  }
}
