import { keys, preference } from "../profiles/presets.js";
import { resolve } from "../rules/resolver.js";
import { rules, optional } from "../rules/registry.js";
import { read, type Input } from "../config.js";
export function snapshot(config: Input) {
  return Object.fromEntries(
    [
      ...optional.map((id) => "rule_" + id),
      "enabled",
      "disabled",
      "extra",
      "mode",
      ...keys,
    ].map((k) => [k, read(config, k)]),
  );
}
export function build(s: Input) {
  const light = s.mode === "경량",
    detailed = s.mode === "상세";
  const disabled =
    typeof s.disabled === "string"
      ? s.disabled.split(",").map((x) => x.trim())
      : [];
  for (const id of optional) if (s["rule_" + id] === false) disabled.push(id);
  const preferences = keys.map((k) => preference(k, s[k])).filter(Boolean);
  const extra = typeof s.extra === "string" ? s.extra.trim() : "";
  const limit = light ? 60 : detailed ? 500 : 160;
  const clipped = [...extra.slice(0, limit * 2)].slice(0, limit).join("");
  if (clipped) preferences.push("문체 선호 사항: " + clipped);
  const active =
    s.enabled === false
      ? []
      : resolve(
          disabled,
          String(s.mode ?? "기본"),
          String(s.style ?? "일반"),
          preference("format", s.format) ? ["format"] : [],
        );
  const text = active.length
    ? [...active.map((id) => rules[id]), ...preferences].join("\n")
    : "";
  return { active, text, truncated: extra !== clipped };
}
export const compile = (config: Input) => build(snapshot(config)).text;
// Keep only the previous compilation for this plugin instance.
export function createCompiler() {
  let previous = "",
    text = "";
  return (config: Input) => {
    const s = snapshot(config),
      key = JSON.stringify(s);
    if (previous !== key) {
      text = build(s).text;
      previous = key;
    }
    return text;
  };
}
