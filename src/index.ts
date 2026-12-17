import { Config } from "./config.js";
import { apply } from "./plugin/register.js";
export { Config, apply };
export const name = "natural-korean";
export const inject = ["systemPrompt"];
export default { name, inject, Config, apply };
export { inspect } from "./diagnostics/inspect.js";
