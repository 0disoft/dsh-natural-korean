import React from "react";
const h = React.createElement;

export function Choices({ label, items, value, onChange, vertical = false }) {
  return h(
    "div",
    {
      role: "group",
      "aria-label": label,
      className: vertical ? "nk-options nk-stacked" : "nk-options",
    },
    ...items.map(({ id, title, note }) =>
      h(
        "button",
        {
          type: "button",
          key: id ?? "off",
          "aria-pressed": value === id,
          onClick: () => onChange(id),
        },
        title,
        note && h("small", null, note),
      ),
    ),
  );
}

export function BudgetMeter({ used, limit }) {
  return h(
    "div",
    { className: "nk-meter", "aria-hidden": true },
    h("span", {
      style: { width: Math.min(100, (100 * used) / Math.max(1, limit)) + "%" },
    }),
  );
}
