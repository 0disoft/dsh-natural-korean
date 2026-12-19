import { localized } from "./dictionary.js";
import { meta } from "../dist/rules/registry.js";
export function ruleName(t, id) {
  return Object.hasOwn(meta, id) ? localized(t, meta[id].label) : id;
}
export function describe(t, diagnostics) {
  return diagnostics
    .map(({ code, path = [], params = {}, ruleId }) => {
      const message = t(code).replace(/\{(\w+)\}/g, (_, key) =>
        String(params[key] ?? ""),
      );
      const context = [
        params.cwd,
        params.session,
        params.task,
        params.origin && t("sub"),
      ].filter(Boolean);
      return [
        path.join(" › "),
        ...context,
        ruleId && ruleName(t, ruleId),
        params.requiredBy && "← " + ruleName(t, params.requiredBy),
        message,
      ]
        .filter(Boolean)
        .join(" · ");
    })
    .join("\n");
}
