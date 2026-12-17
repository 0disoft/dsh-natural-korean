import { keys, preference } from "../profiles/presets.js";
import { resolve } from "../rules/resolver.js";
import { rules } from "../rules/registry.js";
import { read, type Input } from "../config.js";
export function compile(config: Input) {
  if (read(config, "enabled") === false) return "";
  const preferences = keys
    .map((k) => preference(k, read(config, k)))
    .filter(Boolean);
  const extra = read(config, "extra");
  if (typeof extra === "string" && extra.trim())
    preferences.push(
      "문체 선호 사항: " + [...extra.trim()].slice(0, 500).join(""),
    );
  const disabled = read(config, "style") === "개발" ? [] : ["technical"];
  const ids = resolve(
    disabled.concat(
      preference("format", read(config, "format")) ? ["formatting"] : [],
    ),
  );
  return [...ids.map((id) => rules[id]), ...preferences].join("\n");
}
