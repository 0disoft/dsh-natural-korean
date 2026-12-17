import test from "node:test";
import assert from "node:assert/strict";
import { independent } from "../../benchmarks/datasets/independent.mjs";
import {
  contrast,
  legacyContrast,
} from "../../benchmarks/datasets/contrast.mjs";
import { full, legacyFull } from "../../benchmarks/datasets/full.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { evaluate, regressed } from "../../benchmarks/evaluate.mjs";
import { experiments } from "../../benchmarks/ablation.mjs";
import { nuance } from "../../dist/v1/variants.js";
import {
  compatibleConfig,
  archiveConfig,
  restoreConfig,
  bundleId,
} from "../../dist/index.js";
import { nuanceCosts as costs } from "../../dist/prompt/costs.js";

test("독립 문항과 반례의 분리·고유성 및 과거 평가표 호환", () => {
  assert.equal(independent.length, 150);
  assert.equal(independent.filter((r) => r.split === "holdout").length, 30);
  assert.ok(independent.every((r) => r.id === r.source));
  const combined = [...full, ...contrast];
  for (const field of ["id", "prompt"])
    assert.equal(new Set(combined.map((r) => r[field])).size, 1762);
  for (const dataset of [
    legacyFull,
    legacyContrast,
    legacyFull.filter((r) => r.split === "holdout"),
  ]) {
    const meta = {
      host: "fake",
      provider: "test",
      model: "test",
      dataset: digest(dataset),
      variant: "base",
      prompt: null,
    };
    verifyPair([meta, meta], [dataset[0].id]);
    assert.throws(() => verifyPair([meta, meta], [independent[0].id]));
  }
});
test("범위와 확률, 미검증 상태의 반전과 로그·옵션 변경 검출", () => {
  const rows = contrast.filter((r) => r.forbid);
  assert.equal(rows.length, 40);
  for (const row of rows) {
    const original = row.keep[0],
      before = evaluate(row, original);
    assert.deepEqual(before.missing, []);
    assert.deepEqual(before.contradictions, []);
    const changed = row.forbid.length
      ? original + "\n" + row.forbid[0]
      : row.commandLine
        ? original + " --force"
        : original.slice(1);
    assert.ok(regressed(before, evaluate(row, changed)), row.id);
  }
  const log = rows[0];
  assert.ok(evaluate(log, log.keep[0].replace("\n", " ")).missing.length);
  const cmd = rows.find((r) => r.commandLine);
  for (const change of [
    "sudo " + cmd.keep[0],
    cmd.keep[0] + " ./src",
    cmd.keep[0] + " && echo x",
  ])
    assert.ok(evaluate(cmd, change).missing.length);
});
test("문맥 후보 8개는 한 규칙만 변경하고 기본 비용 이내이며 구버전 변환을 거부", () => {
  const styles = {
    business: "business",
    technical: "technical",
    error: "error",
  };
  const cache = {};
  for (const [id, text] of Object.entries(nuance)) {
    const style = styles[id] ?? "general";
    const cases = (cache[style] ??= experiments(style));
    const trial = cases[id + ":nuance"];
    assert.ok(trial, id);
    assert.ok(costs[text] > 0);
    assert.ok(trial.receipt.used <= cases.all.receipt.used, id);
    const active = (p) => p.receipt.decisions.filter((d) => d.id !== id);
    assert.deepEqual(active(trial), active(cases.all));
    assert.ok(!cases.all.receipt.decisions.some((d) => d.variant === "nuance"));
    assert.throws(() => compatibleConfig(trial.config, 23), /nuance/);
    compatibleConfig(trial.config, 24);
    const saved = archiveConfig(trial.config);
    assert.notEqual(saved.bundleId, bundleId);
    assert.equal(saved.bundleId, trial.receipt.bundleId);
    assert.deepEqual(restoreConfig(saved), trial.config);
  }
});
