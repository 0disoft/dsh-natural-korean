import { readFileSync } from "node:fs";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import { read, type Input } from "../config.js";
const core = readFileSync(
  new URL("../../rules/core.md", import.meta.url),
  "utf8",
).trim();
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
