import assert from "node:assert/strict";
import test from "node:test";
import { validateConfig, previewContext, receipt } from "../../dist/index.js";
import {
  chooseComparison,
  comparisonBudgets,
} from "../../client/comparison-budget.js";
import { comparisonVariants, precisionOption } from "../../client/precision.js";
import { budgetField } from "../../client/preferences.js";

function checked(doc = {}) {
  const valid = validateConfig({ schemaVersion: 1, ...doc });
  return { valid, ...previewContext(valid) };
}
test("preview shows real losses at 280 and the exact thresholds for all comparison versions", () => {
  const initial = checked({ revision: 12 });
  const before = JSON.stringify(initial);
  const rows = comparisonBudgets(initial);
  const common = ["grammar", "translationese", "formatting"];
  assert.deepEqual(
    rows.map((r) => [r.version, r.used, r.fullBudget, r.status, r.lost]),
    [
      [null, 280, 280, "disabled", []],
      ["1.48", 274, 417, "precisionIncluded", common],
      ["1.49", 272, 415, "precisionIncluded", common],
      ["list", 280, 423, "precisionIncluded", common],
      [
        "subject",
        273,
        464,
        "precisionIncluded",
        ["grammar", "discourse", "translationese", "formatting"],
      ],
      ["combined", 280, 607, "precisionOmitted", []],
    ],
  );
  for (const row of rows) {
    const instructions = chooseComparison([], row.version);
    assert.equal(row.additional, row.fullBudget - 280);
    for (const delta of [-1, 0]) {
      const { plan } = checked({
        instructions,
        budget: { maxTokens: row.fullBudget + delta },
      });
      assert.equal(
        plan.decisions.some((d) => d.reason === "budget"),
        delta < 0,
      );
      if (delta === 0)
        assert.equal(
          plan.text,
          [initial.plan.text, ...instructions.map((i) => i.text)].join("\n"),
        );
    }
  }
  assert.equal(JSON.stringify(initial), before);
});
test("inherited limits and priority glossary omissions agree with actual candidate plans", () => {
  const doc = {
    revision: 7,
    profiles: {
      team: {
        budget: { maxTokens: 350 },
        glossaryPolicy: "priority",
        glossary: Array.from({ length: 8 }, (_, i) => ({
          term: "catalog" + i,
          translation: "카탈로그" + i,
          important: i === 6,
        })),
      },
    },
    defaults: { use: ["team"] },
  };
  const state = checked(doc);
  const original = receipt(state.plan);
  const rows = comparisonBudgets(state);
  assert.equal(rows[0].omitted, 1);
  for (const row of rows) {
    const instructions = chooseComparison([], row.version);
    const draft = { ...doc, instructions };
    const { plan } = checked(draft);
    assert.equal(row.budget, 350);
    assert.equal(row.omitted, 8 - plan.glossaryUsage.included);
    assert.equal(row.used, plan.used);
    if (row.version === "list") {
      assert.equal(row.omitted, 6);
      assert.match(plan.text, /catalog6/);
    }
    const patch = budgetField(draft, row.budget).patch(row.fullBudget);
    assert.deepEqual(patch.defaults.use, ["team"]);
    const fit = checked({ ...draft, ...patch }).plan;
    assert.equal(fit.glossaryUsage.included, 8);
    assert.equal(fit.used, row.fullBudget);
    assert.equal(
      fit.decisions.some((d) => d.reason === "budget"),
      false,
    );
  }
  assert.deepEqual(receipt(state.plan), original);
  assert.equal(doc.defaults.budget, undefined);
});
test("selection changes only the comparison instruction and reports overrides and conflicts", () => {
  const list = precisionOption("roles", []).toggle();
  const next = chooseComparison(list, "subject");
  assert.deepEqual(chooseComparison(next, null), list);
  const rows = comparisonBudgets(checked({ instructions: next }));
  assert.deepEqual(
    rows.filter((r) => r.current).map((r) => r.version),
    ["subject"],
  );
  assert.deepEqual(rows.find((r) => r.current).lost, []);
  assert.equal(chooseComparison(next, "unknown"), next);
  const custom = [{ ...next[1], text: "내 설정" }];
  assert.equal(chooseComparison(custom, "list"), custom);
  assert.deepEqual(comparisonBudgets(checked({ instructions: custom })), []);
  const collision = [
    ...next,
    { ...next[1], id: "duplicate", text: comparisonVariants.list },
  ];
  assert.equal(chooseComparison(collision, "list"), collision);
  assert.ok(
    !comparisonBudgets(checked({ instructions: collision })).some(
      (r) => r.version === "list",
    ),
  );
  const shadowed = checked({ defaults: { instructions: [] } });
  assert.ok(
    comparisonBudgets(shadowed)
      .slice(1)
      .every((r) => r.status === "comparisonOverride"),
  );
  for (const doc of [{ enabled: false }, { reset: true }])
    assert.deepEqual(comparisonBudgets(checked(doc)), []);
});
