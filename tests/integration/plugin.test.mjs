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
    if (enabled) assert.match(renderPrompt(a), /한국어로/);
    else assert.equal(renderPrompt(a), baseline);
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
