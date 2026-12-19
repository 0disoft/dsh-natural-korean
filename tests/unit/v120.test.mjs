import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../../dist/index.js";
const doc = (opts = {}) => api.validateConfig({ schemaVersion: 1, ...opts });
const plan = (opts, h) => api.compilePlan(api.resolveProfile(doc(opts), h));
const item = (text) => ({ id: "memo", text });
test("지침 초기화는 활성 출처를 지우고 해제 및 재지정 이력을 보존한다", () => {
  const opts = {
    instructions: [item("원본")],
    projects: { "/p": { instructions: [] } },
    sessions: { s: { instructions: [item("새 값")] } },
  };
  const p = plan(opts, { cwd: "/p" });
  assert.equal(p.sources["instruction:memo"], undefined);
  assert.deepEqual(p.trace["instruction:memo"], ["global", "clear:project:/p"]);
  const q = plan(opts, { cwd: "/p", id: "s" });
  assert.equal(q.sources["instruction:memo"], "session:s");
  assert.deepEqual(q.trace["instruction:memo"], [
    "global",
    "clear:project:/p",
    "session:s",
  ]);
  assert.deepEqual(
    plan({ defaults: { mode: "standard" } }, { origin: "subagent" }).trace.mode,
    ["defaults", "child"],
  );
});
test("동일 비용 여러 줄 본문 차이를 감지하고 원문과 지문은 노출하지 않는다", () => {
  const a = plan({ instructions: [item("하나\n본문")] }),
    b = plan({ instructions: [item("둘둘\n본문")] });
  assert.equal(
    api.receipt(a).planId,
    "b4fbe2710ed3130391e389c32bc73fd3e559c0980f0b50153b02fc370efa8931",
  );
  const diff = api.diffPlans(a, b);
  assert.equal(diff.delta, 0);
  assert.deepEqual(
    diff.changes.map((x) => [x.id, x.kinds]),
    [["instruction:memo", ["content"]]],
  );
  assert.doesNotMatch(JSON.stringify(diff), /하나|둘둘|본문|[a-f0-9]{64}/);
  assert.deepEqual(api.diffPlans(a, structuredClone(a)).changes, []);
});
test("개인 지침 추가·삭제·비용과 출처 변경을 구분한다", () => {
  const a = plan({ instructions: [item("기본")] }),
    b = plan({ defaults: { instructions: [item("기본")] } });
  assert.deepEqual(api.diffPlans(a, b).changes[0].kinds, ["source"]);
  assert.ok(
    api.diffPlans(plan(), a).changes.some((x) => x.kinds.includes("added")),
  );
  assert.ok(
    api.diffPlans(a, plan()).changes.some((x) => x.kinds.includes("removed")),
  );
  assert.ok(
    api
      .diffPlans(a, plan({ instructions: [item("기본 문체")] }))
      .changes.some((x) => x.kinds.includes("cost")),
  );
});
test("위임 비활성 예산은 잠재 변경이며 실제 적용 범위에 포함하지 않는다", () => {
  const a = doc({ children: "local" }),
    b = doc({ ...a, childBudget: 80 });
  assert.deepEqual(api.impact(a, b), []);
  assert.deepEqual(api.impactDetails(a, b)[0].effects, {
    subagent: "potential",
  });
  const delegate = doc({ children: "delegate" });
  assert.deepEqual(
    api.impactDetails(delegate, doc({ ...delegate, childBudget: 80 }))[0]
      .effects,
    { subagent: "conditional" },
  );
});
test("예산만 바뀐 경우와 문구 변경, 비활성 설정을 구분한다", () => {
  const a = doc({ children: "local" });
  const effects = (a, b) =>
    api.impactDetails(a, doc({ ...a, ...b }))[0].effects.main;
  assert.equal(effects(a, { budget: { maxTokens: 281 } }), "settings");
  assert.equal(effects(a, { defaults: { tone: "formal" } }), "output");
  assert.equal(
    effects(doc({ enabled: false }), { defaults: { tone: "formal" } }),
    "potential",
  );
});
test("기본값 임시 사용 중 저장한 문구는 잠재 변경으로만 표시한다", () => {
  const a = doc({ reset: true }),
    b = doc({ ...a, defaults: { tone: "formal" } });
  assert.deepEqual(api.impact(a, b), []);
  assert.equal(api.impactDetails(a, b)[0].effects.main, "potential");
  assert.equal(
    api.impactDetails(b, doc({ ...b, reset: false }))[0].effects.main,
    "output",
  );
});
test("실제 문구 순서와 위임 상태를 구분한다", () => {
  const x = item("첫 줄"),
    y = { id: "second", text: "둘째" };
  const a = plan({ instructions: [x, y] }),
    b = plan({ instructions: [y, x] });
  assert.deepEqual(
    api.diffPlans(a, b).changes.map((c) => c.kinds),
    [["order"], ["order"]],
  );
  const left = doc({ children: "delegate" }),
    right = doc({ ...left, defaults: { tone: "formal" } });
  assert.deepEqual(api.impactDetails(left, right)[0].effects, {
    main: "output",
    subagent: "conditional",
  });
});
test("기본값 임시 사용은 비용 모델과 적응형 실험을 함께 중단하고 해제 시 복구한다", () => {
  const saved = doc({
    costModel: "utf8",
    budget: { maxTokens: 1500 },
    adaptive: true,
    experiment: {
      model: "x",
      dataset: "a".repeat(64),
      variants: { grammar: "nuance" },
    },
  });
  const paused = doc({ ...saved, reset: true });
  for (const header of [{}, { origin: "subagent" }]) {
    assert.deepEqual(api.resolveProfile(paused, header), {
      ...api.resolveProfile(doc(), header),
      chain: [],
    });
  }
  assert.deepEqual(doc({ ...paused, reset: false }), saved);
});

test("Paused duplicate IDs remain comparable and cannot be activated", () => {
  const paused = (text) =>
    doc({ reset: true, instructions: [item(text), item("same")] });
  const a = paused("first"),
    b = paused("edited");
  const [change] = api.impactDetails(a, b);
  assert.equal(change.effects.main, "potential");
  assert.ok(change.fields.includes("instructions"));
  assert.deepEqual(api.impact(a, b), []);
  assert.deepEqual(api.impactDetails(a, a), []);
  const imported = api.previewImport(api.archiveConfig(b), a);
  assert.equal(imported.report.affected, 1);
  assert.deepEqual(imported.document.instructions, b.instructions);
  assert.throws(() => doc({ ...b, reset: false }), /중복 지침/);
});

test("A preceding preference does not change the identity of an existing line", () => {
  const make = (defaults) =>
    plan({ defaults, children: "local", budget: { maxTokens: 1000 } });
  const short = make({ length: "short" });
  const both = make({ tone: "formal", length: "short" });
  const tone = both.decisions[0];
  assert.deepEqual(api.diffPlans(short, both).changes, [
    { id: "profile:0", before: undefined, after: tone, kinds: ["added"] },
  ]);
  assert.deepEqual(api.diffPlans(both, short).changes, [
    { id: "profile:0", before: tone, after: undefined, kinds: ["removed"] },
  ]);
  const edited = make({ tone: "formal", length: "long" });
  const changes = api.diffPlans(short, edited).changes;
  const length = changes.find((change) => change.id === "profile:1");
  assert.deepEqual(length.before, short.decisions[0]);
  assert.deepEqual(length.after, edited.decisions[1]);
  assert.ok(length.kinds.includes("content"));
  assert.ok(!length.kinds.includes("order"));
});
