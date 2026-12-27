import React from "react";
import { useText, localized } from "./language.js";
import { ruleName } from "./diagnostics.js";
import { labels } from "../dist/v1/schema.js";
import { PreviewContext } from "./preview-context.js";
import { ImpactList } from "./impact.js";
const h = React.createElement;

function snapshot(resolve, doc, t) {
  if (!doc) return null;
  try {
    const { profile, plan } = resolve(doc);
    return {
      enable: t(plan.enabled ? "selected" : "disabled"),
      ...Object.fromEntries(
        Object.keys(labels).map((k) => [
          k,
          localized(t, labels[k][profile.settings[k]]),
        ]),
      ),
      comparisonUsage: plan.used + " / " + plan.budget,
      cost: localized(t, plan.costBasis),
      activeRules:
        plan.active.map((id) => ruleName(t, id)).join(", ") || t("none"),
    };
  } catch {
    return null;
  }
}

export function Review({ before, after, showTitle = true }) {
  const t = useText();
  const resolve = React.useContext(PreviewContext);
  const left = snapshot(resolve, before, t),
    right = snapshot(resolve, after, t);
  const changed = (key) => left && right && left[key] !== right[key];
  const keys = Object.keys(right ?? left ?? {}).sort(
    (a, b) => Number(changed(b)) - Number(changed(a)),
  );
  return h(
    "section",
    null,
    showTitle && h("h4", null, t("stepReview")),
    before &&
      !left &&
      h("p", { role: "status" }, t("beforeSave") + " · " + t("invalid")),
    !right && h("p", { role: "status" }, t("afterSave") + " · " + t("invalid")),
    keys.length > 0 &&
      h(
        "table",
        { className: "nk-diff", "aria-label": t("stepReview") },
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            h("th", { scope: "col" }, t("precisionGlobal")),
            left && h("th", { scope: "col" }, t("beforeSave")),
            right && h("th", { scope: "col" }, t("afterSave")),
          ),
        ),
        h(
          "tbody",
          null,
          ...keys.map((key) =>
            h(
              "tr",
              { key, "data-changed": changed(key) || undefined },
              h("th", { scope: "row" }, t(key)),
              left && h("td", null, left[key]),
              right &&
                h(
                  "td",
                  null,
                  changed(key) ? h("strong", null, right[key]) : right[key],
                ),
            ),
          ),
        ),
      ),
    before && h(ImpactList, { before, after }),
  );
}
