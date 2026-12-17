import test from "node:test";
import assert from "node:assert/strict";
import {
  validateConfig,
  resolveProfile,
  compilePlan,
  receipt,
  replay,
  impact,
} from "../../dist/index.js";
const doc = (opts = {}) => validateConfig({ schemaVersion: 1, ...opts });
const plan = (d, h) => compilePlan(resolveProfile(d, h));
test("실행 기록은 모든 필드를 검증한다", () => {
  const d = doc(),
    r = receipt(plan(d));
  for (const patch of [{ used: 9999 }, { decisions: [] }, { unexpected: true }])
    assert.throws(() => replay(d, {}, { ...r, ...patch }));
});
test("세션과 작업 변경 및 자식 예산을 추적한다", () => {
  const next = doc({
    sessions: { a: { tone: "formal" } },
    profiles: { p: { style: "technical" } },
    tasks: { review: "p" },
    children: "delegate",
    childBudget: 99,
  });
  const changes = impact(doc({ children: "delegate" }), next);
  assert.ok(
    changes.some(
      (c) => c.scope.includes("session:a") && c.fields.includes("tone"),
    ),
  );
  assert.ok(
    changes.some(
      (c) => c.scope.includes("task:review") && c.fields.includes("style"),
    ),
  );
  assert.deepEqual(changes[0].origins, ["subagent"]);
});
test("명시한 선호와 선행 규칙 우선", () => {
  const d = doc({
    budget: { maxTokens: 252 },
    rules: { formatting: "prefer" },
    instructions: [{ id: "mine", text: "짧게", priority: "preferred" }],
  });
  assert.ok(plan(d).active.includes("formatting"));
  assert.match(plan(d).text, /짧게/);
  const a = plan(
    doc({ defaults: { style: "review" }, rules: { review: "prefer" } }),
  ).active;
  assert.ok(a.indexOf("technical") < a.indexOf("review"));
});
import { validateGraph } from "../../dist/rules/graph.js";
import { compatibleConfig } from "../../dist/index.js";
test("규칙 그래프와 두 자리 버전 검사", () => {
  for (const a of [
    { requires: ["x"] },
    { requires: ["a"] },
    { conflicts: ["tone"] },
  ])
    assert.throws(() => validateGraph({ a }));
  assert.deepEqual(compatibleConfig(doc(), 10), doc());
});
import { validator } from "../../dist/v1/validation.js";
test("증분 검증에서 상위 프로젝트와 간접 프로필 변경을 누락하지 않는다", () => {
  const v = validator(),
    d = {
      schemaVersion: 1,
      profiles: { a: { use: ["b"] }, b: {} },
      projects: { "/p": { use: ["a"] }, "/p/sub": { style: "technical" } },
      sessions: { s: {}, t: {} },
    };
  assert.deepEqual(v(d), doc(d));
  d.profiles.b.budget = { maxTokens: 1 };
  assert.throws(() => v(d));
  delete d.profiles.b.budget;
  d.projects["/p"].budget = { maxTokens: 1 };
  assert.throws(() => v(d));
  delete d.projects["/p"].budget;
  d.sessions.s.budget = { maxTokens: 1 };
  assert.throws(() => v(d));
});
import { contrast } from "../../benchmarks/datasets/contrast.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
test("한국어 반례와 검토 전용 문구는 기본 출력과 분리", () => {
  const d = doc({
    adaptive: true,
    defaults: { mode: "detailed" },
    experiment: {
      model: "deepseek-flash",
      dataset: digest(contrast),
      variants: { translationese: "contextual" },
    },
  });
  assert.match(plan(d).text, /확실성/);
  assert.doesNotMatch(plan(doc()).text, /확실성/);
  assert.throws(() => compatibleConfig(d, 13));
  const m = {
    host: "v",
    provider: "p",
    model: "x",
    variant: "base",
    prompt: null,
    dataset: digest(contrast),
  };
  verifyPair(
    [m, m],
    contrast.map((x) => x.id),
  );
});
import { lightSamples } from "../../dist/v1/light.js";
import { lightCosts } from "../../dist/v1/light-costs.js";
import { modelCost } from "../../dist/index.js";
test("경량 조합 864건 실측표와 미지원 모델의 비용 기준", () => {
  assert.equal(lightCosts.length, 864);
  assert.ok(
    lightSamples().every(
      ({ text, index }, i) => index === i && (!text || lightCosts[i] > 0),
    ),
  );
  assert.equal(modelCost("other"), "utf8");
  assert.match(
    plan(doc({ instructions: [{ id: "a", text: "한글" }] })).costBasis,
    /추정/,
  );
});
test("선호 지침 검증을 공유해도 원문은 범위별로 유지", () => {
  const v = validator(),
    d = {
      schemaVersion: 1,
      projects: {
        "/a": {
          instructions: [{ id: "x", text: "첫째", priority: "preferred" }],
        },
        "/b": {
          instructions: [{ id: "x", text: "둘째", priority: "preferred" }],
        },
      },
    };
  assert.match(plan(v(d), { cwd: "/a" }).text, /첫째/);
  assert.match(plan(v(d), { cwd: "/b" }).text, /둘째/);
  d.projects["/a"].instructions = [{ id: "x", text: "긴 지침".repeat(50) }];
  assert.throws(() => v(d));
});
import { delegation } from "../../dist/v1/delegate.js";
test("위임은 최근 읽은 부모를 보존하고 자기 참조와 충돌을 진단", () => {
  const cache = delegation(2),
    p = resolveProfile(
      doc({ children: "delegate", rules: { grammar: "require" } }),
    );
  const remember = (id) => cache.remember(p, { id, cwd: "/p" });
  const get = (parentSession, profile = p) =>
    cache.resolve(profile, {
      id: "child",
      parentSession,
      cwd: "/p",
      origin: "subagent",
    });
  remember("a");
  remember("b");
  assert.equal(get("a").notice, "");
  remember("c");
  assert.ok(get("b").notice);
  assert.ok(get("child").notice);
  assert.match(
    get("a", resolveProfile(doc({ rules: { grammar: "off" } }))).notice,
    /grammar/,
  );
  assert.deepEqual(get("a").chosen.trace["rule:grammar"], ["global", "parent"]);
});
import { sharePreview, checkArchive, archiveConfig } from "../../dist/index.js";
test("공유 미리보기는 개인 정보 제외, 복구 전 손상 검사", () => {
  const d = doc({
    projects: { "/secret": { tone: "formal" } },
    sessions: { private: { instructions: [{ id: "mine", text: "비밀" }] } },
  });
  const p = sharePreview(resolveProfile(d, { id: "private", cwd: "/secret" }));
  assert.equal(p.excluded.instructions, 1);
  assert.doesNotMatch(JSON.stringify(p), /private|secret|비밀|mine/);
  const archive = archiveConfig(d);
  assert.equal(checkArchive(archive, d).revision, 1);
  assert.equal(checkArchive({ ...archive, checksum: "bad" }).compatible, false);
});
