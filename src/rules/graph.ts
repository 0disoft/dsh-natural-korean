import type { Rule } from "./registry.js";
export function validateGraph(catalog: Record<string, Rule>) {
  const done = new Set<string>();
  function visit(id: string, stack: string[]) {
    if (!Object.hasOwn(catalog, id)) throw Error("없는 선행 규칙 " + id);
    if (stack.includes(id))
      throw Error("규칙 순환 " + [...stack, id].join(" → "));
    if (done.has(id)) return;
    const rule = catalog[id];
    if (rule.conflicts?.some((x) => x !== "format"))
      throw Error("알 수 없는 충돌 " + id);
    for (const dep of rule.requires ?? []) visit(dep, [...stack, id]);
    done.add(id);
  }
  Object.keys(catalog).forEach((id) => visit(id, []));
}
