import { versionName, precisionCatalog } from "./precision.js";
import React from "react";
import { useText } from "./language.js";
import { ruleName } from "./diagnostics.js";
import { chooseComparison, comparisonBudgets } from "./comparison-budget.js";
const h = React.createElement;

export function ComparisonBudgetPanel({ checked, list, change }) {
  const t = useText();
  const [open, setOpen] = React.useState(false);
  const rows = React.useMemo(
    () => (open && checked?.valid ? comparisonBudgets(checked) : []),
    [open, checked],
  );
  return h(
    "details",
    {
      style: { marginBlock: 8 },
      onToggle: (e) => setOpen(e.currentTarget.open),
    },
    h("summary", { style: { cursor: "pointer" } }, t("comparisonPreview")),
    open &&
      (rows.length
        ? h(BudgetTable, { rows, list, change })
        : h(
            "p",
            { role: "status" },
            t(
              !checked
                ? "calculating"
                : !checked.valid
                  ? "invalid"
                  : checked.valid.reset
                    ? "resetHelp"
                    : "disabled",
            ),
          )),
  );
}

function SubjectExample() {
  const t = useText();
  const [reverse, setReverse] = React.useState(false);
  return h(
    "details",
    { style: { marginBlock: 8 } },
    h("summary", { style: { cursor: "pointer" } }, t("comparisonAttribution")),
    h("small", null, t("sample")),
    h(
      "p",
      { lang: "ko" },
      "가반은 신청자 32명, 정원 30명입니다. 나반은 신청자 28명, 정원 30명입니다.",
    ),
    h(
      "button",
      { type: "button", onClick: () => setReverse((v) => !v) },
      t("comparisonSwap"),
    ),
    h(
      "p",
      { lang: "ko", "aria-live": "polite" },
      reverse
        ? "나반의 신청자는 28명으로 가반의 32명보다 4명 적고, 정원은 두 반 모두 30명입니다."
        : "가반의 신청자는 32명으로 나반의 28명보다 4명 많고, 정원은 두 반 모두 30명입니다.",
    ),
  );
}

function BudgetTable({ rows, list, change }) {
  const t = useText();
  const cell = {
    padding: "6px 8px",
    textAlign: "start",
    verticalAlign: "top",
    borderBottom: "1px solid #8885",
  };
  const headers = [
    "precisionVersion",
    "comparisonUsage",
    "comparisonLost",
    "comparisonTerms",
    "comparisonFull",
  ];
  const body = rows.map((row) => {
    const name = versionName(t, "order", row.version);
    const action = row.current
      ? h("small", null, t("comparisonCurrent"))
      : h(
          "button",
          {
            type: "button",
            "aria-label": t("comparisonUse") + " · " + name,
            onClick: () =>
              change({ instructions: chooseComparison(list, row.version) }),
          },
          t("comparisonUse"),
        );
    return h(
      "tr",
      {
        key: row.version ?? "off",
        style: row.current ? { background: "#7181f51a" } : undefined,
      },
      h(
        "th",
        { scope: "row", style: cell },
        name,
        h("br"),
        action,
        row.version &&
          h(
            "details",
            { style: { fontWeight: "normal" } },
            h(
              "summary",
              { style: { cursor: "pointer" } },
              t("precisionExample"),
            ),
            h(
              "small",
              { lang: "ko" },
              precisionCatalog.order.templates[row.version].example,
            ),
          ),
      ),
      h(
        "td",
        { style: cell },
        row.used + " / " + row.budget,
        h("br"),
        t(row.status),
      ),
      h(
        "td",
        { style: cell },
        row.lost.map((id) => ruleName(t, id)).join(", ") || "—",
      ),
      h("td", { style: cell }, row.omitted),
      h(
        "td",
        { style: cell },
        row.fullBudget,
        row.additional > 0 &&
          h(
            "small",
            { style: { display: "block" } },
            "(+" + row.additional + ")",
          ),
      ),
    );
  });
  return h(
    React.Fragment,
    null,
    h("small", null, t("comparisonHint")),
    h(SubjectExample),
    h(
      "details",
      { style: { marginBlock: 8 } },
      h("summary", { style: { cursor: "pointer" } }, t("comparisonPositions")),
      h("small", null, t("sample")),
      h(
        "p",
        { lang: "ko" },
        "가반은 나반보다 교실이 많고 학생은 적으며 교사 수는 같아요. 필수 표현은 ‘교실, 교사, 학생’입니다.",
      ),
      h("strong", null, t("comparisonByCondition")),
      h(
        "p",
        { lang: "ko" },
        "“같은 항목부터, 그다음은 더 적은 항목을 써 줘.” → 가반은 나반과 교사 수가 같고, 학생은 더 적으며, 교실은 더 많습니다.",
      ),
      h("strong", null, t("comparisonByList")),
      h(
        "p",
        { lang: "ko" },
        "“필수 표현의 목록 순서대로 써 줘.” → 가반은 나반보다 교실이 더 많고, 교사 수는 같으며, 학생은 더 적습니다.",
      ),
    ),
    h(
      "div",
      { style: { overflowX: "auto" } },
      h(
        "table",
        {
          style: {
            fontSize: "0.9em",
            width: "100%",
            borderCollapse: "collapse",
          },
          "aria-label": t("comparisonPreview"),
        },
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            ...headers.map((key) =>
              h("th", { key, scope: "col", style: cell }, t(key)),
            ),
          ),
        ),
        h("tbody", null, ...body),
      ),
    ),
  );
}
