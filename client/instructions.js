import { useText } from "./language.js";
import React from "react";
import { editPersonal, updateInstruction } from "./preferences.js";
const h = React.createElement;
function Body({ title, value, set, placeholder }) {
  return h(
    "label",
    { style: { display: "block", marginBlock: 10 } },
    title,
    h("textarea", {
      rows: placeholder ? 2 : 3,
      style: {
        display: "block",
        width: "100%",
        boxSizing: "border-box",
        color: "inherit",
        background: "var(--nk-fill)",
        border: 0,
        borderRadius: 4,
        padding: 8,
        marginTop: 4,
      },
      value: typeof value === "string" ? value : "",
      placeholder,
      onChange: (e) => set(e.target.value),
    }),
  );
}
export function Instructions({
  items,
  write,
  basic = false,
  select,
  btn,
  textField,
}) {
  const t = useText();
  const list = Array.isArray(items) ? items : [];
  if (basic) {
    const personal = list.find((i) => i?.id === "personal");
    return h(
      React.Fragment,
      null,
      h(Body, {
        title: t("personal"),
        placeholder: t("placeholder"),
        value: personal?.text,
        set: (text) => write(editPersonal(list, text)),
      }),
      personal &&
        h(
          "small",
          null,
          personal.priority === "preferred"
            ? t("preferredHint")
            : t("requiredHint"),
        ),
    );
  }
  const replace = (i, patch) => write(updateInstruction(list, i, patch));
  return h(
    React.Fragment,
    null,
    ...list.map((row, i) =>
      h(
        "fieldset",
        { key: i, className: "nk-entry" },
        textField(t("instructionName"), row?.id ?? "", (id) =>
          replace(i, { id }),
        ),
        h(Body, {
          title: t("body"),
          value: row?.text,
          set: (text) => replace(i, { text }),
        }),
        select(
          t("rank"),
          row?.priority ?? "required",
          { required: t("required"), preferred: t("preferred") },
          (priority) => replace(i, { priority }),
        ),
        h(
          "div",
          { className: "nk-entry-footer" },
          h(
            "label",
            { className: "nk-check" },
            h("input", {
              type: "checkbox",
              checked: !!row?.delegate,
              onChange: (e) => replace(i, { delegate: e.target.checked }),
            }),
            t("allowChild"),
          ),
          btn(t("deleteInstruction"), () =>
            write(list.filter((_, j) => i !== j)),
          ),
        ),
      ),
    ),
    h(
      "div",
      { className: "nk-btn-row" },
      btn(t("addInstruction"), () =>
        write([...list, { id: "", text: "", priority: "preferred" }]),
      ),
    ),
  );
}
