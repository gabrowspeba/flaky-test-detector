# Local history

Use Node.js 22.13+ or 24. SQLite is built in and may print an experimental warning. Add the database option to the Playwright reporter to persist each run:

```ts
reporter: [['list'], ['flaky-test-detector/reporter', { database: 'flaky-results/history.db' }]]
```

Import saved detector JSON files or print the aggregate:

```sh
npx flaky-test-detector import flaky-results/history.db report1.json report2.json
npx flaky-test-detector history flaky-results/history.db
```

Use a separate database per repository and environment. The database keeps test identities, project, browser, outcome, start time and cumulative retry duration per observation. Identical JSON imports count once. Skips are excluded from metrics. Retry time sums worker durations and can exceed wall time. Keep databases private because titles can contain sensitive data.
