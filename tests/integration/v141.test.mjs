import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { full } from "../../benchmarks/datasets/full.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { readReview } from "../../benchmarks/score.mjs";
import { decodeReview } from "../../benchmarks/protocol.mjs";

test("blind evidence follows the reviewed answer across raters and legacy files", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "nk141-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (name, value) =>
    writeFileSync(join(dir, name), JSON.stringify(value));
  const read = (name) => JSON.parse(readFileSync(join(dir, name), "utf8"));
  const id = "ko-206-4";
  for (const variant of ["base", "fluent"]) {
    write(variant, {
      [id]:
        variant === "base" ? "첫 강의는 필수가 아니다." : "첫 강의는 필수다.",
    });
    write(variant + ".meta.json", {
      variant,
      provider: "mock",
      model: "mock",
      host: "mock",
      dataset: digest(full),
      prompt: variant === "base" ? null : digest(variant),
    });
  }
  const run = (script, ...args) =>
    execFileSync(
      process.execPath,
      ["benchmarks/" + script + ".mjs", ...args.map((a) => join(dir, a))],
      { encoding: "utf8" },
    );
  run("blind", "base", "fluent", "r");
  const [row] = read("r/rows.json");
  assert.deepEqual(row.review, { coverage: "unknown", findings: [] });
  const side = read("r/key.json")[id];
  row.vote = "tie";
  const legacy = { ...row };
  delete legacy.review;
  write("r/old", [legacy]);
  row.review = {
    coverage: "full",
    findings: [
      {
        side,
        kind: "reversal",
        relation: "obligation",
        source: "answer",
        quote: "필수가 아니다",
        note: "Inverted requirement",
      },
      {
        side,
        kind: "omission",
        relation: "subject",
        source: "prompt",
        quote: "실습",
        note: "Practice missing",
      },
    ],
  };
  write("r/new", [row]);
  linkSync(join(dir, "r/new"), join(dir, "r/alias"));
  assert.throws(
    () => readReview(join(dir, "r"), ["new", "alias"]),
    /평가 파일 중복/,
  );
  write("r/independent", [row]);
  assert.equal(
    readReview(join(dir, "r"), ["new", "independent"]).raters.length,
    2,
  );
  const { raters } = readReview(join(dir, "r"), ["old", "new"]);
  assert.equal(raters[0][0].review.coverage, "unknown");
  assert.equal(raters[1][0].review.findings[0].side, "first");
  assert.equal(raters[1][0].result, "tie");
  const report = JSON.parse(
    execFileSync(process.execPath, [
      "benchmarks/score.mjs",
      join(dir, "r"),
      "old",
      "new",
    ]),
  );
  assert.equal(report.reviews[1].coverage.full, 1);
  assert.equal(report.reviews[1].findings.first.reversal, 1);
  assert.equal(report.reviews[1].findings.first.omission, 1);
  assert.equal(report.reviews[0].coverage.unknown, 1);
  assert.ok(!JSON.stringify(report).includes("필수가 아니다"));
  row.review.findings[0].side = side === "A" ? "B" : "A";
  write("r/new", [row]);
  assert.throws(
    () => readReview(join(dir, "r"), ["new"]),
    /Unmatched evidence/,
  );
});
test("excerpt notes never count as full and invalid records cannot masquerade as legacy", () => {
  const finding = {
    side: "A",
    source: "answer",
    kind: "style",
    relation: "other",
    quote: "yes",
    note: "Word choice",
  };
  const decode = (review) => decodeReview({ id: "q", A: "yes", review }, "B");
  const review = { coverage: "excerpt", findings: [finding] };
  assert.equal(decode(review).findings[0].side, "second");
  assert.equal(decode(review).coverage, "excerpt");
  for (const bad of [
    null,
    {},
    { ...review, coverage: "all" },
    { ...review, findings: [{ ...finding, quote: " " }] },
    { ...review, findings: [{ ...finding, kind: "mistake" }] },
  ])
    assert.throws(() => decode(bad), /Invalid review/);
});
