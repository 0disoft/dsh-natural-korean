import { keys, preference } from "../profiles/presets.js";
import { resolve } from "./resolver.js";
import { costs } from "../prompt/costs.js";
import { rules, optional, meta, type Id } from "../rules/registry.js";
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
  const budget = light ? 120 : detailed ? 500 : 280;
  const selected = light
    ? keys
        .filter((k) => preference(k, s[k]))
        .map(
          (k) =>
            ({
              tone: "말투",
              length: "길이",
              style: "유형",
              format: "서식",
              emoji: "이모지",
            })[k] +
            " " +
            s[k],
        )
    : preferences;
  const compact = light && selected.length > 0;
  const pref = compact ? [selected.join(" · ")] : selected;
  const baseCost = (text: string) => (costs[text] ?? [...text].length) + 1;
  let used = compact
    ? Math.ceil([...pref[0]].length * 1.2) + 1
    : pref.reduce((n, x) => n + baseCost(x), 0);
  const skipped: Id[] = [];
  const active: Id[] = [];
  const eligible =
    s.enabled === false
      ? []
      : resolve(
          disabled,
          String(s.mode ?? "기본"),
          String(s.style ?? "일반"),
          preference("format", s.format) ? ["format"] : [],
        );
  for (const id of eligible) {
    const cost = baseCost(rules[id]);
    if (
      !meta[id].required &&
      (used + cost > budget ||
        meta[id].requires?.some((dep) => !active.includes(dep as Id)))
    ) {
      skipped.push(id);
      continue;
    }
    active.push(id);
    used += cost;
  }
  if (clipped) pref.push("문체 선호 사항: " + clipped);
  const text = active.length
    ? [...active.map((id) => rules[id]), ...pref].join("\n")
    : "";
  return {
    active,
    text,
    skipped,
    budget,
    estimatedBase: active.length ? used : 0,
    extraChars: active.length ? [...clipped].length : 0,
    truncated: extra !== clipped,
  };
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
