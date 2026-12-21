import React from "react";
import { useText, localized } from "./language.js";
import { ruleName } from "./diagnostics.js";
import { labels } from "../dist/v1/schema.js";
import { previewContext } from "../dist/v1/execution.js";
import { ImpactList } from "./impact.js";
const h = React.createElement;
function Snapshot({ title, doc }) {
  const t = useText();
  let result;
  try {
    result = previewContext(doc);
  } catch {
    return h("p", null, title + " · " + t("invalid"));
  }
  const { profile, plan } = result;
  const fields = Object.keys(labels).map((k) =>
    localized(t, labels[k][profile.settings[k]]),
  );
  return h(
    "div",
    { style: { flex: "1 1 220px", minWidth: 0, overflowWrap: "anywhere" } },
    h("strong", null, title),
    h("p", null, plan.enabled ? fields.join(" · ") : t("disabled")),
    h(
      "p",
      null,
      t("globalPlan") +
        plan.used +
        " / " +
        plan.budget +
        " · " +
        localized(t, plan.costBasis),
    ),
    h(
      "small",
      null,
      t("activeRules") +
        " · " +
        (plan.active.map((id) => ruleName(t, id)).join(", ") || t("none")),
    ),
  );
}
export function Review({ before, after, showTitle = true }) {
  const t = useText();
  return h(
    "section",
    null,
    showTitle && h("h4", null, t("stepReview")),
    h(
      "div",
      { style: { display: "flex", flexWrap: "wrap", gap: 12 } },
      before && h(Snapshot, { title: t("beforeSave"), doc: before }),
      h(Snapshot, { title: t("afterSave"), doc: after }),
    ),
    before && h(ImpactList, { before, after }),
  );
}
