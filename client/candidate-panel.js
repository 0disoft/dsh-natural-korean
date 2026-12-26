import React from "react";
import { useText } from "./language.js";
import { BudgetTable } from "./comparison-budget-panel.js";
import { Comparison } from "./scope-comparison.js";
import { TermPreview } from "./glossary.js";
import {
  candidateTargets,
  candidatePatch,
  scopedCandidates,
} from "./scoped-candidates.js";
import { versionName } from "./precision.js";
const h = React.createElement;

export function CandidatePanel({ doc, change, valid, header, parent, base }) {
  const t = useText();
  const [target, pick] = React.useState(null);
  const [version, inspect] = React.useState(null);
  const rows = React.useMemo(
    () =>
      target ? scopedCandidates({ valid, header, parent, base }, target) : [],
    [valid, header, parent, base, target],
  );
  if (!base.plan.enabled || valid.reset) return null;
  const targets = candidateTargets(valid, header);
  if (!targets.length) return null;
  const row = rows.find((r) => r.version === version && !r.current);
  const close = () => {
    pick(null);
    inspect(null);
  };
  return h(
    "section",
    null,
    h("h5", null, t("scopeCandidates")),
    h(
      "div",
      { className: "nk-btn-row" },
      ...targets.map((item) =>
        h(
          "button",
          {
            key: item.group,
            type: "button",
            "aria-pressed": target?.group === item.group,
            onClick: () => {
              pick(item);
              inspect(null);
            },
          },
          t(item.group) + " · " + item.id,
        ),
      ),
    ),
    target &&
      h(
        React.Fragment,
        null,
        h("p", null, t("target") + " · " + t(target.group) + " · " + target.id),
        rows.length
          ? h(BudgetTable, { rows, inspect })
          : h(
              "p",
              null,
              t(
                valid[target.group][target.id].instructions?.length === 0
                  ? "precisionClearHelp"
                  : "precisionBlocked",
              ),
            ),
        row &&
          h(
            React.Fragment,
            null,
            h(
              "h5",
              null,
              version ? versionName(t, "order", version) : t("inherit"),
            ),
            h(Comparison, {
              before: valid,
              after: row.after,
              base,
              candidate: row.result,
              header,
              parent,
            }),
            h(TermPreview, { key: version, result: row.result }),
          ),
        h(
          "div",
          { className: "nk-btn-row" },
          row &&
            h(
              "button",
              {
                type: "button",
                disabled: !!row.result.plan.errors.length,
                onClick: () => {
                  change(candidatePatch(doc, target, version));
                  close();
                },
              },
              t("applyCandidate") + " · " + target.id,
            ),
          h("button", { type: "button", onClick: close }, t("cancelCandidate")),
        ),
      ),
  );
}
