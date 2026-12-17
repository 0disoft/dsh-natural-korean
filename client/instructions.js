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
  const list = Array.isArray(items) ? items : [];
  if (basic) {
    const personal = list.find((i) => i?.id === "personal");
    return h(
      React.Fragment,
      null,
      h(Body, {
        title: "개인 지침 (선택)",
        placeholder: "예) 결론부터 짧게 알려 주세요.",
        value: personal?.text,
        set: (text) => write(editPersonal(list, text)),
      }),
      personal &&
        h(
          "small",
          null,
          personal.priority === "preferred"
            ? "선호 지침으로 저장합니다. 예산이 부족하면 생략될 수 있습니다."
            : "필수 지침으로 저장합니다. 예산이 부족하면 적용 전에 알려 드립니다.",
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
        textField("지침 이름", row?.id ?? "", (id) => replace(i, { id })),
        h(Body, {
          title: "지침 내용",
          value: row?.text,
          set: (text) => replace(i, { text }),
        }),
        select(
          "지침 우선순위",
          row?.priority ?? "required",
          { required: "필수", preferred: "선호" },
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
          " 하위 에이전트 위임 허용",
        ),
        btn("지침 삭제", () => write(list.filter((_, j) => i !== j))),
      ),
    ),
    btn("지침 추가", () =>
      write([...list, { id: "", text: "", priority: "preferred" }]),
    ),
  );
}
