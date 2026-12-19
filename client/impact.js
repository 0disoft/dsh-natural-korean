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
  const [open, setOpen] = React.useState(false);
  const [page, setPage] = React.useState(0);
  React.useEffect(() => {
    setPage(0);
    setOpen(false);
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
  const rows = open ? impactPageContexts(groups, start, size) : [];
  return h(
    "details",
    { onToggle: (e) => setOpen(e.currentTarget.open) },
    h(
      "summary",
      null,
      t("affected").replace("{count}", count) + (done ? "" : t("progress")),
    ),
    open &&
      count > size &&
      h(
        "nav",
        { "aria-label": t("pages") },
        h(
          "button",
          {
            type: "button",
            disabled: page === 0,
            onClick: () => setPage(page - 1),
          },
          t("prev"),
        ),
        " " + (start + 1) + "–" + (start + rows.length) + " / " + count + " ",
        h(
          "button",
          {
            type: "button",
            disabled: start + size >= count,
            onClick: () => setPage(page + 1),
          },
          t("next"),
        ),
      ),
    ...rows.map(({ change: c, header }, i) =>
      h(
        ScopeRow,
        { key: start + i, before, after, header, origins: c.origins },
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

function ScopeRow({ before, after, header, origins, children }) {
  const [open, setOpen] = React.useState(false);
  return h(
    "details",
    {
      style: { marginBlock: 8, overflowWrap: "anywhere" },
      onToggle: (e) => setOpen(e.currentTarget.open),
    },
    h("summary", { style: { cursor: "pointer" } }, children),
    open && h(ScopeComparison, { before, after, header, origins }),
  );
}
