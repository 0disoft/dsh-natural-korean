import React from "react";
import { useText } from "./language.js";
import { precisionCatalog, versionName } from "./precision.js";
import { scopedOption } from "./scoped-precision.js";

const h = React.createElement;
const sources = {
  global: "precisionGlobal",
  project: "projects",
  session: "sessions",
  profile: "profiles",
  parent: "precisionParent",
};

export function PrecisionSummary({ rows }) {
  const t = useText();
  if (!rows.length) return null;
  return h(
    "ul",
    { style: { paddingInlineStart: 20 } },
    ...rows.map(({ key, source, version, status }) =>
      h(
        "li",
        { key: key + source + status },
        [
          t("precision_" + key),
          version === null
            ? t("custom")
            : version && key !== "roles" && versionName(t, key, version),
          t(sources[source]),
          t(status),
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    ),
  );
}

export function ScopedPrecision({ items, write }) {
  const t = useText();
  if (Array.isArray(items) && !items.length)
    return h("p", null, t("precisionClearHelp"));
  return h(
    React.Fragment,
    null,
    h("p", null, t("precisionScopeHelp")),
    ...Object.keys(precisionCatalog).map((key) => {
      const { value, blocked, choose, versions, conflicts } = scopedOption(
        key,
        items,
      );
      return h(
        "div",
        { key, style: { marginBlock: 10 } },
        h(
          "label",
          null,
          t("scopePrefix") + t("precision_" + key) + " ",
          h(
            "select",
            {
              value,
              disabled: blocked,
              style: { maxWidth: "100%" },
              onChange: (e) => write(choose(e.target.value)),
            },
            h(
              "option",
              { value: "" },
              t(blocked ? "precisionUnavailable" : "inherit"),
            ),
            ...versions.map((v) =>
              h(
                "option",
                { key: v, value: v, disabled: conflicts.includes(v) },
                versionName(t, key, v),
              ),
            ),
          ),
        ),
        blocked &&
          h("small", { style: { display: "block" } }, t("precisionBlocked")),
        value &&
          h(
            "small",
            { lang: "ko", style: { display: "block" } },
            precisionCatalog[key].templates[value].example,
          ),
      );
    }),
  );
}
