import { runtime } from "../dist/v1/runtime.js";
import { compilePlan, resolveProfile, validateConfig } from "../dist/index.js";
for (const n of [0, 100, 500]) {
  const doc = validateConfig({
    schemaVersion: 1,
    projects: Object.fromEntries(
      Array.from({ length: n }, (_, i) => ["/p" + i, { tone: "polite" }]),
    ),
  });
  const run = runtime({ document: JSON.stringify(doc) });
  if (run().error) throw Error("설정 유효성 실패");
  for (const scenario of ["same", "alternating", "new"]) {
    const samples = [];
    for (let i = 0; i < 2000; i++) {
      const header = {
        id: "s" + i,
        cwd:
          "/p" +
          (scenario === "same" ? 0 : scenario === "alternating" ? i % 2 : i),
      };
      const start = performance.now();
      const { plan } = run(header);
      samples.push(performance.now() - start);
      if (
        i % 50 === 0 &&
        plan.text !== compilePlan(resolveProfile(doc, header)).text
      )
        throw Error("캐시 불일치");
    }
    const p95ms = samples.sort((a, b) => a - b)[1900];
    console.log({ n, scenario, p95ms });
    if (process.env.NK_PERF_GATE === "1" && scenario === "same" && p95ms > 0.01)
      throw Error("반복 계획 조회 지연");
  }
}
import { validator } from "../dist/v1/validation.js";
for (const n of [500, 2000, 10000, 20000]) {
  const d = {
    schemaVersion: 1,
    projects: Object.fromEntries(
      Array.from({ length: 499 }, (_, i) => ["/p" + i, { tone: "polite" }]),
    ),
    sessions: Object.fromEntries(
      Array.from({ length: n / 500 - 1 }, (_, i) => ["s" + i, {}]),
    ),
  };
  const measure = (fn) => {
    const t = performance.now();
    fn();
    return performance.now() - t;
  };
  const v = validator(),
    start = runtime({ document: JSON.stringify(d) });
  const cold = measure(() => start()),
    full = measure(() => v(d));
  const times = [];
  for (let i = 0; i < 15; i++) {
    d.projects["/p0"].tone = i % 2 ? "formal" : "casual";
    times.push(measure(() => v(d)));
  }
  const editMedian = times.sort((a, b) => a - b)[7];
  console.log({ n, cold, full, editMedian });
  if (
    process.env.NK_PERF_GATE === "1" &&
    (full > (n <= 500 ? 40 : n <= 2000 ? 80 : 250) || editMedian > 30)
  )
    throw Error("설정 검증 지연");
}
const diverse = {
  schemaVersion: 1,
  projects: Object.fromEntries(
    Array.from({ length: 499 }, (_, i) => [
      "/p" + i,
      { instructions: [{ id: "x", text: "코드" + i, priority: "preferred" }] },
    ]),
  ),
  sessions: Object.fromEntries(
    Array.from({ length: 39 }, (_, i) => [
      "s" + i,
      { instructions: [{ id: "s", text: "출력" + i, priority: "preferred" }] },
    ]),
  ),
};
const check = validator(),
  start = performance.now();
check(diverse);
console.log({ distinctPreferredFull: performance.now() - start });
diverse.projects["/p1"].tone = "casual";
const t = performance.now();
check(diverse);
console.log({ distinctPreferredEdit: performance.now() - t });
import { impactDetails, impactGroups, impactPage } from "../dist/index.js";
import assert from "node:assert/strict";
const source = validateConfig({
  schemaVersion: 1,
  projects: Object.fromEntries(
    Array.from({ length: 199 }, (_, i) => ["/root/p" + i, { tone: "polite" }]),
  ),
  sessions: Object.fromEntries(
    Array.from({ length: 49 }, (_, i) => ["s" + i, {}]),
  ),
});
for (const [scenario, patch, expected, threshold] of [
  ["global", { defaults: { length: "short" } }, 10000, 250],
  [
    "ancestor",
    { projects: { ...source.projects, "/root": { length: "short" } } },
    10000,
    250,
  ],
  [
    "session",
    { sessions: { ...source.sessions, s0: { length: "short" } } },
    200,
    30,
  ],
]) {
  const target = validateConfig({ ...source, ...patch });
  const results = [],
    first = [];
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    const page = impactPage(impactGroups(source, target), 0, 50);
    first.push(performance.now() - t);
    assert.equal(page.length, 50);
    const start = performance.now();
    const rows = impactDetails(source, target);
    results.push(performance.now() - start);
    assert.equal(rows.length, expected);
  }
  const median = results.sort((a, b) => a - b)[2],
    firstPage = first.sort((a, b) => a - b)[2];
  console.log({ impact: scenario, expected, median, firstPage });
  if (
    process.env.NK_PERF_GATE === "1" &&
    (median > threshold || firstPage > 100)
  )
    throw Error("변경 분석 지연 " + scenario);
}

// Count actual validation work separately from elapsed time. The four loads
// build on one another and each still represents 20,000 legal contexts.
import { validationSteps } from "../dist/v1/validation.js";
import { validationLoad } from "./validation-load.mjs";
const large = validationLoad();
function measureValidation(scenario) {
  const metrics = { groups: 0, checks: 0 };
  const steps = validationSteps(metrics);
  const begin = performance.now();
  for (const _ of steps(large)) {
    /* Drain the same cooperative iterator as the editor. */
  }
  console.log({
    validation: scenario,
    ...metrics,
    ms: performance.now() - begin,
  });
}
measureValidation("unique");
large.instructions = [{ id: "p1", text: "keep", priority: "required" }];
measureValidation("shadow");
large.sessions.s1.instructions = [];
measureValidation("clear");
large.profiles = {
  parent: {
    instructions: [{ id: "s2", text: "always", priority: "required" }],
  },
  team: { use: ["parent"] },
};
large.projects["/p3"].use = ["team"];
measureValidation("nested");
