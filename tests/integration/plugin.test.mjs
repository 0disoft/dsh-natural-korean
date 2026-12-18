import test from "node:test";
import assert from "node:assert/strict";
import { Context } from "@deepseek-ai/cordis";
import SystemPrompt, { renderPrompt } from "@deepseek-ai/dsh-system-prompt";
import plugin from "../../dist/index.js";
test("Cordis에서 등록, 비활성화, 제거", async () => {
  const ctx = new Context();
  const host = ctx.plugin(SystemPrompt, {});
  await host;
  const baseline = renderPrompt(await ctx.systemPrompt.assemble());
  for (const enabled of [true, false]) {
    const fork = ctx.plugin(plugin, { enabled });
    await fork;
    const a = await ctx.systemPrompt.assemble();
    assert.equal(
      a.sections.filter((s) => s.name === "natural-korean:style").length,
      1,
    );
    if (enabled) {
      assert.match(
        renderPrompt(a),
        /한국어 한정\. 요청대로 독자에 맞춰 결과물 먼저 작성\./,
      );
      assert.match(renderPrompt(a), /지정 말투 우선.*화자·독자/);
      assert.match(renderPrompt(a), /없는 부정·사실·약속 금지/);
      assert.match(renderPrompt(a), /첨부 자료·확인 결과를 지어내지 마세요/);
      assert.match(renderPrompt(a), /문장·문단 수와 JSON 키·값·자료형/);
      assert.match(renderPrompt(a), /예시·조언, 조건·시점 점검/);
      assert.match(renderPrompt(a), /억지 반복 대조/);
      assert.match(
        renderPrompt(a),
        /발신자·수신자·소유자·상태명과 요청한 대비를 지키세요/,
      );
    } else assert.equal(renderPrompt(a), baseline);
    await fork.dispose();
    assert.equal(renderPrompt(await ctx.systemPrompt.assemble()), baseline);
  }
  await host.dispose();
});
test("실제 조립 시 서로 다른 세션의 문체가 섞이지 않는다", async () => {
  const ctx = new Context(),
    host = ctx.plugin(SystemPrompt, {});
  await host;
  const fork = ctx.plugin(plugin, {
    scopes: JSON.stringify({ sessions: { a: { tone: "반말" } } }),
  });
  await fork;
  for (const id of ["a", "b", "a"]) {
    const agent = { session: { header: { id } } };
    const a = await ctx.systemPrompt.assemble({ agent, scope: agent });
    assert.equal(renderPrompt(a).includes("반말"), id === "a");
  }
  await fork.dispose();
  await host.dispose();
});
import { inspect } from "../../dist/legacy/inspect.js";
import {
  inspect as inspectPlan,
  compilePlan,
  resolveProfile,
  migrateConfig,
} from "../../dist/index.js";
test("진단은 최종 조립 결과로 전체 대체를 탐지한다", async () => {
  const ctx = new Context(),
    host = ctx.plugin(SystemPrompt, {});
  await host;
  const config = { extra: "{{provider}}", disabled: "grammar,core" };
  const fork = ctx.plugin(plugin, config);
  await fork;
  const check = async () =>
    inspectPlan(
      compilePlan(resolveProfile(migrateConfig(config))),
      await ctx.systemPrompt.assemble(),
    );
  assert.equal((await check()).status, "assembled");
  assert.ok(!(await check()).active.includes("grammar"));
  assert.match(
    renderPrompt(await ctx.systemPrompt.assemble()),
    /\{\{provider\}\}/,
  );
  const remove = ctx.systemPrompt.section({
    name: "exclusive",
    complete: true,
    text: "only",
    order: 0,
  });
  assert.equal((await check()).status, "mismatch");
  remove();
  assert.equal((await check()).status, "assembled");
  await fork.dispose();
  await host.dispose();
});
test("미리보기와 기본값 복구", () => {
  assert.equal(inspect({ reset: true, tone: "반말" }).text, inspect().text);
  assert.equal(inspect().status, "확인 불가");
  assert.equal(inspect({ scopes: "{" }).warnings.length, 1);
  assert.equal(
    inspect({}, {}, { sections: [{ name: "soul", text: "text" }] }).warnings
      .length,
    1,
  );
});
