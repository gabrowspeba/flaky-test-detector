import { SaxesParser } from "saxes";

export type Outcome = "pass" | "fail" | "skip";
type Test = {
  suite: string[];
  className: string;
  name: string;
  outcome: Outcome;
};

export function parseJUnit(xml: string): Test[] {
  const parser = new SaxesParser();
  const suites: string[] = [];
  const results: Test[] = [];
  const seen = new Set<string>();
  let current: Test | undefined;
  let root = false;
  parser.on("doctype", () => {
    throw Error("DOCTYPE is not supported");
  });
  parser.on("opentag", ({ name, attributes: a }) => {
    if (!root) {
      if (!["testsuites", "testsuite"].includes(name))
        throw Error("Expected JUnit XML");
      root = true;
    }
    if (name === "testsuite") suites.push(a.name ?? "");
    if (name === "testcase") {
      if (current || !suites.length || !a.name?.trim())
        throw Error("Invalid testcase");
      const className = a.classname ?? "";
      const key = JSON.stringify([suites, className, a.name]);
      if (seen.has(key))
        throw Error(
          "Duplicate testcase: " +
            a.name +
            " (split projects or attempts into separate reports)",
        );
      seen.add(key);
      current = {
        suite: [...suites],
        className,
        name: a.name,
        outcome: "pass",
      };
    }
    if (current) {
      if (name === "failure" || name === "error") current.outcome = "fail";
      if (name === "skipped" && current.outcome !== "fail")
        current.outcome = "skip";
      if (/^(flaky|rerun)(Failure|Error)$/.test(name))
        throw Error("Embedded retries unsupported. Use one report per attempt");
    }
  });
  parser.on("closetag", ({ name }) => {
    if (name === "testsuite") suites.pop();
    if (name === "testcase" && current) {
      results.push(current);
      current = undefined;
    }
  });
  parser.write(xml).close();
  if (!results.length) throw Error("No testcases in report");
  return results;
}
