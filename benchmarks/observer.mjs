// Only installed in the temporary benchmark overlay. Never store the full prompt.
import { appendFileSync } from "node:fs";
import { digest } from "./session.mjs";
export const name = "nk-assembly-observer";
export function apply(ctx) {
  ctx.on("system-prompt/assemble", async (_, context, next) => {
    const result = await next();
    const sections = result.sections.filter(
      (s) => s.name === "natural-korean:style",
    );
    const selection = context?.modelSelection;
    appendFileSync(
      process.env.NK_OBSERVATIONS,
      JSON.stringify({
        hash: sections.length === 1 ? digest(sections[0].text) : null,
        model: selection?.model,
        provider: selection?.provider,
      }) + "\n",
      { mode: 0o600 },
    );
    return result;
  });
}
export default { name, apply };
