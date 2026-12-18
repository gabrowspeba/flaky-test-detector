# Flakiness statistics

Enable [SQLite history](history.md), then run:

```sh
npx flaky-test-detector stats flaky-results/history.db
npx flaky-test-detector dashboard flaky-results/history.db flaky-results/dashboard.html
```

The first command prints JSON. Select a test in the dashboard to see window counts, change in percentage points and adjusted p-value. Sort by Regression to review upward signals first.

## Historical risk

Each group uses test ID, name, project and browser. Each Playwright result counts once regardless of retries. Skips are excluded. The rate is flaky outcomes divided by eligible executions. JSON rates and confidence bounds are fractions. Empty samples return null.

The 95% Wilson score interval describes uncertainty in the historical proportion. Risk labels are triage defaults:

| Label | Rule |
| --- | --- |
| Insufficient | Fewer than 10 eligible executions |
| High | At least 10 and the lower confidence bound is at least 10% |
| Watch | At least 10 with observed flakiness below the High criterion |
| Low | At least 10 with no flaky outcomes |

A consistently failing test may have low flakiness. Review unexpected failures separately. High historical risk can coexist with recent improvement.

## Change detection

Compare the last 10 eligible outcomes with the preceding 10 using a two-sided Fisher exact test. Sum tables with conditional probability at most that of the observed table. Apply Holm adjustment across every eligible comparison in this snapshot before UI filters. At adjusted p ≤ 0.05, an increase is Regression and a decrease is Improving. No signal means the evidence is inconclusive. Below 20 observations, trend is Insufficient.

In the synthetic demo, checkout moves from 0/10 to 8/10, an increase of 80 percentage points. Account email changes in the opposite direction.

Interpret these signals cautiously. Tests assume independent observations within comparable environments. Correlated outages, changes in retry policy or mixing branches may distort inference. Holm adjustment covers one snapshot. Repeated monitoring across time can still produce false alarms. Signals do not identify a causal commit and do not change the GitHub Action gate.
