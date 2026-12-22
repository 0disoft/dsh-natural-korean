import { ComparisonBudgetPanel } from "./comparison-budget-panel.js";

import React from "react";
import { useText } from "./language.js";
import { precisionCatalog, versionName, precisionOption } from "./precision.js";
import { budgetPreview } from "../dist/v1/planner.js";
import { budgetRange } from "../dist/v1/budget.js";

const h = React.createElement;
export function PrecisionPanel({ doc, change, budget, checked }) {
  const t = useText();

  const list = Array.isArray(doc.instructions) ? doc.instructions : [];
  const options = Object.keys(precisionCatalog).map((key) => ({
    key,
    ...precisionOption(key, list),
  }));
  const { profile, plan } = checked ?? {};
  const active = options.some((o) => o.selected);
  const full =
    plan?.enabled && active ? budgetPreview(profile, plan).fullBudget : 0;
  return h(
    "section",
    { className: "nk-precision" },
    h(
      "h4",
      { "data-nk-target": "precisionTitle", tabIndex: -1 },
      t("precisionTitle"),
    ),
    h("p", { className: "nk-precision-lead", style: { whiteSpace: "pre-line" } }, t("precisionHelp")),
    ...options.map(
      ({
        key,
        id,
        selected,
        blocked,
        toggle,
        text,
        version,
        canSwitch,
        versions,
        conflicts,
        switchVersion,
      }) => {
        const included =
          selected &&
          plan?.enabled &&
          profile.instructions.some((x) => x.id === id && x.text === text) &&
          plan.decisions.some(
            (d) => d.id === "instruction:" + id && d.reason === "selected",
          );
        const inputId = "nk-precision-" + key;
        return h(
          "div",
          { key, className: "nk-precision-item" },
          h("input", {
            id: inputId,
            type: "checkbox",
            checked: selected,
            disabled:
              blocked ||
              (doc.instructions !== undefined &&
                !Array.isArray(doc.instructions)),
            onChange: () => change({ instructions: toggle() }),
          }),
          h(
            "div",
            { className: "nk-precision-body" },
            h(
              "label",
              { htmlFor: inputId, className: "nk-precision-title" },
              t("precision_" + key),
            ),
            version &&
              h(
                "label",
                { className: "nk-choice" },
                t("precisionVersion"),
                h(
                  "select",
                  {
                    "aria-label":
                      t("precision_" + key) + " · " + t("precisionVersion"),
                    value: version,
                    disabled: !canSwitch,
                    onChange: (e) =>
                      change({ instructions: switchVersion(e.target.value) }),
                  },
                  ...versions.map((v) =>
                    h(
                      "option",
                      { key: v, value: v, disabled: conflicts.includes(v) },
                      versionName(t, key, v),
                    ),
                  ),
                ),
              ),
            selected &&
              h(
                "small",
                null,
                t("precisionExample") + " · ",
                h(
                  "span",
                  { lang: "ko" },
                  precisionCatalog[key].templates[
                    version ?? precisionCatalog[key].initial
                  ].example,
                ),
              ),
            h("small", { lang: "ko" }, text),
            (blocked || (version && !canSwitch)) &&
              h("small", null, t("precisionBlocked")),
            selected &&
              plan &&
              h(
                "small",
                { role: "status" },
                t(included ? "precisionIncluded" : "precisionOmitted"),
              ),
          ),
        );
      },
    ),
    full > plan?.budget &&
      full <= budgetRange.max &&
      h(
        "button",
        {
          type: "button",
          className: "nk-fit",
          onClick: () => change(budget.patch(full)),
        },
        t("precisionFit").replace("{count}", full),
      ),
    !options.find((o) => o.key === "order").blocked &&
      h(ComparisonBudgetPanel, { checked, list, change }),
  );
}
