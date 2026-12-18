# Offline React dashboard

Run `npm run demo:dashboard` in the repository to build a synthetic sample at `flaky-results/demo.html`.

![Synthetic example](dashboard.png)

With the [SQLite reporter enabled](history.md), generate a snapshot from your own data:

```sh
npx flaky-test-detector dashboard flaky-results/history.db flaky-results/dashboard.html
```

Open the HTML locally. Search by test name, filter by project, sort by retry time or flaky rate, and click a test to inspect its complete history. The colored bars show the most recent 20 results from oldest to newest.

The rate counts Playwright flaky outcomes divided by non-skipped test executions. The summary follows the filters. Run the command again to refresh the snapshot. The file embeds all test names and results, so share only with authorized readers. No server, CDN or network connection is required.
