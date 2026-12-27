import React from "react";
import { budgetRange } from "../dist/v1/budget.js";
import { ruleName } from "./diagnostics.js";
import { useText } from "./language.js";
const h = React.createElement;
export const textField = (name, value, set) =>
  h(
    "label",
    { className: "nk-choice" },
    name,
    h("input", {
      type: "text",
      value: typeof value === "string" ? value : "",
      onChange: (e) => set(e.target.value),
    }),
  );

export function ParentFields({ parent, setParent, tasks }) {
  const t = useText();
  return h(
    React.Fragment,
    null,
    h("p", null, t("parentHelp")),
    textField(t("parentId"), parent.id ?? "", (id) =>
      setParent({ ...parent, id }),
    ),
    textField(t("parentPath"), parent.cwd ?? "", (cwd) =>
      setParent({ ...parent, cwd }),
    ),
    h(
      "label",
      { className: "nk-choice" },
      t("parentTask"),
      h(
        "select",
        {
          value: parent.agentPreset ?? "",
          onChange: (e) =>
            setParent({ ...parent, agentPreset: e.target.value || undefined }),
        },
        h("option", { value: "" }, t("none")),
        ...tasks.map((id) => h("option", { key: id, value: id }, id)),
      ),
    ),
  );
}

export function BudgetSummary({
  usage,
  budget: { lost, omitted, additional, fullBudget },
}) {
  const t = useText();
  return h(
    "div",
    { role: "status" },
    usage &&
      h(
        "p",
        null,
        t("termUsage")
          .replace("{included}", usage.included)
          .replace("{total}", usage.total)
          .replace("{omitted}", omitted),
      ),
    lost.length > 0 &&
      h(
        "p",
        null,
        t("lostRules").replace(
          "{rules}",
          lost.map((id) => ruleName(t, id)).join(", "),
        ),
      ),
    additional > 0 &&
      h(
        "p",
        null,
        t("extraBudget").replace("{count}", additional),
        fullBudget > budgetRange.max && " " + t("overLimit"),
      ),
  );
}
