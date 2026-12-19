import { hostVersion } from "../benchmarks/host-schema.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import pkg from "../package.json" with { type: "json" };
import tracked from "../references/upstream-lock.json" with { type: "json" };
const hosts = process.argv.slice(2);
const file = pkg.name + "-" + pkg.version + ".tgz";
const report = {
  version: pkg.version,
  platform: process.platform,
  node: process.version,
  tracked,
  stages: {},
  performanceGate: process.env.NK_PERF_GATE === "1",
  quality: "미검증",
  tokens: "미검증",
};
mkdirSync(".local", { recursive: true });
function save() {
  writeFileSync(
    ".local/verification.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
function stage(name, run) {
  console.log(name);
  report.stages[name] = "진행 중";
  save();
  try {
    const details = run();
    report.stages[name] = { status: "통과", details };
  } catch (e) {
    report.stages[name] = "실패";
    throw e;
  } finally {
    save();
  }
}
const node = (...args) =>
  execFileSync(process.execPath, args, {
    encoding: "utf8",
    maxBuffer: 64000000,
  });
stage("tests-and-hosts", () =>
  node(process.env.npm_execpath, "run", "verify", "--", ...hosts).trim(),
);
report.sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
stage("transitions", () => node("scripts/transitions.mjs").trim());
stage("performance", () => node("benchmarks/performance.mjs").trim());
stage("budget", () => {
  const input = node("benchmarks/combinations.mjs", "--personal");
  const rows = input
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  if (rows.length !== 10368 || rows.some((r) => r.used > r.budget))
    throw Error("비용 한도 초과");
  if (process.env.NK_TOKENIZER) {
    report.tokens = execFileSync(
      process.env.NK_PYTHON || "python3",
      ["benchmarks/token-count.py", process.env.NK_TOKENIZER],
      { input, encoding: "utf8" },
    ).trim();
  }
  return rows.length;
});
for (const host of hosts)
  stage("web-" + hostVersion(host), () =>
    node("scripts/web.mjs", host, file).trim(),
  );
if (process.env.NK_BEFORE || process.env.NK_AFTER)
  stage("quality-regression", () => {
    const result = node(
      "benchmarks/regression.mjs",
      process.env.NK_BEFORE,
      process.env.NK_AFTER,
    );
    report.quality = "원문 및 형식 회귀 검사 완료 · 자연스러움 별도 검토 필요";
    return result.trim();
  });
stage("references", () =>
  node("scripts/check-upstream.mjs", "--strict").trim(),
);
console.log(".local/verification.json", report.sha256);
