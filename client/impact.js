import React from "react";
import { impactPage } from "../dist/v1/impact.js";
import { analyze } from "./analysis.js";
const h = React.createElement;
const labels = {
  output: "지침 변경",
  settings: "설정만 변경",
  conditional: "부모 위임 시 확인",
  potential: "현재 미적용",
};
const size = 50;
export function ImpactList({ before, after }) {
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
    return h("p", { role: "status" }, "변경 범위 계산 중…");
  const { groups, count, done, warning } = state;
  if (warning) return h("p", { role: "alert" }, "영향 분석 생략 · " + warning);
  if (!count)
    return done ? null : h("p", { role: "status" }, "변경 범위 계산 중…");
  const start = page * size;
  const rows = open ? impactPage(groups, start, size) : [];
  return h(
    "details",
    { onToggle: (e) => setOpen(e.currentTarget.open) },
    h(
      "summary",
      null,
      "변경되는 범위 " + count + "곳" + (done ? "" : " · 계산 중…"),
    ),
    open &&
      count > size &&
      h(
        "nav",
        { "aria-label": "변경 범위 페이지" },
        h(
          "button",
          {
            type: "button",
            disabled: page === 0,
            onClick: () => setPage(page - 1),
          },
          "이전 범위",
        ),
        " " + (start + 1) + "–" + (start + rows.length) + " / " + count + " ",
        h(
          "button",
          {
            type: "button",
            disabled: start + size >= count,
            onClick: () => setPage(page + 1),
          },
          "다음 범위",
        ),
      ),
    ...rows.map((c, i) =>
      h(
        "p",
        { key: start + i },
        [
          c.scope,
          ...c.origins.map(
            (origin) =>
              (origin === "main" ? "기본" : "하위") +
              " · " +
              labels[c.effects[origin]],
          ),
          ...c.fields,
          ...c.rules,
        ].join(" · "),
      ),
    ),
  );
}
