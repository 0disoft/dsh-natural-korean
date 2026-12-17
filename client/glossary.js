import { useText } from "./language.js";
import React from "react";
const h = React.createElement;
export function Glossary({ items, write, select, btn, textField }) {
  const t = useText();
  const rows = Array.isArray(items) ? items : [];
  const replace = (i, value) =>
    write(rows.map((r, j) => (i === j ? value : r)));
  return h(
    React.Fragment,
    null,
    h(
      "p",
      null,
      items === undefined ? t("glossaryInherited") : t("glossaryLocal"),
    ),
    h("p", null, t("glossaryHint")),
    ...rows.map((row, i) =>
      h(
        "fieldset",
        { key: i },
        h("legend", null, t("term") + (i + 1)),
        textField(t("source"), row?.term ?? "", (term) =>
          replace(i, { ...row, term }),
        ),
        select(
          t("notation"),
          row?.translation === undefined ? "keep" : "translate",
          { keep: t("keep"), translate: t("translate") },
          (mode) =>
            replace(i, {
              term: row?.term,
              translation: mode === "keep" ? undefined : "",
            }),
        ),
        row?.translation !== undefined &&
          textField(t("translation"), row.translation, (translation) =>
            replace(i, { ...row, translation }),
          ),
        btn(t("deleteTerm"), () => write(rows.filter((_, j) => j !== i))),
      ),
    ),
    btn(t("addTerm"), () => write([...rows, { term: "" }]), rows.length >= 64),
    btn(t("inheritTerms"), () => write(undefined), items === undefined),
    btn(t("clearTerms"), () => write([]), items?.length === 0),
  );
}
