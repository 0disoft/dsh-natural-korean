import test from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  migrateConfig,
  previewContext,
  inspect,
  validateConfig,
} from "../../dist/index.js";
import { optional } from "../../dist/rules/registry.js";
import { runtime } from "../../dist/v1/runtime.js";
import { settingsStatus } from "../../client/settings-status.js";
import { dictionaries } from "../../client/dictionary.js";

test("The settings notice distinguishes defaults, saved scopes, drafts and errors", () => {
  const state = (values = {}, extra = {}) =>
    settingsStatus({
      valid: validateConfig(migrateConfig({ schemaVersion: 1, ...values })),
      ...extra,
    });
  assert.equal(state(), "automaticDefaults");
  assert.equal(
    settingsStatus({
      valid: migrateConfig({ tone: "자동", extra: "", rule_grammar: true }),
    }),
    "automaticDefaults",
  );
  for (const patch of [
    { sessions: { s: { tone: "casual" } } },
    { projects: { "/demo": { length: "short" } } },
    { budget: { maxTokens: 500 } },
    { rules: { grammar: "off" } },
    { defaults: { glossary: [{ term: "X" }] } },
    { instructions: [{ id: "a", text: "test" }] },
  ]) {
    assert.equal(state(patch), "savedOn");
  }
  assert.equal(state({ reset: true }), "temporaryDefaults");
  assert.equal(state({ enabled: false, reset: true }), "savedOff");
  assert.equal(state({}, { draft: {} }), "draftOn");
  assert.equal(state({ enabled: false }, { draft: {} }), "draftOff");
  assert.equal(settingsStatus({ issue: [] }), "invalidSaved");
  assert.equal(settingsStatus({ draft: {}, issue: [] }), "invalidDraft");
  assert.equal(settingsStatus({ pending: true, draft: {} }), "checking");
  for (const ui of Object.values(dictionaries)) {
    assert.match(ui.sessionCheck, /\/natural-korean/);
    for (const k of [
      "savedOn",
      "savedOff",
      "temporaryDefaults",
      "automaticDefaults",
      "draftOn",
      "draftOff",
      "invalidSaved",
      "invalidDraft",
      "tokenUsage",
      "byteUsage",
    ])
      assert.ok(ui[k]?.trim());
  }
});

test("Session diagnostics distinguish missing, duplicate and changed sections without disclosing text", async () => {
  let section,
    handler,
    mode = "normal";
  const config = {};
  const ctx = {
    effect: (fn) => fn(),
    inject: (_, fn) => fn(ctx),
    get: () => ({
      register: (def) => {
        handler = def.handler;
      },
    }),
    systemPrompt: {
      getSectionOrder: () => 0,
      section: (s) => {
        section = s;
      },
      assemble({ agent }) {
        if (mode === "missing") return { sections: [] };
        const own = { name: section.name, text: section.text({ agent }) };
        return {
          sections:
            mode === "duplicate"
              ? [own, own]
              : mode === "changed"
                ? [{ ...own, text: "private-content" }]
                : [own],
        };
      },
    },
  };
  apply(ctx, config);
  const agent = { session: { header: {} } };
  const original = section.text({ agent });
  const plan = runtime({})().plan;
  assert.equal(original, plan.text);
  assert.equal(plan.used, 280);
  assert.equal(plan.active.length, 6);
  for (const [kind, pattern] of [
    ["normal", /조립 확인/],
    ["missing", /한국어 지침이 없습니다/],
    ["duplicate", /여러 번/],
    ["changed", /내용이 달라졌습니다/],
  ]) {
    mode = kind;
    const result = await handler({ agent });
    assert.equal(result.kind, "success");
    assert.match(result.text, pattern);
    assert.match(result.text, /실제 전달 확인 불가/);
    assert.doesNotMatch(result.text, /private-content|독자별 결과물/);
    const report = inspect(plan, ctx.systemPrompt.assemble({ agent }));
    assert.equal(report.status, kind === "normal" ? "assembled" : "mismatch");
    assert.equal(report.mismatchReason, kind === "normal" ? undefined : kind);
    assert.equal(report.delivery, "unknown");
  }
  mode = "normal";
  config.document = "{";
  const rejected = await handler({ agent });
  assert.match(rejected.text, /이전 설정 유지.*다시 적용/);
  assert.equal(section.text({ agent }), original);
  config.document = JSON.stringify({ schemaVersion: 1, enabled: false });
  assert.match((await handler({ agent })).text, /꺼짐/);
  // A diagnostic must not commit the disabled candidate to the live runtime.
  config.document = "{";
  assert.equal(section.text({ agent }), original);
  config.document = JSON.stringify({ schemaVersion: 1, enabled: false });
  assert.equal(section.text({ agent }), "");
});

test("The default notice follows effective rule order even at the same cost", () => {
  const baseline = previewContext(migrateConfig({})).plan;
  const all = Object.fromEntries(optional.map((id) => [id, "prefer"]));
  for (const [rules, expected] of [
    [all, "automaticDefaults"],
    [{ grammar: "prefer" }, "automaticDefaults"],
    [{ translationese: "prefer" }, "savedOn"],
    [{ formatting: "prefer" }, "savedOn"],
  ]) {
    const valid = validateConfig({ schemaVersion: 1, rules });
    const { plan } = previewContext(valid);
    assert.equal(plan.used, baseline.used);
    assert.equal(plan.text === baseline.text, expected === "automaticDefaults");
    assert.equal(settingsStatus({ valid, plan }), expected);
    assert.equal(settingsStatus({ valid }), expected);
  }
});
