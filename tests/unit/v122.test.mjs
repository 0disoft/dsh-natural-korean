import test from "node:test";
import assert from "node:assert/strict";
import {
  recommendations,
  applyRecommendation,
  budgetField,
  matchRecommendation,
  editPersonal,
  updateInstruction,
} from "../../client/preferences.js";
import {
  validateConfig,
  compilePlan,
  resolveProfile,
  migrateConfig,
} from "../../dist/index.js";
const options = [
  ["natural", "auto", "auto", "general"],
  ["friendly", "polite", "auto", "general"],
  ["developer", "auto", "short", "technical"],
  ["office", "formal", "auto", "business"],
  ["writing", "auto", "long", "writing"],
];
test("추천 문체 다섯 가지는 v1 기본 설정으로 저장하고 예시는 프롬프트에서 제외한다", () => {
  assert.equal(Object.keys(recommendations).length, 5);
  assert.equal(
    new Set(Object.values(recommendations).map((x) => x.example)).size,
    5,
  );
  for (const [id, tone, length, style] of options) {
    const defaults = applyRecommendation({}, id);
    assert.deepEqual(defaults, { tone, length, style });
    const doc = validateConfig({ schemaVersion: 1, defaults });
    const profile = resolveProfile(doc);
    assert.equal(matchRecommendation(profile.settings), id);
    assert.ok(!compilePlan(profile).text.includes(recommendations[id].example));
  }
  assert.equal(
    matchRecommendation({ tone: "casual", length: "long", style: "commit" }),
    "",
  );
  assert.throws(() => applyRecommendation({}, "constructor"));
});
test("추천 문체는 기본 세 필드만 교체하고 범위, 프로필, 개별 규칙과 예산은 보존한다", () => {
  const base = validateConfig({
    schemaVersion: 1,
    children: "local",
    profiles: { team: { tone: "formal", style: "report" } },
    defaults: {
      use: ["team"],
      format: "minimal",
      emoji: "off",
      mode: "detailed",
      rules: { grammar: "prefer" },
      budget: { maxTokens: 500 },
    },
    projects: { "/p": { tone: "casual" } },
    sessions: { s: { length: "short" } },
    tasks: { review: "team" },
    instructions: [
      { id: "personal", priority: "preferred", delegate: true, text: "간단히" },
    ],
  });
  for (const [id] of options) {
    const next = validateConfig({
      ...base,
      defaults: applyRecommendation(base.defaults, id),
    });
    assert.deepEqual(next, {
      ...base,
      defaults: { ...base.defaults, ...recommendations[id].values },
    });
    assert.equal(resolveProfile(next, { cwd: "/p" }).settings.tone, "casual");
    assert.equal(resolveProfile(next, { id: "s" }).settings.length, "short");
    assert.equal(
      resolveProfile(next, { agentPreset: "review" }).settings.style,
      "report",
    );
  }
});
test("대표 지침을 수정해도 위치, 위임, 선호와 구형 추가 지침을 보존한다", () => {
  const legacy = migrateConfig({ extra: "기존" }).instructions;
  const personal = {
    id: "personal",
    text: "기본",
    priority: "preferred",
    delegate: true,
  };
  const other = { id: "tail", text: "끝" };
  const list = [...legacy, personal, other];
  assert.deepEqual(editPersonal(list, "수정"), [
    ...legacy,
    { ...personal, text: "수정" },
    other,
  ]);
  assert.deepEqual(editPersonal(list, " "), [...legacy, other]);
  assert.deepEqual(editPersonal(legacy, "추가"), [
    ...legacy,
    { id: "personal", text: "추가", priority: "required" },
  ]);
  assert.deepEqual(updateInstruction(list, 1, { priority: "required" })[1], {
    ...personal,
    priority: "required",
  });
  assert.equal(list[1].text, "기본");
});
test("선택한 문체가 필수 규칙과 충돌하면 검증을 우회하지 않는다", () => {
  const d = validateConfig({
    schemaVersion: 1,
    children: "local",
    defaults: { style: "review" },
    rules: { review: "require" },
  });
  assert.throws(
    () =>
      validateConfig({
        ...d,
        defaults: applyRecommendation(d.defaults, "office"),
      }),
    /style:review/,
  );
});
import { runtime } from "../../dist/v1/runtime.js";
test("반복 조회 중에도 문서와 구형 설정 전환 및 같은 길이의 수정 감지", () => {
  const config = { tone: "반말", document: "" };
  const run = runtime(config);
  assert.match(run().plan.text, /반말/);
  config.document = JSON.stringify({
    schemaVersion: 1,
    defaults: { tone: "polite" },
  });
  const first = run().plan;
  assert.equal(run().plan, first);
  assert.match(first.text, /해요체/);
  config.document = config.document.replace("polite", "formal");
  assert.match(run().plan.text, /합니다체/);
  config.document = "";
  assert.match(run().plan.text, /반말/);
});
test("예산 편집은 연결 프로필보다 우선하고 삭제하면 상속값을 표시한다", () => {
  const initial = validateConfig({
    schemaVersion: 1,
    budget: { maxTokens: 350 },
    profiles: { team: { budget: { maxTokens: 400 } } },
    defaults: { use: ["team"], budget: { maxTokens: 450 } },
  });
  const field = (doc) =>
    budgetField(doc, compilePlan(resolveProfile(doc)).budget);
  const edit = (doc, value) =>
    validateConfig(JSON.stringify({ ...doc, ...field(doc).patch(value) }));
  assert.equal(field(initial).value, 450);
  const edited = edit(initial, "500");
  assert.equal(compilePlan(resolveProfile(edited)).budget, 500);
  assert.deepEqual(edited.budget, initial.budget);
  assert.deepEqual(edited.profiles, initial.profiles);
  const cleared = edit(edited, "");
  assert.equal(field(cleared).value, "");
  assert.equal(field(cleared).placeholder, 400);
  assert.equal(resolveProfile(edit(cleared, "550")).budget, 550);
  const global = validateConfig({ schemaVersion: 1, budget: initial.budget });
  assert.equal(edit(global, "600").budget.maxTokens, 600);
  assert.equal(edit(global, "").budget, undefined);
});

test("An invalid first document keeps instructions off until a live configuration succeeds", () => {
  const input = { document: "{", extra: "legacy fallback" };
  const run = runtime(input);
  const header = { id: "active" };
  function stopped(result) {
    assert.match(result.error, /설정 거부.*지침 중지/);
    assert.equal(result.plan.enabled, false);
    assert.equal(result.plan.text, "");
    assert.deepEqual(result.plan.active, []);
    assert.equal(result.plan.used, 0);
  }
  stopped(run(header, false));
  stopped(run(header));
  stopped(run(header));

  const valid = JSON.stringify({
    schemaVersion: 1,
    revision: 7,
    sessions: { active: { instructions: [{ id: "memo", text: "approved" }] } },
  });
  input.document = valid;
  const preview = run(header, false);
  assert.equal(preview.error, "");
  assert.match(preview.plan.text, /approved/);

  // An invalid sibling rejects the whole document, even for the valid header.
  const invalid = JSON.stringify({
    ...JSON.parse(valid),
    projects: { "/other": { budget: { maxTokens: 1 } } },
  });
  input.document = invalid;
  stopped(run(header));
  input.document = valid;
  const live = run(header);
  assert.deepEqual(live, preview);
  assert.equal(live.plan.revision, 7);
  assert.doesNotMatch(live.plan.text, /legacy fallback/);

  input.document = invalid;
  const retained = run(header);
  assert.match(retained.error, /이전 설정 유지.*budget/);
  assert.deepEqual(retained.plan, live.plan);
});
