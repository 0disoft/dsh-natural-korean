import { ComparisonBudgetPanel } from "./comparison-budget-panel.js";
import { ruleName } from "./diagnostics.js";
import React from "react";
import { useText } from "./language.js";
import { precisionCatalog, versionName, precisionOption } from "./precision.js";
import { budgetPreview } from "../dist/v1/planner.js";
import { budgetRange } from "../dist/v1/budget.js";

const h = React.createElement;
export function PrecisionPanel({ doc, change, budget, checked }) {
  const t = useText();
  const [expanded, setExpanded] = React.useState(false);
  const list = Array.isArray(doc.instructions) ? doc.instructions : [];
  const options = Object.keys(precisionCatalog).map((key) => ({
    key,
    ...precisionOption(key, list),
  }));
  const { profile, plan } = checked ?? {};
  const active = options.some((o) => o.selected);
  const full =
    plan?.enabled && active ? budgetPreview(profile, plan).fullBudget : 0;
  const skipped = full
    ? plan.decisions
        .filter((d) => d.reason === "budget")
        .map((d) => {
          const option = options.find(
            (o) => d.id === "instruction:" + o.id && o.selected,
          );
          return option ? t("precision_" + option.key) : ruleName(t, d.id);
        })
    : [];
  return h(
    "details",
    {
      style: { marginBlock: 12 },
      onToggle: (e) => setExpanded(e.currentTarget.open),
    },
    h("summary", null, t("precisionTitle")),
    h("p", null, t("precisionHelp")),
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
        return h(
          "div",
          { key, style: { marginBlock: 10 } },
          h(
            "label",
            null,
            h("input", {
              type: "checkbox",
              checked: selected,
              disabled:
                blocked ||
                (doc.instructions !== undefined &&
                  !Array.isArray(doc.instructions)),
              onChange: () => change({ instructions: toggle() }),
            }),
            t("precision_" + key),
          ),
          version &&
            h(
              "label",
              { style: { display: "block", marginInlineStart: 22 } },
              t("precisionVersion") + " ",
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
              {
                style: {
                  display: "block",
                  marginInlineStart: 22,
                  marginBlock: 4,
                },
              },
              t("precisionExample") + " · ",
              h(
                "span",
                { lang: "ko" },
                precisionCatalog[key].templates[
                  version ?? precisionCatalog[key].initial
                ].example,
              ),
            ),
          h(
            "small",
            { style: { display: "block", marginInlineStart: 22 }, lang: "ko" },
            text,
          ),
          key === "order" &&
            expanded &&
            !blocked &&
            h(ComparisonBudgetPanel, { checked, list, change }),
          (blocked || (version && !canSwitch)) &&
            h("small", null, t("precisionBlocked")),
          selected &&
            plan &&
            h(
              "small",
              { role: "status" },
              t(included ? "precisionIncluded" : "precisionOmitted"),
            ),
        );
      },
    ),
    skipped.length > 0 &&
      h("p", { role: "status" }, t("budget") + " · " + skipped.join(", ")),
    full > plan?.budget &&
      full <= budgetRange.max &&
      h(
        "button",
        { type: "button", onClick: () => change(budget.patch(full)) },
        t("precisionFit").replace("{count}", full),
      ),
  );
}
