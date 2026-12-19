import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { schedule, analyze } from "../../client/analysis.js";
import {
  impactDetails,
  impactGroups,
  impactPage,
  validateConfig,
} from "../../dist/index.js";
import { validationSteps } from "../../dist/v1/validation.js";
const doc = (patch = {}) => validateConfig({ schemaVersion: 1, ...patch });
const many = (n, f) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => f(i)));
test("반복 1만 조합은 네 그룹으로 계산하고 페이지 경계에서 중복하지 않는다", () => {
  const a = doc({
    projects: many(199, (i) => ["/p" + i, { tone: "formal" }]),
    sessions: many(49, (i) => ["s" + i, {}]),
  });
  const b = doc({ ...a, defaults: { length: "short" } });
  const groups = [...impactGroups(a, b)];
  assert.equal(groups.length, 4);
  assert.equal(
    groups.reduce((n, g) => n + g.count, 0),
    10000,
  );
  const rows = impactDetails(a, b);
  assert.equal(rows.length, 10000);
  assert.deepEqual(impactPage(groups, 48, 5), [
    rows[48],
    rows[49],
    rows[50],
    rows[100],
    rows[150],
  ]);
  assert.deepEqual(impactPage(groups, 9999, 5), rows.slice(-1));
  assert.deepEqual(impactPage(groups, 10000), []);
  assert.throws(() => impactPage(groups, -1));
  assert.throws(() => impactPage(groups, 0, 0));
  const all = Array.from({ length: 200 }, (_, i) =>
    impactPage(groups, i * 50),
  ).flat();
  assert.equal(new Set(all.map((r) => r.scope)).size, 10000);
  assert.deepEqual(
    all.map((r) => r.scope).sort(),
    rows.map((r) => r.scope).sort(),
  );
});
test("프로젝트 상속 출처와 순서를 보존하고 replace 범위는 건너뛴다", () => {
  const a = doc({
    projects: {
      "/a": { tone: "formal" },
      "/b": { tone: "polite" },
      "/c": { tone: "formal" },
      "/a/x": { inheritance: "replace" },
      "/a/y": {},
    },
  });
  const b = doc({
    ...a,
    projects: { ...a.projects, "/a": {}, "/a/y": { tone: "formal" } },
  });
  const rows = impactDetails(a, b);
  assert.deepEqual(
    rows.map((r) => r.scope),
    ["/a", "/a/y"],
  );
  assert.equal(rows[1].effects.main, "settings");
  assert.ok(rows[1].fields.includes("sources"));
  assert.deepEqual(
    impactDetails(a, doc({ ...a, defaults: { length: "short" } })).map(
      (r) => r.scope,
    ),
    ["global", "/a", "/b", "/c", "/a/x", "/a/y"],
  );
});
test("검증이 공유되는 선호 지침도 본문 변경은 개별 비교한다", () => {
  const layer = (text) => ({
    instructions: [{ id: "memo", priority: "preferred", text }],
  });
  const a = doc({
    sessions: { one: layer("하나"), two: layer("하나") },
    budget: { maxTokens: 400 },
  });
  const b = doc({ ...a, sessions: { ...a.sessions, two: layer("둘둘") } });
  assert.deepEqual(
    impactDetails(a, b).map((r) => [r.scope, r.effects.main]),
    [["global · session:two", "output"]],
  );
});
test("취소한 검증은 미완료 결과를 재사용하지 않는다", () => {
  const steps = validationSteps();
  const d = {
    schemaVersion: 1,
    projects: { "/p": { budget: { maxTokens: 1 } } },
  };
  const it = steps(d);
  it.next();
  it.return();
  assert.throws(() => [...steps(d)], /budget/);
});
test("작업 중 새 입력이 오면 이전 타이머와 결과 발표를 중단한다", async () => {
  let count = 0,
    closed = false;
  function* work() {
    try {
      while (count < 100) yield ++count;
    } finally {
      closed = true;
    }
  }
  const events = [];
  await new Promise((resolve, reject) => {
    const cancel = schedule(work(), () => events.push("stale"), reject, {
      slice: 0,
      progress() {
        cancel();
        schedule(
          (function* () {
            return "current";
          })(),
          (v) => {
            events.push(v);
            resolve();
          },
          reject,
        );
      },
    });
  });
  await sleep(10);
  assert.ok(closed);
  assert.equal(count, 1);
  assert.deepEqual(events, ["current"]);
});
test("영향 합집합 제한을 넘으면 저장을 막지 않는 경고를 전달한다", async (t) => {
  const a = doc({ projects: many(400, (i) => ["/p" + i, {}]) }),
    b = doc({ sessions: many(400, (i) => ["s" + i, {}]) });
  // Force progress before completion without depending on machine load.
  let now = 0;
  t.mock.method(performance, "now", () => (now += 10));
  const progress = [];
  const state = await new Promise((resolve) => {
    const cancel = analyze(a, b, (update) => {
      if (update.done) resolve(update);
      else progress.push(update);
    });
    t.after(cancel);
  });
  assert.ok(progress.length > 0);
  assert.ok(
    progress.every((update) => update.done === false && !update.warning),
  );
  assert.equal(state.done, true);
  assert.deepEqual(state.groups, []);
  assert.deepEqual(state.diagnostics, [
    { code: "scopeLimit", path: [], params: { count: 401 * 401, max: 100000 } },
  ]);
  assert.match(state.warning, /조합 수 초과/);
  assert.equal(state.count, 0);
});
