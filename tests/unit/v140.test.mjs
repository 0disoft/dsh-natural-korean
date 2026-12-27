import test from "node:test";
import assert from "node:assert/strict";
import {
  validateConfig,
  previewContext,
  impactDetails,
  impactGroups,
  impactPage,
  parseConfig,
  resolveProfile,
  compilePlan,
} from "../../dist/index.js";
import { validator, validationSteps } from "../../dist/v1/validation.js";
import { affectedProfiles, contexts } from "../../dist/v1/contexts.js";
import { comparisonLayers } from "../../dist/v1/comparison.js";
import { runtime } from "../../dist/v1/runtime.js";
import { compileText, checkPlan } from "../../dist/v1/planner.js";
import { workload } from "../../benchmarks/personalized.mjs";
const config = (patch = {}) => validateConfig({ schemaVersion: 1, ...patch });
const profiles = {
  leaf: { tone: "polite" },
  branch: { use: ["leaf"] },
  team: { use: ["branch"] },
  other: { length: "short" },
};
test("A transitive edit invalidates exactly the axes that refer to the changed graph", () => {
  const a = config({
    profiles,
    projects: {
      "/a": { use: ["team"] },
      "/a/x": {},
      "/a/y": { inheritance: "replace" },
      "/b": { use: ["other"] },
    },
    tasks: { build: "team", lint: "other" },
    sessions: { chat: { use: ["team"] }, else: {} },
  });
  const b = config({
    ...a,
    profiles: { ...profiles, leaf: { tone: "formal" } },
  });
  assert.deepEqual(
    [...affectedProfiles(a.profiles, b.profiles)],
    ["leaf", "branch", "team"],
  );
  const visited = [...contexts(a, b)].filter(Boolean);
  assert.equal(
    visited.reduce(
      (n, g) =>
        n +
        g.path.members.length *
          g.task.members.length *
          g.session.members.length,
      0,
    ),
    45 - 3 * 2 * 2,
  );
  const changes = impactDetails(a, b);
  assert.equal(changes.length, 33);
  assert.ok(changes.every((r) => r.fields.includes("tone")));
  const unused = config({
    ...a,
    profiles: { ...profiles, idle: { length: "long" } },
  });
  assert.deepEqual(impactDetails(a, unused), []);
});
test("Warm validation catches budget violations in every referencing layer, also after cancellation or deletion", () => {
  for (const patch of [
    { defaults: { use: ["team"] } },
    { projects: { "/p": { use: ["team"] } } },
    { tasks: { job: "team" } },
    { sessions: { chat: { use: ["team"] } } },
  ]) {
    const input = { schemaVersion: 1, profiles, ...patch };
    const invalid = {
      ...input,
      profiles: { ...profiles, leaf: { budget: { maxTokens: 1 } } },
    };
    const check = validator();
    check(input);
    assert.throws(() => check(invalid), /budget:core/);
    assert.deepEqual(check(input), validateConfig(input));
    const removed = structuredClone(input);
    delete removed.profiles.leaf;
    assert.throws(() => check(removed), /leaf/);
    assert.throws(
      () =>
        check({ ...input, profiles: { ...profiles, leaf: { use: ["team"] } } }),
      /순환/,
    );
    const steps = validationSteps();
    [...steps(input)];
    const interrupted = steps(invalid);
    interrupted.next();
    interrupted.return();
    assert.throws(() => [...steps(invalid)], /budget:core/);
  }
});
test("Personalized comparisons preserve exact scope order, output effects, and pagination", () => {
  const d = workload("distinct");
  const a = config(d),
    b = config({ ...d, defaults: { length: "short" } });
  const rows = impactDetails(a, b);
  assert.equal(rows.length, 5000);
  assert.equal(new Set(rows.map((r) => r.scope)).size, 5000);
  assert.deepEqual(
    impactPage(impactGroups(a, b), 2488, 50),
    rows.slice(2488, 2538),
  );
  for (const row of rows)
    assert.deepEqual(row.effects, { main: "output", subagent: "output" });
});
test("Same-price edits, collisions, masking, multiline text and glossary priority use actual rendered output", () => {
  const item = (id, text) => ({ id, text, priority: "preferred" });
  const layer = (text) => ({ instructions: [item("p", text)] });
  for (const value of [
    "beta",
    "same",
    "하나\n둘",
    "핵심과 필요한 조건만 짧게 답하세요.",
    "말투 해요체",
    "🦊",
  ]) {
    const a = config({
      projects: { "/a": layer("same"), "/b": layer("note") },
      sessions: {
        chat: { instructions: [item("s", "same")] },
        mask: { instructions: [] },
      },
      budget: { maxTokens: 170 },
      defaults: { glossary: [{ term: "API" }], glossaryPolicy: "priority" },
    });
    const b = config({
      ...a,
      projects: { ...a.projects, "/a": layer(value) },
      defaults: { ...a.defaults, length: "short" },
    });
    const rows = impactDetails(a, b);
    for (const cwd of [undefined, "/a", "/b"])
      for (const id of [undefined, "chat", "mask"]) {
        const name = [cwd ?? "global", id && "session:" + id]
          .filter(Boolean)
          .join(" · ");
        const row = rows.find((r) => r.scope === name);
        for (const origin of ["main", "subagent"]) {
          const text = (doc) =>
            previewContext(doc, { cwd, id, origin }).plan.text;
          assert.equal(
            row?.effects[origin] === "output",
            text(a) !== text(b),
            name,
          );
        }
      }
  }
});
test("Path reuse respects new more-specific projects, sessions, normalized Windows paths and removals", () => {
  const raw = {
    schemaVersion: 1,
    projects: { "/app": { tone: "formal" }, "C:/dev": { tone: "polite" } },
    sessions: { s: { tone: "casual" } },
  };
  const input = { document: JSON.stringify(raw) },
    run = runtime(input);
  const at = (cwd, id) => run({ cwd, id }).plan;
  assert.equal(at("/app/x"), at("/app/y"));
  assert.notEqual(at("/app/z", "s").text, at("/app/x").text);
  assert.equal(at("c:\\dev\\sub"), at("C:/dev/a/../b"));
  assert.equal(at("/outside/a"), at("/else"));
  input.document = JSON.stringify({
    ...raw,
    projects: { ...raw.projects, "/app/x": { tone: "casual" } },
  });
  assert.notEqual(at("/app/x/t").text, at("/app/y").text);
  input.document = JSON.stringify(raw);
  assert.equal(at("/app/x"), at("/app/y"));
});
test("Validation and rendering share reservations, diagnostics and spans across both pricing models", () => {
  for (const costModel of ["flash-v4", "utf8"])
    for (const maxTokens of [1, 90, 160, 270, 460, 1500]) {
      const p = resolveProfile(
        parseConfig({
          schemaVersion: 1,
          costModel,
          adaptive: true,
          budget: { maxTokens },
          defaults: { style: "review", mode: "detailed" },
          rules: { review: "require" },
        }),
      );
      const plan = compilePlan(p),
        checked = checkPlan(p);
      assert.deepEqual(checked.errors, plan.errors);
      assert.deepEqual(checked.diagnostics, plan.diagnostics ?? []);
      assert.equal(compileText(p), plan.text);
      assert.ok(plan.used <= maxTokens);
      if (!plan.errors.length) {
        assert.ok(
          plan.active.indexOf("technical") < plan.active.indexOf("review"),
        );
        assert.deepEqual(
          plan.spans
            .map((s) => plan.text.slice(s.start, s.start + s.length))
            .sort(),
          plan.text.split("\n").sort(),
        );
      }
    }
});

test("Shared rendered bodies keep source paths, revision and instruction provenance local", () => {
  const initial = config({
    projects: {
      "/p": { tone: "polite" },
      "/q": { tone: "polite" },
      "/r": { tone: "casual" },
    },
  });
  const input = { document: JSON.stringify(initial) },
    run = runtime(input);
  const first = run({ cwd: "/p" }).plan,
    second = run({ cwd: "/q" }).plan;
  assert.equal(first.text, second.text);
  assert.notEqual(first.sources.tone, second.sources.tone);
  assert.deepEqual(second, previewContext(initial, { cwd: "/q" }).plan);
  assert.ok(Object.isFrozen(second) && Object.isFrozen(second.trace));
  assert.notEqual(run({ cwd: "/r" }).plan.text, first.text);
  const edited = config({
    ...initial,
    revision: 2,
    projects: { ...initial.projects, "/q": { tone: "formal" } },
  });
  input.document = JSON.stringify(edited);
  for (const cwd of ["/p", "/q", "/r"])
    assert.deepEqual(run({ cwd }).plan, previewContext(edited, { cwd }).plan);
});

test("Multiline collisions stay literal while unrelated equal-cost lines share comparisons", () => {
  const item = (id, text) => ({ id, text, priority: "preferred" });
  const make = (text) =>
    config({
      budget: { maxTokens: 99 },
      instructions: [item("personal", text)],
      projects: Object.fromEntries(
        ["AB", "CD", "EF"].map((value) => [
          "/" + value,
          { instructions: [item("p", value)] },
        ]),
      ),
    });
  const joined = make("header\nAB");
  const separate = make("header");
  for (const [a, b] of [
    [joined, separate],
    [separate, joined],
  ]) {
    const layers = comparisonLayers(a, b);
    let step = layers.next();
    while (!step.done) step = layers.next();
    const shapes = new Map();
    for (const group of contexts(a, b, step.value)) {
      if (group) shapes.set(group.header.cwd, group.path.shape);
    }
    assert.notEqual(shapes.get("/AB"), shapes.get("/CD"));
    assert.equal(shapes.get("/CD"), shapes.get("/EF"));
    assert.deepEqual(
      impactDetails(a, b).map((r) => [
        r.scope,
        r.effects.main,
        r.effects.subagent,
      ]),
      [
        ["global", "output", "output"],
        ["/AB", "settings", "settings"],
        ["/CD", "output", "output"],
        ["/EF", "output", "output"],
      ],
    );
  }
});

test("Late projects still reuse identical comparison shapes after 1,024 distinct pairs", () => {
  const raw = workload("nested");
  raw.children = "local";
  raw.projects = Object.fromEntries(
    Array.from({ length: 399 }, (_, i) => [
      "/p" + i,
      { glossary: [{ term: "Term" + i }] },
    ]),
  );
  const a = config(raw);
  const b = config({ ...raw, defaults: { length: "short" } });
  let reads = 0;
  // Count profile resolutions through a document field, without timing the host.
  const counted = {
    ...a,
    get enabled() {
      reads++;
      return a.enabled;
    },
  };
  const rows = impactDetails(counted, b);
  assert.equal(rows.length, 20000);
  assert.equal(rows.at(-1).scope, "/p398 · session:s48");
  assert.equal(rows.at(-1).effects.main, "output");
  // Each project needs only the default, two-byte and three-byte session shapes.
  assert.ok(reads < 400 * 4, "Unexpected repeated resolutions: " + reads);
});

test("One live session isolates task instructions across switches, rebinding and removal", () => {
  const input = { document: "" };
  const run = runtime(input);
  const profile = (text) => ({ instructions: [{ id: "task-note", text }] });
  const stage = (revision, tasks) => {
    const doc = config({
      revision,
      children: "local",
      profiles: { audit: profile("AUDIT_ONLY"), draft: profile("DRAFT_ONLY") },
      tasks,
      projects: { "/repo": profile("PROJECT_ONLY") },
      sessions: { shared: { tone: "formal" } },
    });
    input.document = JSON.stringify(doc);
    return (agentPreset, expected, source) => {
      const header = { id: "shared", cwd: "/repo/src", agentPreset };
      const { plan, error } = run(header);
      assert.equal(error, "");
      assert.equal(plan.revision, revision);
      assert.equal(plan.sources.tone, "session:shared");
      assert.equal(plan.sources["instruction:task-note"], source);
      assert.deepEqual(plan.text.match(/(?:AUDIT|DRAFT|PROJECT)_ONLY/g), [expected]);
      assert.deepEqual(plan, previewContext(doc, header).plan);
    };
  };

  const initial = stage(1, { inspect: "audit", write: "draft" });
  initial("inspect", "AUDIT_ONLY", "profile:audit");
  initial("write", "DRAFT_ONLY", "profile:draft");
  initial(undefined, "PROJECT_ONLY", "project:/repo");
  initial("inspect", "AUDIT_ONLY", "profile:audit");

  const edited = stage(2, { inspect: "draft" });
  edited("inspect", "DRAFT_ONLY", "profile:draft");
  edited("write", "PROJECT_ONLY", "project:/repo");
  edited("inspect", "DRAFT_ONLY", "profile:draft");
});
