import { createScope, type Header } from "../profiles/scope.js";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type { Input } from "../config.js";
import { createCompiler } from "../prompt/compiler.js";
export const SECTION = "natural-korean:style";
export function apply(ctx: Context, config: Input = {}) {
  const compile = createCompiler();
  const select = createScope();
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: (context) =>
          compile(
            select(
              config,
              (context as { agent?: { session?: { header?: Header } } }).agent
                ?.session?.header,
            ).config,
          ),
      }),
    "한국어 문체",
  );
}
