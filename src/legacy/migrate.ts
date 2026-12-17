import { optional } from "../rules/registry.js";
import { type Input } from "../config.js";
// v0.10 disabled IDs remain readable. Explicit migration transfers known IDs to switches.
export function migrate(input: Input) {
  const output = { ...input };
  if (typeof input.disabled === "string") {
    const unknown = [];
    for (const raw of input.disabled.split(",")) {
      const id = raw.trim();
      if (optional.some((key) => key === id)) output["rule_" + id] = false;
      else if (id) unknown.push(id);
    }
    output.disabled = unknown.join(",");
  }
  return output;
}
