import test from "node:test";
import assert from "node:assert/strict";
import { settingsWorkload } from "../../benchmarks/settings.mjs";
import { analyze } from "../../client/analysis.js";
import { impactGroups, impactPage, validateConfig } from "../../dist/index.js";
import { validator } from "../../dist/v1/validation.js";

test("shared rule checks preserve distinct glossaries and reject invalid edits", () => {
  const check = validator();
  const draft = settingsWorkload(500, 1);
  const last = draft.projects["/p499"];
  last.glossaryPolicy = "priority";
  const before = check(draft);
  last.glossary[0].translation = "수정";
  const after = check(draft);
  const changes = impactPage(impactGroups(before, after));
  assert.deepEqual(
    changes.map((r) => [r.scope, r.effects.main]),
    [["/p499", "output"]],
  );
  last.glossary.push({ term: "Term499" });
  assert.throws(() => check(draft));
  last.glossary.pop();
  last.budget = { maxTokens: 1 };
  assert.throws(() => check(draft), /budget/);
});

test("publish a full first page before completion without changing scope order", async (t) => {
  const before = validateConfig({ schemaVersion: 1 }),
    after = validateConfig(settingsWorkload(500, 1));
  t.mock.method(performance, "now", () => 0);
  const updates = [];
  const final = await new Promise((resolve) =>
    analyze(before, after, (state) => {
      if (state.done) resolve(state);
      else updates.push(state);
    }),
  );
  assert.equal(updates.length, 1);
  assert.equal(updates[0].count, 50);
  assert.equal(updates[0].groups.length, 50);
  assert.equal(final.count, 501);
  const expected = impactPage(impactGroups(before, after), 0, 501);
  assert.deepEqual(impactPage(updates[0].groups), expected.slice(0, 50));
  const rows = Array.from({ length: 11 }, (_, i) =>
    impactPage(final.groups, i * 50),
  ).flat();
  assert.deepEqual(rows, expected);
  assert.equal(new Set(rows.map((r) => r.scope)).size, 501);
});

test("cancel a grouped first page while replacing the draft", async (t) => {
  const before = validateConfig({ schemaVersion: 1 });
  const after = validateConfig({
    schemaVersion: 1,
    defaults: { length: "short" },
    sessions: Object.fromEntries(
      Array.from({ length: 100 }, (_, i) => ["s" + i, {}]),
    ),
  });
  t.mock.method(performance, "now", () => 0);
  const seen = [];
  await new Promise((resolve) => {
    const cancel = analyze(before, after, (state) => {
      seen.push([state.count, state.done]);
      cancel();
      analyze(before, validateConfig(settingsWorkload(0, 0)), (next) => {
        seen.push([next.count, next.done]);
        resolve();
      });
    });
  });
  assert.deepEqual(seen, [
    [101, false],
    [1, true],
  ]);
});

test("a queued browser task cannot publish after its draft is replaced", async (t) => {
  const queued = [];
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "scheduler");
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "scheduler", descriptor);
    else delete globalThis.scheduler;
  });
  Object.defineProperty(globalThis, "scheduler", {
    configurable: true,
    value: { postTask: (task) => queued.push(task) },
  });
  t.mock.method(performance, "now", () => 0);
  const before = validateConfig({ schemaVersion: 1 });
  const seen = [];
  const first = Promise.withResolvers();
  const cancel = analyze(
    before,
    validateConfig(settingsWorkload(100, 0)),
    (s) => {
      seen.push(s.count);
      first.resolve();
    },
  );
  await first.promise;
  assert.equal(queued.length, 1);
  cancel();
  await new Promise((resolve) => {
    analyze(before, validateConfig(settingsWorkload(0, 1)), (s) => {
      seen.push(s.count);
      resolve();
    });
    queued.shift()();
  });
  assert.deepEqual(seen, [50, 1]);
});
