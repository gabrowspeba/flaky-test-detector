import { statistics, keyFor } from "./stats.js";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import type { Observation } from "./dashboard.js";
const data: Observation[] = JSON.parse(
  document.getElementById("data")!.textContent!,
);
const css = `
*{box-sizing:border-box}body{margin:0;background:#f4f6fb;color:#142340;font:15px system-ui}main{max-width:1180px;margin:auto;padding:36px 4%}header,section,nav,.legend{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{font-weight:750;letter-spacing:-.4px}header b{background:#4639cb;color:white;padding:7px 10px;border-radius:10px}small,.legend{color:#59667d;font-size:13px}header small{margin-left:auto}h1{font-size:clamp(28px,4vw,40px);letter-spacing:-1.6px;margin:36px 0 20px}article,aside{background:white;border:1px solid #dee3ee;border-radius:14px}article{padding:18px;flex:1;min-width:135px}strong{display:block;font-size:28px;margin-top:8px}article:nth-child(2) strong{color:#ac520b}nav{margin:26px 0 18px}input,select{background:white;border:1px solid #cad2e1;border-radius:8px;padding:11px;font:inherit;color:inherit;max-width:100%}input{flex:1;min-width:150px}aside{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}td,th{padding:16px;border-bottom:1px solid #edf0f7}th{font-size:12px;color:#516078;background:#fafbff}td:first-child{max-width:360px;white-space:normal;overflow-wrap:anywhere}td small{display:block;margin-top:5px}i{display:inline-block;width:7px;height:20px;margin:1px;border-radius:3px;background:#a5afc0;vertical-align:middle}.expected{background:#159c84}.flaky{background:#f59b32}.unexpected{background:#dc4564}.legend{margin:18px 0}.legend i{width:10px;height:10px}p{padding:16px}tr:hover{background:#f7f8ff}button{border:none;background:none;cursor:pointer;color:#473abd;padding:0;font:inherit;font-weight:600;text-align:left}details{max-height:180px;overflow:auto}
`;
const rate = (f: number, n: number) =>
  n ? ((100 * f) / n).toFixed(1) + "%" : "—";
const seconds = (ms: number) => (ms / 1000).toFixed(2) + "s";
const stats = new Map(statistics(data).map((r) => [r.key, r]));
function Panel() {
  const [q, search] = useState(""),
    [project, filter] = useState(""),
    [sort, order] = useState("Flaky rate"),
    [only, toggle] = useState(false),
    [active, open] = useState("");
  const groups = new Map<string, Observation[]>();
  for (const o of data) {
    if (
      (project && project !== o.project) ||
      !o.name.toLowerCase().includes(q.toLowerCase())
    )
      continue;
    const key = keyFor(o);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(o);
  }
  const rows = Array.from(groups, ([key, list]) => {
    const stat = stats.get(key)!;
    const { runs, flaky } = stat;
    const ms = list.reduce((s, o) => s + o.retryMs, 0);
    return {
      key,
      list,
      runs,
      flaky,
      ms,
      stat,
      score:
        sort === "Risk"
          ? runs < 10
            ? -1
            : stat.ci95!.low
          : sort === "Regression"
            ? (stat.trend === "Regression" ? 1000 : 0) +
              (stat.comparison?.deltaPoints ?? -101)
            : sort === "Retry time"
              ? ms
              : sort === "Executions"
                ? runs
                : flaky / (runs || 1),
    };
  })
    .filter((r) => !only || r.flaky)
    .sort((a, b) => b.score - a.score);
  const total = (k: "runs" | "flaky" | "ms") =>
    rows.reduce((s, r) => s + r[k], 0);
  return (
    <>
      <style>{css}</style>
      <header>
        <b>↻</b> Flaky Test Detector <small>PLAYWRIGHT / LOCAL HISTORY</small>
      </header>
      <h1>Test reliability</h1>
      <section>
        {[
          ["Tests", rows.length],
          ["Flaky rate", rate(total("flaky"), total("runs"))],
          ["Executions", total("runs")],
          ["Retry time", seconds(total("ms"))],
        ].map(([label, v]) => (
          <article key={label}>
            <small>{label}</small>
            <strong>{v}</strong>
          </article>
        ))}
      </section>
      <nav>
        <input
          aria-label="Search tests"
          placeholder="Search tests…"
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Project" onChange={(e) => filter(e.target.value)}>
          <option value="">All projects</option>
          {[...new Set(data.map((o) => o.project))].filter(Boolean).map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select aria-label="Sort by" onChange={(e) => order(e.target.value)}>
          {["Flaky rate", "Retry time", "Executions", "Risk", "Regression"].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
        </select>
        <label>
          <input
            style={{ minWidth: 0 }}
            type="checkbox"
            onChange={(e) => toggle(e.target.checked)}
          />{" "}
          Flaky only
        </label>
      </nav>
      <aside>
        <table>
          <thead>
            <tr>
              {[
                "Test / Project",
                "Recent runs →",
                "Risk / Trend",
                "Flaky / Runs",
                "Rate / 95% CI",
                "Retry time",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, list, runs, flaky, ms, stat }) => {
              const o = list[0]!;
              return (
                <tr key={key}>
                  <td>
                    <button
                      aria-expanded={key === active}
                      onClick={() => open(key === active ? "" : key)}
                    >
                      {o.name}
                    </button>
                    <small>
                      {o.project} · {o.browser || "default"}
                    </small>
                    {key === active && (
                      <div>
                        {stat.comparison && (
                          <small>
                            Previous {stat.comparison.previous}/10 → latest{" "}
                            {stat.comparison.recent}/10 ·{" "}
                            {stat.comparison.deltaPoints} pp · adjusted p ={" "}
                            {stat.comparison.adjustedP.toPrecision(3)}
                          </small>
                        )}
                        {list
                          .slice()
                          .reverse()
                          .map((a, i) => (
                            <small key={i}>
                              {a.time} · {a.outcome} · {seconds(a.retryMs)}
                            </small>
                          ))}
                      </div>
                    )}
                  </td>
                  <td>
                    {list.slice(-20).map((a, i) => (
                      <i
                        key={i}
                        className={a.outcome}
                        title={a.time + " " + a.outcome}
                      />
                    ))}
                  </td>
                  <td>
                    <b
                      style={{
                        color:
                          stat.risk === "High"
                            ? "#ad273e"
                            : stat.risk === "Watch"
                              ? "#945309"
                              : "#425471",
                      }}
                    >
                      {stat.risk}
                    </b>
                    <small
                      style={{
                        color:
                          stat.trend === "Regression"
                            ? "#ad273e"
                            : stat.trend === "Improving"
                              ? "#057663"
                              : undefined,
                      }}
                    >
                      {stat.trend === "Insufficient"
                        ? "Need " + (20 - runs) + " more"
                        : stat.trend}
                    </small>
                  </td>
                  <td>
                    {flaky} / {runs}
                  </td>
                  <td>
                    {rate(flaky, runs)}
                    <small>
                      {stat.ci95
                        ? (stat.ci95.low * 100).toFixed(1) +
                          "–" +
                          (stat.ci95.high * 100).toFixed(1) +
                          "%"
                        : "—"}
                    </small>
                  </td>
                  <td>{seconds(ms)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p>No tests match this view.</p>}
      </aside>
      <div className="legend">
        Last 20 per test{" "}
        {["expected", "flaky", "unexpected", "skipped"].map((s) => (
          <span key={s}>
            <i className={s} /> {s}
          </span>
        ))}
      </div>
      <small>
        Select a test for full history. Skipped results are excluded from
        execution counts. Risk uses the 95% Wilson interval. Trends compare the
        last two sets of 10 eligible results.
      </small>
    </>
  );
}
createRoot(document.querySelector("main")!).render(<Panel />);
