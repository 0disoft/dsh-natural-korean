import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  precisionCatalog,
  precisionInstruction,
  precisionOption,
  versionName,
} from "../../client/precision.js";
import { dictionaries } from "../../client/dictionary.js";
import { preparePrecision } from "../../benchmarks/precision.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { validateConfig, previewContext } from "../../dist/index.js";

test("all precision choices round-trip without saving labels, versions or examples", () => {
  for (const [key, { initial, templates }] of Object.entries(
    precisionCatalog,
  )) {
    assert.equal(initial, key === "roles" ? "1.48" : "1.49");
    const empty = precisionOption(key, []);
    assert.equal(empty.selected, false);
    assert.deepEqual(empty.toggle(), [precisionInstruction(key, initial)]);
    assert.throws(
      () => precisionInstruction(key, "missing"),
      /Unknown precision template/,
    );
    for (const [v, entry] of Object.entries(templates)) {
      const selected = precisionOption(key, empty.toggle()).switchVersion(v);
      assert.deepEqual(selected, [
        {
          id: "nk-precision-" + key,
          text: entry.text,
          priority: "preferred",
          delegate: false,
        },
      ]);
      const doc = validateConfig({
        schemaVersion: 1,
        instructions: selected,
        budget: { maxTokens: 1200 },
      });
      const loaded = precisionOption(key, doc.instructions);
      assert.equal(loaded.selected, true);
      assert.equal(loaded.version, empty.versions.length > 1 ? v : null);
      assert.deepEqual(loaded.switchVersion(initial), empty.toggle());
      const { plan } = previewContext(doc);
      assert.ok(entry.example.trim());
      assert.ok(plan.text.includes(entry.text));
      assert.ok(!plan.text.includes(entry.example));
      for (const ui of Object.values(dictionaries)) {
        assert.ok(ui[entry.label]?.trim() && ui.precisionExample?.trim());
        assert.equal(
          versionName((id) => ui[id], key, v),
          ui[entry.label] + " · v" + entry.introduced,
        );
      }
    }
  }
});

test("precision studies retain the ordered arm and plan IDs from v1.51", (t) => {
  const fingerprints = {
    precision:
      "497b2cd748f48ffd03348b9d815bda909cc8f04c5b1e2470e0a91385428f41d7",
    focus: "bd1c8b357b066144ecdc086bd1bda96af9c80dfb2b6e012ed1dc07ccb809a45a",
    ordering:
      "3eba06d12abc122991840383740f1fa9d0b4ef470c40e717931fa98bb06f6aa8",
  };
  for (const [mode, expected] of Object.entries(fingerprints)) {
    const dir = preparePrecision(mode);
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const receipts = JSON.parse(
      readFileSync(join(dir, "receipts.json"), "utf8"),
    );
    const { arms } = JSON.parse(readFileSync(join(dir, "plan.json"), "utf8"));
    assert.equal(
      digest(arms.map(({ id }) => [id, receipts[id].planId])),
      expected,
      mode,
    );
  }
});
