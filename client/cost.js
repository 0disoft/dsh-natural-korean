import { BudgetMeter } from "./choice-ui.js";
import { budgetRange } from "../dist/v1/budget.js";
import React from "react";
import { useText } from "./language.js";
const h = React.createElement;
export function CostSettings({ doc, change, select, budget, plan, estimate }) {
  const t = useText();
  return h(
    React.Fragment,
    null,

    h("p", null, t("budgetGuide")),
    plan &&
      h(
        "p",
        { className: "nk-preview-head" },
        h("strong", null, t("globalPlan") + plan.used + " / " + plan.budget),
        h("span", null, plan.active.length + t("rulesCount")),
      ),
    plan?.enabled &&
      estimate &&
      h(
        React.Fragment,
        null,
        h(BudgetMeter, { used: plan.budget, limit: estimate.fullBudget }),
        h(
          "small",
          null,
          t("comparisonFull") +
            " · " +
            estimate.fullBudget +
            (estimate.additional ? " (+" + estimate.additional + ")" : ""),
        ),
      ),
    h(
      "label",
      { className: "nk-choice" },
      t("total"),
      h("input", {
        type: "number",
        ...budgetRange,
        placeholder: budget.placeholder ?? t("modeDefault"),
        value: typeof budget.value === "number" ? budget.value : "",
        onChange: (e) => change(budget.patch(e.target.value)),
      }),
    ),
    h(
      "label",
      { className: "nk-check" },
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
