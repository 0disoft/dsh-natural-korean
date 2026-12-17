import React from "react";
const h = React.createElement;
export function Glossary({ items, write, select, btn, textField }) {
  const rows = Array.isArray(items) ? items : [];
  const replace = (i, value) =>
    write(rows.map((r, j) => (i === j ? value : r)));
  return h(
    React.Fragment,
    null,
    h(
      "p",
      null,
      items === undefined
        ? "상위 용어집을 따릅니다."
        : "이 범위의 목록이 상위 용어집을 대체합니다.",
    ),
    h(
      "p",
      null,
      "사용자 요청이 우선이며 코드·명령·인용은 보존합니다. 적용 결과 미리보기에서 용어집 비용과 예산 초과 여부를 확인하세요.",
    ),
    ...rows.map((row, i) =>
      h(
        "fieldset",
        { key: i },
        h("legend", null, "용어 " + (i + 1)),
        textField("원어", row?.term ?? "", (term) =>
          replace(i, { ...row, term }),
        ),
        select(
          "표기 방식",
          row?.translation === undefined ? "keep" : "translate",
          { keep: "원문 유지", translate: "선호 번역" },
          (mode) =>
            replace(i, {
              term: row?.term,
              translation: mode === "keep" ? undefined : "",
            }),
        ),
        row?.translation !== undefined &&
          textField("선호 표현", row.translation, (translation) =>
            replace(i, { ...row, translation }),
          ),
        btn("용어 삭제", () => write(rows.filter((_, j) => j !== i))),
      ),
    ),
    btn("용어 추가", () => write([...rows, { term: "" }]), rows.length >= 64),
    btn("상위 용어집 상속", () => write(undefined), items === undefined),
    btn("용어집 비우기", () => write([]), items?.length === 0),
  );
}
