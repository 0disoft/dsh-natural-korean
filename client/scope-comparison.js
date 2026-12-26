import { PrecisionSummary } from "./scoped-precision-panel.js";
import { precisionSummary } from "./scoped-precision.js";
import { PreviewContext } from "./preview-context.js";
import React from "react";
import { comparePreviews } from "../dist/v1/rule-changes.js";
import { nearestProject } from "../dist/v1/profile.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { describe, ruleName } from "./diagnostics.js";
import { localized, useText } from "./language.js";
import { BudgetSummary, ParentFields } from "./scope-tools.js";
const h = React.createElement;

function RuleChange({ change: { id, from, to, reason } }) {
  const t = useText();
  const action = !from
    ? "ruleAdded"
    : !to
      ? "ruleRemoved"
      : to === "compact" || (from === "detailed" && to === "standard")
        ? "ruleShortened"
        : "ruleChanged";
  const label = t(
    {
      off: "skipped",
      style: "styleMismatch",
      mode: !from || !to ? "modeMismatch" : "mode",
      dependency: "missingDependency",
      conflict: "formatConflict",
    }[reason] ?? reason,
  );
  return h(
    "li",
    null,
    h("strong", null, ruleName(t, id)),
    " · ",
    t(action),
    " · ",
    [from, to]
      .filter(Boolean)
      .map((v) => t("variant_" + v))
      .join(" → "),
    h(
      "small",
      { style: { display: "block" } },
      !from ? t("previousReason").replace("{reason}", label) : label,
    ),
  );
}

function PlanSummary({ title, summary, rows, after = false }) {
  const t = useText();
  return h(
    "div",
    { className: "nk-snapshot" + (after ? " nk-snapshot-after" : "") },
    h("strong", null, title),
    " · ",
    h(
      "span",
      { style: { fontVariantNumeric: "tabular-nums" } },
      summary.enabled ? summary.used + " / " + summary.budget : t("disabled"),
    ),
    summary.enabled &&
      h(
        "small",
        { style: { display: "block" } },
        localized(t, summary.costBasis),
      ),
    h(PrecisionSummary, { rows }),
    summary.diagnostics &&
      h("p", { role: "status" }, describe(t, summary.diagnostics)),
  );
}

export function Comparison({ before, after, header, parent, base, candidate }) {
  const resolve = React.useContext(PreviewContext);
  const t = useText();
  let result, left, right;
  try {
    // Global rows have no project directory. Never project a parent's
    // configured project onto a global row.
    if (!base && parent && !header.cwd) {
      if (
        nearestProject(before, parent.cwd) ||
        nearestProject(after, parent.cwd)
      )
        return h("p", { role: "alert" }, t("globalFolder"));
      header = { ...header, cwd: parent.cwd };
    }
    const a = base ?? resolve(before, header, parent),
      b = candidate ?? resolve(after, header, parent);
    result = comparePreviews(a, b);
    left = precisionSummary(a, before, header, parent);
    right = precisionSummary(b, after, header, parent);
  } catch (e) {
    return h("p", { role: "alert" }, describe(t, diagnosticsOf(e)));
  }
  return h(
    React.Fragment,
    null,
    h(
      "div",
      { className: "nk-snapshots" },
      h(PlanSummary, {
        title: t(base ? "draftPlan" : "beforeSave"),
        summary: result.before,
        rows: left,
      }),
      h(PlanSummary, {
        title: t(candidate ? "candidatePlan" : "afterSave"),
        summary: result.after,
        rows: right,
        after: true,
      }),
    ),
    result.changes.length
      ? h(
          "ul",
          { className: "nk-list" },
          ...result.changes.map((change) =>
            h(RuleChange, { key: change.id, change }),
          ),
        )
      : h("p", null, t("sameRules")),
    h(BudgetSummary, { usage: result.usage, budget: result.budget }),
  );
}

export function ScopeComparison({ before, after, header, origins }) {
  const t = useText();
  const [origin, setOrigin] = React.useState(origins[0]);
  const [parent, setParent] = React.useState({ cwd: header.cwd });
  const child = origin === "subagent";
  const delegated =
    child && (before.children === "delegate" || after.children === "delegate");
  return h(
    "div",
    {
      style: {
        paddingBlock: 6,
        marginBlock: 8,
      },
    },
    origins.length > 1 &&
      h(
        "label",
        { className: "nk-choice" },
        t("agent"),
        h(
          "select",
          { value: origin, onChange: (e) => setOrigin(e.target.value) },
          h("option", { value: "main" }, t("main")),
          h("option", { value: "subagent" }, t("sub")),
        ),
      ),
    delegated &&
      h(ParentFields, {
        parent,
        setParent,
        tasks: [
          ...new Set([
            ...Object.keys(before.tasks ?? {}),
            ...Object.keys(after.tasks ?? {}),
          ]),
        ],
      }),
    h(Comparison, {
      before,
      after,
      header: { ...header, origin: child ? "subagent" : undefined },
      parent: delegated && parent.id && parent.cwd ? parent : undefined,
    }),
  );
}
