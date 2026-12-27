import test from "node:test";
import assert from "node:assert/strict";
import { validationLoad } from "../../benchmarks/validation-load.mjs";
import {
  validationSteps,
  validator,
  validateConfig,
} from "../../dist/v1/validation.js";
import { parseConfig } from "../../dist/v1/schema.js";
import { resolveProfile } from "../../dist/v1/profile.js";
import { checkPlan, compilePlan } from "../../dist/v1/planner.js";
import { diagnosticsOf } from "../../dist/v1/diagnostics.js";
import { contexts } from "../../dist/v1/contexts.js";

const preferred = (id) => ({ id, text: "지침 " + id, priority: "preferred" });
const required = (id) => ({ id, text: "가".repeat(60), priority: "required" });
const layer = (id) => ({ instructions: [preferred(id)] });
function fixture() {
  return {
    schemaVersion: 1,
    projects: Object.fromEntries(
      Array.from({ length: 32 }, (_, i) => ["/p" + i, layer("p" + i)]),
    ),
    sessions: { first: layer("s0"), last: layer("s1") },
  };
}
function count(doc) {
  const stats = { groups: 0, checks: 0 };
  for (const _ of validationSteps(stats)(doc)) {
  }
  return stats;
}
test("unique preferred IDs share validation only, with original render text and scope limits", () => {
  const doc = validationLoad();
  assert.deepEqual(count(doc), { groups: 4, checks: 8 });
  const valid = validateConfig({ ...doc, budget: { maxTokens: 600 } });
  for (const i of [0, 1, 38]) {
    const profile = resolveProfile(valid, {
      cwd: "/p" + (400 + i),
      id: "s" + i,
    });
    const plan = compilePlan(profile);
    assert.deepEqual(
      profile.instructions.map((row) => row.id),
      ["p" + (400 + i), "s" + i],
    );
    assert.ok(
      plan.text.includes("표현" + (400 + i)) && plan.text.includes("표현" + i),
    );
    assert.equal(profile.sources["instruction:s" + i], "session:s" + i);
  }
  const beyond = { ...doc, sessions: { ...doc.sessions, extra: {} } };
  assert.throws(
    () => validateConfig(beyond),
    (e) => diagnosticsOf(e)[0].params.max === 20000,
  );
  assert.throws(
    () => [
      ...contexts(valid, {
        ...valid,
        sessions: Object.fromEntries(
          Array.from({ length: 200 }, (_, i) => ["s" + i, {}]),
        ),
      }),
    ],
    (e) => diagnosticsOf(e)[0].params.max === 100000,
  );
});

// Independent traversal with no grouping or proof reuse. Compare the first
// failing header, rule, source path and parameters, not just acceptance.
function exhaustive(input) {
  const doc = parseConfig(input);
  const keys = (axis) => [undefined, ...Object.keys(axis ?? {})];
  for (const cwd of keys(doc.projects))
    for (const agentPreset of keys(doc.tasks))
      for (const id of keys(doc.sessions))
        for (const origin of doc.children === "light"
          ? [undefined, "subagent"]
          : [undefined]) {
          const header = { cwd, agentPreset, id, origin };
          let errors;
          try {
            errors = checkPlan(resolveProfile(doc, header)).diagnostics;
          } catch (e) {
            errors = diagnosticsOf(e);
          }
          if (errors.length)
            return errors.map((d) => ({
              ...d,
              params: {
                ...d.params,
                ...(cwd ? { cwd } : {}),
                ...(agentPreset ? { task: agentPreset } : {}),
                ...(id ? { session: id } : {}),
                ...(origin ? { origin } : {}),
              },
            }));
        }
  return [];
}
function compare(check, doc) {
  const expected = exhaustive(doc);
  if (!expected.length) {
    assert.deepEqual(check(doc), parseConfig(doc));
    return;
  }
  assert.throws(
    () => check(doc),
    (e) => {
      assert.deepEqual(diagnosticsOf(e), expected);
      return true;
    },
  );
}
test("edits that introduce or remove ID collisions match exhaustive validation", () => {
  const check = validator();
  for (const children of ["light", "local", "delegate", "off"]) {
    const d = fixture();
    d.children = children;
    d.budget = { maxTokens: 450 };
    d.profiles = {
      base: { instructions: [required("lock")] },
      team: { use: ["base"] },
    };
    d.tasks = { review: "team" };
    d.projects["/p7/sub"] = { use: ["team"] };
    d.sessions.last = { ...layer("lock"), budget: { maxTokens: 150 } };
    assert.deepEqual(exhaustive(d), []);
    compare(check, d);
    d.sessions.last.instructions = [preferred("fresh")];
    assert.ok(exhaustive(d).length);
    assert.equal(exhaustive(d)[0].params.session, "last");
    compare(check, d);
    d.sessions.last.instructions = [];
    compare(check, d);
    d.sessions.last.instructions = [preferred("fresh")];
    d.sessions.last.inheritance = "replace";
    compare(check, d);
    d.projects["/p30"].instructions = [preferred("x"), preferred("x")];
    compare(check, d);
    d.reset = true;
    compare(check, d);
  }
});
test("a preferred override must not mask a later failure in the same axis", () => {
  const d = fixture();
  d.instructions = [required("p0")];
  d.budget = { maxTokens: 450 };
  for (const p of Object.values(d.projects)) p.budget = { maxTokens: 150 };
  const check = validator();
  assert.equal(exhaustive(d)[0].params.cwd, "/p1");
  compare(check, d);
  d.instructions = [];
  compare(check, d);
  d.defaults = { instructions: [required("p0")] };
  compare(check, d);
  d.defaults = {};
  d.projects["/p30"].instructions = [preferred("same"), required("same")];
  assert.equal(exhaustive(d)[0].code, "duplicateInstruction");
  compare(check, d);
});
test("the scan yields before finishing and cancellation cannot publish validation proofs", () => {
  const steps = validationSteps();
  const doc = fixture();
  const partial = steps(doc);
  assert.equal(partial.next().done, false);
  partial.return();
  doc.sessions.last.instructions = [preferred("x"), preferred("x")];
  assert.throws(
    () => [...steps(doc)],
    (e) => diagnosticsOf(e)[0].code === "duplicateInstruction",
  );
  assert.equal(count({ ...fixture(), children: "delegate" }).groups, 99);
  assert.equal(count({ ...fixture(), reset: true }).groups, 99);
});

test("Equal-cost required instructions share checks without sharing text or masking overflow", () => {
  for (const [costModel, base] of [["flash-v4", 89], ["utf8", 270]]) {
    const doc = validationLoad();
    doc.costModel = costModel;
    doc.budget = { maxTokens: base + 8 };
    for (const axis of [doc.projects, doc.sessions]) {
      for (const [i, layer] of Object.values(axis).entries()) {
        const [row] = layer.instructions;
        row.priority = "required";
        row.text = String(i).padStart(3, "0");
      }
    }
    assert.deepEqual(count(doc), { groups: 4, checks: 8 });
    const check = validator();
    const header = { cwd: "/p498", id: "s38" };
    const plan = compilePlan(resolveProfile(check(doc), header));
    assert.equal(plan.used, base + 8);
    assert.ok(plan.text.endsWith("498\n038"));
    assert.equal(plan.sources["instruction:p498"], "project:/p498");

    const [last] = doc.sessions.s38.instructions;
    last.text = "long";
    assert.throws(() => check(doc), (error) => {
      const [issue] = diagnosticsOf(error);
      assert.equal(issue.code, "budgetRule");
      assert.equal(issue.params.cwd, "/p0");
      assert.equal(issue.params.session, "s38");
      assert.equal(issue.params.needed, base + 9);
      return true;
    });
    last.text = "new";
    assert.ok(compilePlan(resolveProfile(check(doc), header)).text.endsWith("498\nnew"));
  }
});
