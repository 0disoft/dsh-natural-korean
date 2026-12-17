import { ids, rules, type Id } from "./registry.js";
const required = new Set<Id>(["core", "preservation"]);
export function resolve(disabled: readonly string[] = []) {
  const seen = new Set<string>();
  return ids.filter((id) => {
    if (!required.has(id) && disabled.includes(id)) return false;
    const key = rules[id].replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
