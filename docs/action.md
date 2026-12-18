# GitHub Action

Add this step after Playwright in the same job. The [native reporter](playwright.md) must write its JSON first. A normal Playwright JSON reporter uses a different schema.

```yaml
- name: Analyze retries
  id: flaky
  if: ${{ !cancelled() }}
  uses: gabrowspeba/flaky-test-detector@v0.5.0
  with:
    report: flaky-results/report.json
    fail-on-flaky: 'false'
```

The example shows the defaults. For JUnit, point report at a [manifest](../examples/runs.json). XML paths resolve relative to the manifest. All files must be inside the workspace. Check out the repository or download the reports first. The action runs on Node 24 with bundled dependencies and requires no token or installation step.

| Output | Meaning |
| --- | --- |
| candidates | Playwright flaky outcomes or mixed JUnit groups |
| total | Tests or groups with at least one non-skipped result |
| flaky-rate | Percentage flagged, with two decimals, zero for an empty denominator |

Use `steps.flaky.outputs.candidates` in later expressions. The summary includes up to 20 candidate titles, so keep secrets out of test names. Set fail-on-flaky to 'true' to fail the step after producing outputs when candidates exist. Missing or invalid input fails the step. Keep your test runner's normal exit status to catch persistent failures.

For a reproducible example see [CI](../.github/workflows/ci.yml). Contributors should run `npm run bundle` after changing the action or its dependencies and commit the regenerated file.
