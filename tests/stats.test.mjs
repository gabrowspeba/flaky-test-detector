import test from "node:test";
import assert from "node:assert/strict";
import { wilson, fisher, statistics } from "../dist/stats.js";
function sample(sequence, id = "x") {
  return [...sequence].map((char) => ({
    id,
    name: id,
    project: "shop",
    browser: "chrome",
    outcome: { s: "skipped", f: "flaky", p: "expected", u: "unexpected" }[char],
  }));
}
test("Wilson boundaries and precision", () => {
  assert.equal(wilson(0, 0), null);
  assert.equal(wilson(10, 10).high, 1);
  assert.equal(wilson(0, 10).low, 0);
  assert.ok(Math.abs(wilson(0, 10).high - 0.2775328) < 1e-6);
  assert.ok(wilson(50, 100).low > wilson(5, 10).low);
});
test("Fisher exact tails are symmetric and bounded", () => {
  assert.equal(fisher(0, 10), 2 / 184756);
  for (let a = 0; a <= 10; a++)
    for (let b = 0; b <= 10; b++) {
      assert.equal(fisher(a, b), fisher(b, a));
      assert.ok(fisher(a, b) > 0 && fisher(a, b) <= 1);
    }
});
test("skips and small samples do not imply stability", () => {
  const [empty, small, low, watch] = statistics([
    ...sample("sss"),
    ...sample("fffffffffssss", "a"),
    ...sample("pppppuuuuu", "b"),
    ...sample("pppppppppf", "c"),
  ]);
  assert.equal(empty.rate, null);
  assert.equal(small.risk, "Insufficient");
  assert.equal(low.risk, "Low");
  assert.equal(watch.risk, "Watch");
  assert.equal(watch.comparison, null);
});
test("latest eligible windows in both directions", () => {
  const series = "ppppppppppssffffffffff";
  const [a, b] = statistics([
    ...sample("ffffff" + series),
    ...sample([...series].reverse().join(""), "other"),
  ]);
  assert.equal(a.trend, "Regression");
  assert.equal(a.comparison.deltaPoints, 100);
  assert.equal(a.risk, "High");
  assert.equal(b.trend, "Improving");
});
test("Holm correction screens marginal evidence", () => {
  const [a, b] = statistics([
    ...sample("p".repeat(15) + "fffff"),
    ...sample("p".repeat(20), "other"),
  ]);
  assert.ok(a.comparison.p < 0.05);
  assert.ok(a.comparison.adjustedP > 0.05);
  assert.equal(a.trend, "No signal");
  assert.equal(b.comparison.adjustedP, 1);
});
