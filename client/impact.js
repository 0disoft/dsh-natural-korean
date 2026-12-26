import { describe, ruleName } from "./diagnostics.js";
import { useText } from "./language.js";
import React from "react";
import { ScopeComparison } from "./scope-comparison.js";
import { impactPageContexts } from "../dist/v1/impact.js";
import { analyze, impactPageSize as size } from "./analysis.js";
const h = React.createElement;
const labelsFor = (t) => ({
  output: t("output"),
  settings: t("settings"),
  conditional: t("conditional"),
  potential: t("potential"),
});
export function ImpactList({ before, after }) {
  const t = useText(),
    labels = labelsFor(t);
  const [state, setState] = React.useState(null);

  const [page, setPage] = React.useState(0);
  React.useEffect(() => {
    setPage(0);

    return analyze(before, after, (data) =>
      setState({ before, after, ...data }),
    );
  }, [before, after]);
  if (state?.before !== before || state?.after !== after)
    return h("p", { role: "status" }, t("calculating"));
  const { groups, count, done, warning } = state;
  if (warning)
    return h(
      "p",
      { role: "alert" },
      t("warning") + describe(t, state.diagnostics),
    );
  if (!count) return done ? null : h("p", { role: "status" }, t("calculating"));
  const start = page * size;
  const rows = impactPageContexts(groups, start, size);
  return h(
    "section",
    null,
    h(
      "h5",
      { "data-nk-impact": "" },
      t("affected").replace("{count}", count) + (done ? "" : t("progress")),
    ),
    count > size &&
      h(
        "nav",
        { "aria-label": t("pages"), className: "nk-pager" },
        h(
          "button",
          {
            type: "button",
            className: "nk-btn-compact",
            disabled: page === 0,
            onClick: () => setPage(page - 1),
          },
          t("prev"),
        ),
        h(
          "span",
          null,
          start + 1 + "–" + (start + rows.length) + " / " + count,
        ),
        h(
          "button",
          {
            type: "button",
            className: "nk-btn-compact",
            disabled: start + size >= count,
            onClick: () => setPage(page + 1),
          },
          t("next"),
        ),
      ),
    ...rows.map(({ change: c, header }, i) =>
      h(
        ScopeRow,
        {
          key: start + i,
          before,
          after,
          header,
          origins: c.origins,
          single: done && count === 1,
        },
        [
          c.scope,
          ...c.origins.map(
            (origin) =>
              (origin === "main" ? t("main") : t("sub")) +
              " · " +
              labels[c.effects[origin]],
          ),
          ...c.fields.map(
            (key) =>
              t(
                {
                  children: "child",
                  instructions: "globalInstructions",
                  budget: "total",
                  enabled: "enable",
                  costModel: "cost",
                  sources: "sourceInfo",
                  chain: "scopeOrder",
                  experiment: "variantTest",
                }[key] ?? key,
              ) ?? key,
          ),
          ...c.rules.map((id) => ruleName(t, id)),
        ].join(" · "),
      ),
    ),
  );
}

function ScopeRow({ before, after, header, origins, children, single }) {
  const [open, setOpen] = React.useState(false);
  if (single)
    return h(
      "section",
      { className: "nk-scope-row" },
      h("h5", null, children),
      h(ScopeComparison, { before, after, header, origins }),
    );
  return h(
    "details",
    {
      className: "nk-scope-row",
      onToggle: (e) => setOpen(e.currentTarget.open),
    },
    h("summary", null, children),
    open && h(ScopeComparison, { before, after, header, origins }),
  );
}
