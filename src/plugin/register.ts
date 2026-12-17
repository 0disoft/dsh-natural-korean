import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import { read, type Input } from "../config.js";
import { resolve } from "../rules/resolver.js";
import { rules } from "../rules/registry.js";
const core = resolve()
  .map((id) => rules[id])
  .join("\n");
export const SECTION = "natural-korean:style";
export function apply(ctx: Context, config: Input = {}) {
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: () => (read(config, "enabled") === false ? "" : core),
      }),
    "한국어 문체",
  );
}
