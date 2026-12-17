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
      rows: 3,
      style: {
        display: "block",
        width: "100%",
        boxSizing: "border-box",
        color: "inherit",
        background: "transparent",
        border: "1px solid #8887",
        borderRadius: 6,
        padding: 8,
        marginTop: 4,
      },
      value: value ?? "",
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
        { key: i },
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
          "label",
          null,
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
    btn(t("addInstruction"), () =>
      write([...list, { id: "", text: "", priority: "preferred" }]),
    ),
  );
}
