import { ids, meta, rules, type Id } from "../rules/registry.js";
export function resolve(
  disabled: readonly string[] = [],
  mode = "기본",
  style = "일반",
  conflicts: string[] = [],
) {
  const seen = new Set<string>(),
    selected: Id[] = [];
  for (const id of [...ids].sort(
    (a, b) => meta[b].priority - meta[a].priority,
  )) {
    const r = meta[id];
    if (
      !r.required &&
      (disabled.includes(id) ||
        (r.modes && !r.modes.includes(mode)) ||
        (r.styles && !r.styles.includes(style)) ||
        r.requires?.some((k) => !selected.includes(k as Id)) ||
        r.conflicts?.some(
          (k) => conflicts.includes(k) || selected.includes(k as Id),
        ))
    )
      continue;
    const key = rules[id].replace(/\s+/g, " ");
    if (!seen.has(key)) {
      selected.push(id);
      seen.add(key);
    }
  }
  return selected;
}
