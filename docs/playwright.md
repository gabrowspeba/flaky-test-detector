# Native Playwright reporter

Install in a Playwright Test project running Node.js 22 or 24:

```sh
npm install -D https://github.com/gabrowspeba/flaky-test-detector/releases/download/v0.2.0/flaky-test-detector-0.2.0.tgz
```

Add the reporter beside your existing reporters in playwright.config.ts. Set retries to at least one to observe recovery within a run.

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  retries: 1,
  reporter: [
    ['list'],
    ['flaky-test-detector/reporter', {
      outputFile: 'flaky-results/report.json',
      failOnFlaky: false,
      includeErrors: false
    }]
  ]
});
```

Run `npx playwright test` as usual. Supplying a CLI reporter override can replace the configured reporters.

## Try a controlled retry

Save this as tests/recovery.spec.ts in a disposable Playwright project:

```ts
import { test, expect } from '@playwright/test';

test('recovers on retry', ({}, info) => {
  expect(info.retry).toBe(1);
});
```

Expect one candidate with attempts 0 (failed) and 1 (passed). No browser is needed for this demonstration.

## Reading the JSON

- The reporter uses Playwright's own test outcome. Each project and repeat retains its own entry. A test that consistently fails is unexpected, not flaky.
- Each entry includes title path, relative source file, line, project, configured browser name when available, expected status and outcome. Attempts include zero-based retry, duration in milliseconds, worker and parallel indices, status and error count.
- The summary records total tests, flaky candidates, original Playwright status and whether this reporter changed a passing run to failed. Set failOnFlaky to true to enable that gate. An output write error also fails a passing run.
- All options above show their defaults. Paths resolve from the working directory. Each invocation replaces the output file. Use separate paths for concurrent shards.
- Error messages are opt-in and may contain private data. Review test titles, paths and messages before sharing reports. No attachments or console logs are collected.

This JSON describes one run. The JUnit CLI continues to compare XML files across runs using its own manifest. It does not ingest the reporter JSON.
