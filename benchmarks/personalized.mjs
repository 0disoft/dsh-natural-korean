import assert from "node:assert/strict";
import {
  validateConfig,
  impactDetails,
  impactGroups,
  impactPage,
} from "../dist/index.js";
import { validator } from "../dist/v1/validation.js";
import { analyze } from "../client/analysis.js";

export function workload(kind) {
  const personal = kind !== "shared";
  const nested = kind === "nested";
  const rows = (count, fn) =>
    Object.fromEntries(Array.from({ length: count }, (_, i) => fn(i)));
  const memo = (id, text) => [{ id, text, priority: "preferred" }];
  return {
    schemaVersion: 1,
    ...(nested
      ? {
          profiles: {
            root: { tone: "polite" },
            middle: { use: ["root"] },
            team: { use: ["middle"] },
          },
        }
      : {}),
    projects: rows(99, (i) => [
      "/p" + i,
      {
        instructions: memo("p", personal ? "P" + i : "P"),
        ...(nested
          ? {
              glossary: [{ term: "Term" + i, translation: "용어" + i }],
              ...(i % 10 === 0 ? { use: ["team"] } : {}),
            }
          : {}),
      },
    ]),
    sessions: rows(49, (i) => [
      "s" + i,
      { instructions: memo("s", personal ? "S" + i : "S") },
    ]),
  };
}
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
function measure(fn) {
  const samples = [];
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    fn(i);
    samples.push(performance.now() - start);
  }
  return median(samples);
}
if (import.meta.main)
  for (const kind of ["shared", "distinct", "nested"]) {
    const raw = workload(kind);
    const a = validateConfig(raw),
      b = validateConfig({ ...raw, defaults: { length: "short" } });
    const fullMs = measure(() =>
      assert.equal(impactDetails(a, b).length, 5000),
    );
    const pageMs = measure(() =>
      assert.equal(impactPage(impactGroups(a, b)).length, 50),
    );
    let editMs;
    if (kind === "nested") {
      const check = validator();
      check(raw);
      editMs = measure((i) => {
        raw.profiles.root.tone = i % 2 ? "polite" : "formal";
        check(raw);
      });
    }
    const start = performance.now();
    let firstUpdateMs;
    const count = await new Promise((resolve, reject) =>
      analyze(a, b, (state) => {
        if (state.warning) reject(Error(state.warning));
        if (state.count) firstUpdateMs ??= performance.now() - start;
        if (state.done) resolve(state.count);
      }),
    );
    assert.equal(count, 5000);
    console.log(
      JSON.stringify({
        kind,
        fullMs,
        pageMs,
        editMs,
        firstUpdateMs,
        scheduledMs: performance.now() - start,
      }),
    );
  }
