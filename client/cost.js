import { budgetRange } from "../dist/v1/budget.js";
import React from "react";
import { useText } from "./language.js";
const h = React.createElement;
export function CostSettings({ doc, change, select, budget, field, plan }) {
  const t = useText();
  return h(
    React.Fragment,
    null,
    h("h4", null, t("cost")),
    h("p", null, t("budgetGuide")),
    plan &&
      h(
        "p",
        null,
        t("globalPlan") +
          plan.used +
          " / " +
          plan.budget +
          " · " +
          plan.active.length +
          t("rulesCount"),
      ),
    h(
      "label",
      { style: { display: "block", marginBottom: 10 } },
      t("total"),
      h("input", {
        type: "number",
        ...budgetRange,
        placeholder: budget.placeholder ?? t("modeDefault"),
        style: field,
        value: budget.value,
        onChange: (e) => change(budget.patch(e.target.value)),
      }),
    ),
    h(
      "label",
      { style: { display: "block" } },
      h("input", {
        type: "checkbox",
        checked: !!doc.adaptive,
        onChange: (e) => change({ adaptive: e.target.checked }),
      }),
      t("adaptive"),
    ),
    select(
      t("cost"),
      doc.costModel ?? "",
      {
        "": t("defaultValue"),
        "flash-v4": "DeepSeek V4 Flash",
        utf8: t("bytes"),
      },
      (v) => change({ costModel: v || undefined }),
    ),
  );
}
