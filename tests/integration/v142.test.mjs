import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { preservation } from "../../benchmarks/datasets/preservation.mjs";
import { candidate, prepare } from "../../benchmarks/preservation.mjs";
import { experiment } from "../../benchmarks/experiment.mjs";
import { verifyPair, reviewRows } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { evaluate } from "../../benchmarks/evaluate.mjs";
import { rules } from "../../dist/rules/registry.js";

test("preservation pairs reverse only clause order and cannot be partially scored", () => {
  const ids = preservation.map((r) => r.id);
  const meta = {
    provider: "mock",
    model: "mock",
    host: "mock",
    dataset: digest(preservation),
    variant: "base",
    prompt: null,
  };
  verifyPair([meta, meta], ids);
  assert.throws(
    () => verifyPair([meta, meta], ids.slice(1)),
    /Incomplete preservation/,
  );
  assert.deepEqual(
    reviewRows(Object.fromEntries(ids.map((id) => [id, true]))),
    preservation,
  );
  const groups = Object.groupBy(preservation, (r) => r.group);
  for (const kind of ["obligation", "exception", "quantity"]) {
    const pairs = Object.values(Object.groupBy(groups[kind], (r) => r.source));
    assert.equal(pairs.length, 6);
    for (const pair of pairs) {
      assert.equal(pair.length, 2);
      const [a, b] = pair;
      const [left, right] = a.constraints.facts;
      assert.equal(
        a.prompt.replace(left + ". " + right, right + ". " + left),
        b.prompt,
      );
      assert.notEqual(a.prompt, b.prompt);
      assert.deepEqual(a.constraints, b.constraints);
      if (kind === "quantity") {
        assert.equal(a.keep.length, 4);
        assert.deepEqual(evaluate(a, a.prompt).missing, []);
        assert.deepEqual(evaluate(b, b.prompt).missing, []);
      }
    }
  }
  for (const kind of ["command", "register", "json"])
    assert.equal(groups[kind].length, 8);
  for (const row of groups.command) {
    const cmd = row.keep[0];
    assert.deepEqual(reviewFormat(row, cmd + "\r\n설명"), []);
    assert.ok(reviewFormat(row, "서문\n" + cmd).length);
  }
  for (const row of groups.json) {
    assert.equal(
      evaluate(row, JSON.stringify({ value: row.keep[0] })).valid,
      true,
    );
    assert.equal(evaluate(row, "{}").valid, false);
  }
});
test("isolated required wording keeps both minimum budgets and all other selected text", async (t) => {
  const dir = await prepare();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const plan = JSON.parse(readFileSync(join(dir, "plan.json"), "utf8"));
  assert.equal(plan.maxCalls, 120);
  assert.equal(plan.emptyRetries, 0);
  assert.throws(
    () => experiment("", { ...plan, limit: 59 }, dir),
    /Incomplete preservation/,
  );
  const [before, after] = await Promise.all(
    plan.arms.map((a) => import(pathToFileURL(a.entry))),
  );
  assert.match(candidate, /요약도 대상별 필수·선택·예외/);
  assert.match(candidate, /부정·조건·증감·비교 방향/);
  for (const [costModel, maxTokens] of [
    ["flash-v4", 89],
    ["utf8", 270],
  ]) {
    for (const adaptive of [false, true]) {
      const doc = {
        schemaVersion: 1,
        children: "local",
        costModel,
        adaptive,
        budget: { maxTokens },
      };
      for (const api of [before, after]) {
        assert.throws(
          () =>
            api.validateConfig({
              ...doc,
              budget: { maxTokens: maxTokens - 1 },
            }),
          /budget:preservation/,
        );
      }
      const [a, b] = [before, after].map(
        (api) => api.previewContext(api.validateConfig(doc)).plan,
      );
      assert.equal(a.used, maxTokens);
      assert.equal(b.used, maxTokens);
      assert.deepEqual(a.decisions, b.decisions);
      assert.equal(a.text.replace(rules.preservation, candidate), b.text);
      assert.notEqual(before.receipt(a).bundleId, after.receipt(b).bundleId);
      assert.throws(() =>
        after.replay(after.validateConfig(doc), {}, before.receipt(a)),
      );
    }
  }
});
