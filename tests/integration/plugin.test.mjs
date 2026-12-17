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
