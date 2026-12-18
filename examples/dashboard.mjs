import { record } from "../dist/history.js";
import { dashboard } from "../dist/dashboard.js";
const db = "flaky-results/sample-v06.db";
for (let n = 0; n < 20; n++) {
  record(db, {
    schemaVersion: 1,
    startedAt: new Date(Date.UTC(2026, 11, n + 1)).toISOString(),
    tests: [
      "Checkout › Confirm payment",
      "Account › Update email",
      "Catalog › Filter products",
      "Session › Refresh token",
      "Cart › Remove item",
      "Orders › Download invoice",
    ].map((name, i) => {
      const flaky =
        i === 0
          ? n >= 12
          : i === 1
            ? n < 8
            : (n + i) % [3, 5, 8, 12, 100, 100][i] === 0;
      return {
        id: String(i),
        titlePath: [name],
        project: i % 2 ? "Mobile" : "Desktop",
        browserName: i % 2 ? "webkit" : "chromium",
        outcome: flaky
          ? "flaky"
          : n === 8
            ? "unexpected"
            : i > 1 && n === 12
              ? "skipped"
              : "expected",
        attempts: flaky ? [{ retry: 1, durationMs: 1200 + i * 700 }] : [],
      };
    }),
  });
}
dashboard(db, "flaky-results/demo.html");
