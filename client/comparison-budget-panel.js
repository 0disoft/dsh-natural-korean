import { Choices, BudgetMeter } from "./choice-ui.js";
import { budgetRange } from "../dist/v1/budget.js";
import { sourceLabel } from "./dictionary.js";
import { versionName, precisionCatalog } from "./precision.js";
import React from "react";
import { useText } from "./language.js";
import { ruleName } from "./diagnostics.js";
import { chooseComparison, comparisonBudgets } from "./comparison-budget.js";
const h = React.createElement;

function BudgetPicker({ rows, list, change, budget, focus, pick }) {
  const t = useText();
  const row =
    rows.find((r) => r.version === focus) ?? rows.find((r) => r.current);
  const name = (version) => versionName(t, "order", version);
  const template = precisionCatalog.order.templates[row.version];
  const warning = (r) =>
    ["precisionOmitted", "comparisonOverride"].includes(r.status);
  const items = rows.map((r) => ({
    id: r.version,
    title: name(r.version),
    note: h(
      "span",
      { className: warning(r) ? "nk-warning" : "" },
      [
        r.current && t("comparisonCurrent"),
        warning(r) && t(r.status),
        !warning(r) && r.used + " / " + r.budget,
      ]
        .filter(Boolean)
        .join(" · "),
    ),
  }));
  const details = [
    ["comparisonUsage", row.used + " / " + row.budget],
    ["comparisonLost", row.lost.map((id) => ruleName(t, id)).join(", ") || "—"],
    ["comparisonTerms", row.omitted],
    [
      "comparisonFull",
      row.fullBudget + (row.additional ? " (+" + row.additional + ")" : ""),
    ],
  ];
  return h(
    "div",
    { className: "nk-picker" },
    h(Choices, {
      label: t("comparisonPreview"),
      items,
      value: row.version,
      onChange: pick,
      vertical: true,
    }),
    h(
      "div",
      null,
      h(
        "div",
        { "aria-live": "polite", "aria-atomic": true },
        h("strong", null, name(row.version)),
        h(
          "div",
          { className: warning(row) ? "nk-warning" : "nk-positive" },
          t(row.status),
        ),
        template &&
          h(
            React.Fragment,
            null,
            h("p", { lang: "ko" }, template.text),
            h("p", { lang: "ko", className: "nk-reading" }, template.example),
          ),
        h(
          "dl",
          { className: "nk-facts" },
          ...details.map(([key, value]) =>
            h("div", { key }, h("dt", null, t(key)), h("dd", null, value)),
          ),
        ),
        h(BudgetMeter, { used: row.budget, limit: row.fullBudget }),
      ),
      h(
        "div",
        { className: "nk-btn-row" },
        h(
          "button",
          {
            type: "button",
            className: "nk-btn-primary",
            disabled: row.current,
            onClick: () =>
              change({ instructions: chooseComparison(list, row.version) }),
          },
          t(row.current ? "comparisonCurrent" : "useDraft"),
        ),
        !row.current &&
          row.status !== "comparisonOverride" &&
          row.additional > 0 &&
          row.fullBudget <= budgetRange.max &&
          h(
            "button",
            {
              type: "button",
              onClick: () => change(budget.patch(row.fullBudget)),
            },
            t("precisionFit").replace("{count}", row.fullBudget),
          ),
      ),
    ),
  );
}

export function ComparisonBudgetPanel({ checked, list, change, budget }) {
  const [view, setView] = React.useState("browse");
  const [focus, pick] = React.useState(undefined);
  const t = useText();
  const rows = React.useMemo(
    () => (checked?.valid ? comparisonBudgets(checked) : []),
    [checked],
  );
  return h(
    "section",
    null,
    h("h5", null, t("comparisonPreview")),
    rows.length
      ? h(
          React.Fragment,
          null,
          h(Choices, {
            label: t("comparisonPreview"),
            items: ["browse", "allRows"].map((id) => ({ id, title: t(id) })),
            value: view,
            onChange: setView,
          }),
          view === "browse"
            ? h(BudgetPicker, { rows, list, change, budget, focus, pick })
            : h(BudgetTable, { rows, list, change }),
        )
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
        ),
    h(Examples),
  );
}

function SubjectExample() {
  const t = useText();
  const [reverse, setReverse] = React.useState(false);
  return h(
    "section",
    null,
    h("h5", null, t("comparisonAttribution")),
    h(
      "div",
      { className: "nk-sample" },
      h("small", null, t("sample")),
      h(
        "p",
        { lang: "ko", className: "nk-sample-q", style: { marginTop: 4 } },
        "가반은 신청자 32명, 정원 30명입니다. 나반은 신청자 28명, 정원 30명입니다.",
      ),
      h(
        "p",
        { lang: "ko", "aria-live": "polite", className: "nk-sample-a" },
        reverse
          ? "나반의 신청자는 28명으로 가반의 32명보다 4명 적고, 정원은 두 반 모두 30명입니다."
          : "가반의 신청자는 32명으로 나반의 28명보다 4명 많고, 정원은 두 반 모두 30명입니다.",
      ),
      h(
        "div",
        { className: "nk-btn-row" },
        h(
          "button",
          {
            type: "button",
            className: "nk-btn-compact",
            onClick: () => setReverse((v) => !v),
          },
          t("comparisonSwap"),
        ),
      ),
    ),
  );
}

export function BudgetTable({ rows, list, change, inspect }) {
  const t = useText();
  const headers = [
    "precisionVersion",
    "comparisonUsage",
    "comparisonLost",
    "comparisonTerms",
    "comparisonFull",
  ];
  const body = rows.map((row) => {
    const name =
      inspect && !row.version
        ? t("inherit")
        : versionName(t, "order", row.version);
    const actionLabel = t(inspect ? "inspectCandidate" : "comparisonUse");
    const action = row.current
      ? h(
          "small",
          { className: "nk-row-status nk-row-status-on" },
          t("comparisonCurrent"),
        )
      : h(
          "button",
          {
            type: "button",
            className: "nk-btn-compact",
            "aria-label": actionLabel + " · " + name,
            onClick: () =>
              inspect
                ? inspect(row.version)
                : change({ instructions: chooseComparison(list, row.version) }),
          },
          actionLabel,
        );
    return h(
      "tr",
      {
        key: row.version ?? "off",
        "aria-current": row.current ? "true" : undefined,
      },
      h(
        "th",
        { scope: "row", style: { textAlign: "start" } },
        h(
          "div",
          { className: "nk-row-head" },
          h("span", { className: "nk-row-name" }, name),
          action,
        ),
        row.version &&
          h(
            "small",
            { className: "nk-row-example", lang: "ko" },
            precisionCatalog.order.templates[row.version].example,
          ),
      ),
      h(
        "td",
        { "data-label": t(headers[1]) },
        h("span", { className: "nk-usage-num" }, row.used + " / " + row.budget),
        h(
          "span",
          {
            className:
              "nk-row-status" +
              (row.status === "precisionIncluded" ? " nk-row-status-on" : ""),
          },
          row.overridden && t("comparisonOverride") + " · ",
          row.source && sourceLabel(t, row.source) + " · ",
          row.source &&
            (row.overridden || !row.version) &&
            (row.effective
              ? versionName(t, "order", row.effective)
              : t("custom")) + " · ",
          t(row.status),
        ),
      ),
      h(
        "td",
        { "data-label": t(headers[2]) },
        row.lost.map((id) => ruleName(t, id)).join(", ") || "—",
      ),
      h(
        "td",
        { className: "nk-num", "data-label": t(headers[3]) },
        row.omitted,
      ),
      h(
        "td",
        { className: "nk-num", "data-label": t(headers[4]) },
        row.fullBudget,
        row.additional > 0 &&
          h("span", { className: "nk-row-extra" }, "(+" + row.additional + ")"),
      ),
    );
  });
  const table = h(
    React.Fragment,
    null,
    h("small", null, t(inspect ? "scopeHint" : "comparisonHint")),
    h(
      "div",
      { className: "nk-table-wrap" },
      h(
        "table",
        {
          className: "nk-budget-table",
          "aria-label": t(inspect ? "scopeCandidates" : "comparisonPreview"),
        },
        h(
          "thead",
          null,
          h(
            "tr",
            null,
            ...headers.map((key) => h("th", { key, scope: "col" }, t(key))),
          ),
        ),
        h("tbody", null, ...body),
      ),
    ),
  );
  return table;
}
const Examples = React.memo(function Examples() {
  const t = useText();
  return h(
    React.Fragment,
    null,
    h(SubjectExample),
    h(
      "section",
      null,
      h("h5", null, t("comparisonPositions")),
      h("small", null, t("sample")),
      h(
        "p",
        { lang: "ko", style: { marginTop: 6 } },
        "가반은 나반보다 교실이 많고 학생은 적으며 교사 수는 같아요. 필수 표현은 ‘교실, 교사, 학생’입니다.",
      ),
      h(
        "div",
        { className: "nk-compare-cases" },
        h(
          "div",
          { className: "nk-compare-case" },
          h("strong", null, t("comparisonByCondition")),
          h(
            "p",
            { lang: "ko" },
            "“같은 항목부터, 그다음은 더 적은 항목을 써 줘.” → 가반은 나반과 교사 수가 같고, 학생은 더 적으며, 교실은 더 많습니다.",
          ),
        ),
        h(
          "div",
          { className: "nk-compare-case" },
          h("strong", null, t("comparisonByList")),
          h(
            "p",
            { lang: "ko" },
            "“필수 표현의 목록 순서대로 써 줘.” → 가반은 나반보다 교실이 더 많고, 교사 수는 같으며, 학생은 더 적습니다.",
          ),
        ),
      ),
    ),
  );
});
