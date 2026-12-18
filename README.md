# Flaky Test Detector

[![CI](https://github.com/gabrowspeba/flaky-test-detector/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrowspeba/flaky-test-detector/actions/workflows/ci.yml)

Capture retries directly with the [native Playwright reporter](docs/playwright.md) or compare JUnit XML reports from repeated Playwright runs. Find tests that pass and fail on the same commit in the same environment, then trace each observation back to its report.

## [GitHub Action](docs/action.md)

Add a job summary for Playwright or JUnit reports and optionally fail CI on flaky tests.

## [React dashboard](docs/dashboard.md)

![Offline dashboard with sample data](docs/dashboard.png)

## Try the JUnit CLI locally

Use Node.js 22.13+ or 24. The dashboard integration test uses installed Google Chrome in headless mode.

```sh
git clone https://github.com/gabrowspeba/flaky-test-detector.git
cd flaky-test-detector
npm ci
npm test
npm run demo
```

The [sample manifest](examples/runs.json) includes six synthetic reports.

```text
6 reports | 3 groups | 1 flaky candidate
shop > checkout.spec.ts > checkout [b2 / windows]
  1 pass, 1 fail, 0 skipped
  5 #1 pass run-5.xml
  6 #1 fail run-6.xml
```

| Commit | Environment | Checkout outcomes | Interpretation |
| --- | --- | --- | --- |
| a1 | linux | pass, pass | Consistent passes |
| b2 | linux | fail, fail | Investigate a possible regression |
| b2 | windows | pass, fail | Flaky candidate |

Try replacing the failure in run-6.xml with `<skipped/>`. The candidate disappears.

## Use your own JUnit reports

Run the same Playwright project twice with retries disabled. Save both reports even if a test fails. Example for PowerShell in your Playwright project:

```powershell
$env:PLAYWRIGHT_JUNIT_OUTPUT_FILE = 'first.xml'
npx playwright test --reporter=junit --retries=0
$env:PLAYWRIGHT_JUNIT_OUTPUT_FILE = 'second.xml'
npx playwright test --reporter=junit --retries=0
Remove-Item Env:PLAYWRIGHT_JUNIT_OUTPUT_FILE
```

Create runs.json beside the reports. Replace the sample commit and environment with the actual SHA and a label covering OS, browser, runtime and configuration. Separate projects into different reports.

```json
[
  {"run":"101","commit":"abc123","environment":"linux-chromium","report":"first.xml"},
  {"run":"102","commit":"abc123","environment":"linux-chromium","report":"second.xml"}
]
```

From the built detector checkout:

```sh
node dist/cli.js path/to/runs.json
node dist/cli.js path/to/runs.json --json
node dist/cli.js path/to/runs.json --fail-on-flaky
```

Exit codes: **0** successful analysis, **1** candidates detected with the optional gate, **2** input or usage error. JSON includes every group and its evidence. Only process trusted local manifests.

## Design and limits

- [Architecture and detection rules](docs/architecture.md)
- [End-to-end test with actual Playwright reports](tests/detector.test.mjs)
- [CI on Node 22 and 24](.github/workflows/ci.yml)

A mixed outcome is a lead for investigation. Changes in test data or external services can produce the same pattern. This CLI cannot recover retries hidden by a reporter or prove a root cause.
See [SQLite history](docs/history.md) for multi-run analysis.

## [Statistical analysis](docs/statistics.md)

Inspect Wilson intervals, compare recent execution windows and prioritize regressions in the offline dashboard.
