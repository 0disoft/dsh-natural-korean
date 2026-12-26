import React from "react";
import { useText, localized } from "./language.js";
import { ruleName } from "./diagnostics.js";
import { labels } from "../dist/v1/schema.js";
import { PreviewContext } from "./preview-context.js";
import { ImpactList } from "./impact.js";
const h = React.createElement;
function Snapshot({ title, doc, after = false }) {
  const resolve = React.useContext(PreviewContext);
  const t = useText();
  let result;
  try {
    result = resolve(doc);
  } catch {
    return h("p", null, title + " · " + t("invalid"));
  }
  const { profile, plan } = result;
  const fields = Object.keys(labels).map((k) =>
    localized(t, labels[k][profile.settings[k]]),
  );
  return h(
    "div",
    { className: "nk-snapshot" + (after ? " nk-snapshot-after" : "") },
    h("strong", null, title),
    h("p", null, plan.enabled ? fields.join(" · ") : t("disabled")),
    h(
      "p",
      { style: { fontVariantNumeric: "tabular-nums" } },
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
      { className: "nk-snapshots" },
      before && h(Snapshot, { title: t("beforeSave"), doc: before }),
      h(Snapshot, { title: t("afterSave"), doc: after, after: true }),
    ),
    before && h(ImpactList, { before, after }),
  );
}
