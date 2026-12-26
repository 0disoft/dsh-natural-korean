import { sourceLabel } from "./dictionary.js";
import { useText } from "./language.js";
import React from "react";
const h = React.createElement;
const omitted = (reason) =>
  reason === "termSkipped" || reason === "listSkipped";

function Filter({ active, toggle }) {
  const t = useText();
  return h(
    "label",
    { className: "nk-check" },
    h("input", {
      type: "checkbox",
      checked: active,
      onChange: (e) => toggle(e.target.checked),
    }),
    t("onlyOmitted"),
  );
}

export function TermPreview({ result }) {
  const t = useText();
  const [only, toggle] = React.useState(false);
  if (!result?.terms) return null;
  const { profile, terms } = result;
  const filter = terms.some(omitted);
  return h(
    React.Fragment,
    null,
    h(
      "p",
      null,
      t("glossarySource"),
      " ",
      sourceLabel(t, profile.sources.glossary),
    ),
    filter && h(Filter, { active: only, toggle }),
    h(
      "ol",
      { style: { overflowWrap: "anywhere" } },
      profile.glossary.map(({ term, translation }, i) =>
        only && filter && !omitted(terms[i])
          ? null
          : h(
              "li",
              { key: i, value: i + 1 },
              term,
              translation && " → " + translation,
              " · ",
              t(terms[i]),
            ),
      ),
    ),
  );
}

export function Glossary({
  result,
  template,
  items,
  policy,
  setPolicy,
  write,
  select,
  btn,
  textField,
}) {
  const t = useText();
  const rows = Array.isArray(items) ? items : [];
  const [only, toggle] = React.useState(false);
  const terms =
    items !== undefined && rows.length === result?.terms?.length
      ? result.terms
      : null;
  const filter = terms?.some(omitted);
  const replace = (i, value) =>
    write(rows.map((r, j) => (i === j ? value : r)));
  return h(
    React.Fragment,
    null,
    items === undefined
      ? result?.terms && h("p", null, t("glossaryInherited"))
      : h("p", null, t("glossaryLocal")),
    h("p", null, t("glossaryHint")),
    select(
      t("glossaryPolicy"),
      policy ?? "",
      {
        "": t("inherit"),
        all: t("glossaryAll"),
        styleFirst: t("styleFirst"),
        priority: t("priorityTerms"),
      },
      (value) => setPolicy(value || undefined),
    ),
    h(
      "small",
      { style: { display: "block", marginBottom: 10 } },
      t("priorityHint"),
    ),
    template && h("p", null, t("templateTerms")),
    items === undefined && h(TermPreview, { result }),
    filter && h(Filter, { active: only, toggle }),
    ...rows.map((row, i) =>
      only && filter && !omitted(terms[i])
        ? null
        : h(
            "fieldset",
            { key: i, className: "nk-entry" },
            h(
              "legend",
              null,
              t("term") + (i + 1),
              terms && " · " + t(terms[i]),
            ),
            textField(t("source"), row?.term ?? "", (term) =>
              replace(i, { ...row, term }),
            ),
            select(
              t("notation"),
              row?.translation === undefined ? "keep" : "translate",
              { keep: t("keep"), translate: t("translate") },
              (mode) =>
                replace(i, {
                  ...row,
                  translation: mode === "keep" ? undefined : "",
                }),
            ),
            row?.translation !== undefined &&
              textField(t("translation"), row.translation, (translation) =>
                replace(i, { ...row, translation }),
              ),
            h(
              "div",
              { className: "nk-entry-footer" },
              h(
                "label",
                { className: "nk-check" },
                h("input", {
                  type: "checkbox",
                  checked: row?.important === true,
                  onChange: (e) =>
                    replace(i, {
                      ...row,
                      important: e.target.checked || undefined,
                    }),
                }),
                t("importantTerm"),
              ),
              btn(t("deleteTerm"), () => write(rows.filter((_, j) => j !== i))),
            ),
          ),
    ),
    h(
      "div",
      { className: "nk-btn-row" },
      btn(
        t("addTerm"),
        () => {
          toggle(false);
          write([...rows, { term: "" }]);
        },
        rows.length >= 64,
      ),
      btn(t("inheritTerms"), () => write(undefined), items === undefined),
      btn(t("clearTerms"), () => write([]), items?.length === 0),
    ),
  );
}
