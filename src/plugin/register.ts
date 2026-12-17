import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type { Input } from "../config.js";
import { createCompiler } from "../prompt/compiler.js";
export const SECTION = "natural-korean:style";
export function apply(ctx: Context, config: Input = {}) {
  const compile = createCompiler();
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: () => compile(config),
      }),
    "한국어 문체",
  );
}
