import React from "react";
import { dictionaries, languages, languageOf } from "./dictionary.js";
export { localized, optionLabels } from "./dictionary.js";
const h = React.createElement;
const Language = React.createContext("ko");
const panelStyles = `
  [data-nk-panel] {
    color-scheme: light;
    --nk-text: var(--dsw-alias-label-primary, CanvasText);
    --nk-base: var(--dsw-alias-bg-base, Canvas);
    --nk-mid: color-mix(in srgb, var(--nk-text) 78%, var(--nk-base));
    --nk-muted: color-mix(in srgb, var(--nk-text) 62%, var(--nk-base));
    --nk-fill: color-mix(in srgb, var(--nk-text) 7%, var(--nk-base));
    --nk-surface: color-mix(in srgb, var(--nk-text) 3.5%, var(--nk-base));
    --nk-row-hover: color-mix(in srgb, var(--nk-text) 4%, transparent);
    color: var(--nk-text);
    overflow-wrap: anywhere;
    line-height: 1.6;
    max-width: 720px;
    margin-inline: 0;
  }
  [role="dialog"] [data-nk-panel] {
    --nk-base: var(--dsw-alias-bg-layer-2, Canvas);
  }
  body[data-ds-dark-theme] [data-nk-panel] { color-scheme: dark; }
  [data-nk-panel] :is(input, select, textarea, button) {
    box-sizing: border-box;
    max-width: 100%;
    font: inherit;
    line-height: 1.5;
    color: inherit;
    background: var(--nk-fill);
    border: 0;
    border-radius: 4px;
    box-shadow: none;
    scroll-margin-block: 16px 112px;
  }
  [data-nk-panel] :is(input:not([type=checkbox]), select, button, textarea) { padding: 6px 10px; }
  [data-nk-panel] :is(button, select, summary) { cursor: pointer; }
  [data-nk-panel] :is(select, option) { color: CanvasText; background-color: Canvas; }
  [data-nk-panel] select { background-color: light-dark(#f2f3f4, #242528); }
  [data-nk-panel] button:hover:not(:disabled) { background-color: color-mix(in srgb, var(--nk-text) 13%, var(--nk-base)); }
  [data-nk-panel] :is(select, option, button):disabled { color: GrayText; cursor: default; }
  [data-nk-panel] :focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  [data-nk-panel] :is(h3, h4, h5) { color: var(--nk-text); font-size: 1em; font-weight: 650; margin: 24px 0 8px; line-height: 1.5; }
  [data-nk-panel] h3 { font-size: 1.125em; font-weight: 700; }
  [data-nk-panel] h4 { margin-top: 44px; margin-bottom: 8px; font-size: 1.05em; font-weight: 700; scroll-margin-top: 16px; }
  [data-nk-panel] h5 { margin-top: 26px; margin-bottom: 6px; font-size: 0.97em; font-weight: 650; scroll-margin-top: 16px; }
  [data-nk-panel] .nk-start { margin-top: 22px; }
  [data-nk-panel] :is(p, pre, small) { max-inline-size: 68ch; line-height: 1.65; margin: 4px 0; text-wrap: pretty; }
  [data-nk-panel] :is(p, pre) { color: var(--nk-mid); }
  [data-nk-panel] small { color: var(--nk-muted); font-size: 0.9em; line-height: 1.58; }
  [data-nk-panel] [role=alert], [data-nk-panel] [role=status] { color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-alert { font-family: inherit; background: var(--nk-surface); padding: 12px 14px; border-radius: 6px; margin-top: 12px; color: var(--nk-text); white-space: pre-wrap; }
  [data-nk-panel] fieldset { min-width: 0; padding: 0; margin: 12px 0; border: 0; }
  [data-nk-panel] legend { padding: 0; }
  [data-nk-panel] input[type=checkbox] { margin: 0; vertical-align: middle; flex-shrink: 0; }
  [data-nk-panel] .nk-check { display: flex; align-items: center; gap: 8px; margin-block: 10px; line-height: 1.55; }
  [data-nk-panel] .nk-choice { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px 14px; padding-block: 4px; margin-block: 2px; border-radius: 4px; }
  [data-nk-panel] .nk-choice :is(select, input:not([type=checkbox])) { flex: 0 1 290px; width: min(50%, 290px); min-width: 168px; }
  [data-nk-panel] .nk-choice input::placeholder { color: var(--nk-muted); opacity: 1; }
  [data-nk-panel] .nk-choice + small { display: block; margin: 2px 0 10px; }
  [data-nk-panel] .nk-btn-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
  [data-nk-panel] .nk-btn-compact { padding: 3px 9px; font-size: 0.86em; line-height: 1.4; white-space: nowrap; flex-shrink: 0; }
  [data-nk-panel] .nk-btn-primary { background: var(--nk-text); color: var(--nk-base); font-weight: 600; }
  [data-nk-panel] .nk-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--nk-text) 88%, var(--nk-base)); }
  [data-nk-panel] .nk-btn-primary:disabled { background: var(--nk-fill); color: var(--nk-muted); opacity: 0.9; }
  [data-nk-panel] .nk-sample,
  [data-nk-panel] .nk-entry,
  [data-nk-panel] .nk-compare-case,
  [data-nk-panel] .nk-code-preview { margin-block: 18px; padding: 14px 16px; border-radius: 6px; background: var(--nk-surface); }
  [data-nk-panel] .nk-sample > small:first-child { display: block; margin-top: 0; margin-bottom: 6px; }
  [data-nk-panel] .nk-sample .nk-sample-q { margin-top: 10px; color: var(--nk-muted); font-size: 0.94em; }
  [data-nk-panel] .nk-sample .nk-sample-a { margin-top: 6px; margin-bottom: 0; color: var(--nk-text); }
  [data-nk-panel] .nk-entry { margin-block: 12px; padding-block: 12px; }
  [data-nk-panel] .nk-entry > legend { font-weight: 600; color: var(--nk-text); margin-bottom: 6px; }
  [data-nk-panel] .nk-entry-footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
  [data-nk-panel] .nk-entry-footer .nk-check { margin-block: 0; }
  [data-nk-panel] .nk-code-preview { font-family: inherit; font-size: 0.93em; color: var(--nk-text); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; margin-block: 10px 16px; }
  [data-nk-panel] .nk-compare-cases { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
  [data-nk-panel] .nk-compare-case { margin-block: 0; padding: 12px 14px; }
  [data-nk-panel] .nk-compare-case strong { display: block; color: var(--nk-text); font-weight: 650; margin-bottom: 4px; }
  [data-nk-panel] .nk-compare-case p { margin: 0; color: var(--nk-mid); }
  [data-nk-panel] .nk-precision-lead { margin-bottom: 14px; }
  [data-nk-panel] .nk-precision-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; align-items: start; margin-block: 14px; }
  [data-nk-panel] .nk-precision-item > input[type=checkbox] { margin-top: 4px; }
  [data-nk-panel] .nk-precision-body { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  [data-nk-panel] .nk-precision-title { font-weight: 600; color: var(--nk-text); line-height: 1.5; }
  [data-nk-panel] .nk-precision-body .nk-choice { margin-block: 4px 2px; }
  [data-nk-panel] .nk-precision-body small { margin: 0; }
  [data-nk-panel] .nk-precision-body [role=status] { margin-top: 2px; color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-fit { margin-top: 12px; }
  [data-nk-panel] .nk-heading, [data-nk-panel] .nk-actions, [data-nk-panel] .nk-buttons, [data-nk-panel] .nk-jump { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  [data-nk-panel] .nk-heading { justify-content: space-between; margin: 12px 0 8px; }
  [data-nk-panel] .nk-session { display: block; margin-bottom: 10px; }
  [data-nk-panel] .nk-jump { column-gap: 20px; margin-bottom: 6px; }
  [data-nk-panel] .nk-jump button { padding: 2px 0; background: transparent; color: var(--nk-muted); font-size: 0.92em; text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--nk-text) 28%, transparent); text-underline-offset: 4px; }
  [data-nk-panel] .nk-jump button:hover { background: transparent; color: var(--nk-text); text-decoration-color: currentColor; }
  [data-nk-panel] .nk-actions { justify-content: space-between; padding-block: 12px; margin-top: 24px; background: var(--nk-base); }
  [data-nk-panel] .nk-usage { flex: 1 1 160px; font-size: 0.92em; font-variant-numeric: tabular-nums; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  [data-nk-panel] .nk-usage button { background: transparent; text-decoration: underline; text-underline-offset: 3px; padding: 0; color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-usage button:hover { background: transparent; opacity: 0.82; }
  [data-nk-panel] .nk-row-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px 6px; }
  [data-nk-panel] .nk-row-name { color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-row-example { display: block; margin-top: 5px; font-weight: 400; color: var(--nk-muted); line-height: 1.5; }
  [data-nk-panel] .nk-row-status { display: block; margin-top: 2px; font-size: 0.88em; color: var(--nk-muted); font-weight: 400; }
  [data-nk-panel] .nk-row-status-on { color: var(--nk-text); }
  [data-nk-panel] .nk-row-extra { display: block; margin-top: 2px; font-size: 0.88em; color: var(--nk-muted); }
  [data-nk-panel] .nk-num { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
  [data-nk-panel]:lang(ko), [data-nk-panel] :lang(ko) { word-break: keep-all; }
  [data-nk-panel] .nk-table-wrap { overflow-x: auto; margin-top: 10px; }
  [data-nk-panel] .nk-budget-table { width: 100%; min-width: 34em; border-collapse: collapse; table-layout: fixed; font-size: 0.89em; }
  [data-nk-panel] .nk-budget-table thead { background: var(--nk-surface); }
  [data-nk-panel] .nk-budget-table thead th { color: var(--nk-muted); font-weight: 600; font-size: 0.92em; line-height: 1.45; text-wrap: balance; padding: 8px; text-align: start; vertical-align: bottom; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(1) { width: 46%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(2) { width: 18%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(3) { width: 17%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(4) { width: 8%; text-align: end; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(5) { width: 11%; text-align: end; }
  [data-nk-panel] .nk-budget-table tbody :is(th, td) { padding: 8px 6px; vertical-align: top; line-height: 1.52; font-variant-numeric: tabular-nums; color: var(--nk-mid); }
  [data-nk-panel] .nk-budget-table tbody tr:nth-child(even) { background: color-mix(in srgb, var(--nk-text) 2%, transparent); }
  [data-nk-panel] .nk-budget-table tbody tr[aria-current] { background: var(--nk-fill); }
  [data-nk-panel] .nk-budget-table tbody tr[aria-current] td { color: var(--nk-text); }
  [data-nk-panel] .nk-budget-table .nk-usage-num { white-space: nowrap; font-weight: 550; color: var(--nk-text); }
  [data-nk-panel] .nk-decisions { width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: 0.92em; }
  [data-nk-panel] .nk-decisions td { padding: 4px 8px; line-height: 1.5; vertical-align: top; color: var(--nk-muted); }
  [data-nk-panel] .nk-decisions tr td:first-child { padding-inline-start: 0; width: 46%; }
  [data-nk-panel] .nk-decisions tr td:last-child { padding-inline-end: 0; width: 14%; text-align: end; font-variant-numeric: tabular-nums; }
  [data-nk-panel] .nk-decisions tr[data-nk-state="selected"] td { color: var(--nk-mid); }
  [data-nk-panel] .nk-decisions tr[data-nk-state="selected"] td:first-child { color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-decisions tr[data-nk-state="budget"] td { color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-preview-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; margin: 14px 0 6px; }
  [data-nk-panel] .nk-preview-head strong { font-variant-numeric: tabular-nums; color: var(--nk-text); }
  [data-nk-panel] .nk-preview-head span { color: var(--nk-muted); font-size: 0.92em; }
  [data-nk-panel] .nk-snapshots { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-block: 12px; }
  [data-nk-panel] .nk-snapshot { min-width: 0; padding: 12px 14px; border-radius: 6px; background: var(--nk-surface); overflow-wrap: anywhere; }
  [data-nk-panel] .nk-snapshot-after { background: var(--nk-fill); }
  [data-nk-panel] .nk-snapshot strong { color: var(--nk-text); }
  [data-nk-panel] .nk-list { padding-inline-start: 18px; margin: 8px 0 14px; line-height: 1.6; }
  [data-nk-panel] .nk-list li { margin-block: 4px; color: var(--nk-mid); }
  [data-nk-panel] .nk-empty-hint { color: var(--nk-muted); font-size: 0.92em; margin: 6px 0; }
  [data-nk-panel] .nk-inline-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-block: 6px; }
  [data-nk-panel] .nk-pager { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-block: 8px; font-size: 0.9em; color: var(--nk-muted); font-variant-numeric: tabular-nums; }
  [data-nk-panel] details { margin: 14px 0; }
  [data-nk-panel] summary { color: var(--nk-mid); font-weight: 550; padding-block: 4px; }
  [data-nk-panel] summary:hover { color: var(--nk-text); }
  [data-nk-panel] .nk-scope-row { margin-block: 6px; padding: 4px 0; }
  @media (hover: hover) and (min-width: 520px) {
    [data-nk-panel] .nk-choice { margin-inline: -8px; padding-inline: 8px; }
    [data-nk-panel] :is(.nk-precision-body, .nk-sample, .nk-entry) .nk-choice { margin-inline: 0; padding-inline: 0; }
    [data-nk-panel] .nk-choice:hover { background: var(--nk-row-hover); }
    [data-nk-panel] :is(.nk-precision-body, .nk-sample, .nk-entry) .nk-choice:hover { background: transparent; }
    [data-nk-panel] .nk-decisions tbody tr:hover { background: var(--nk-row-hover); }
  }
  @media (min-width: 520px) {
    [data-nk-panel] .nk-sample,
    [data-nk-panel] .nk-entry,
    [data-nk-panel] .nk-compare-case,
    [data-nk-panel] .nk-code-preview,
    [data-nk-panel] .nk-alert { margin-inline: -16px; }
    [data-nk-panel] .nk-budget-table thead th:first-child,
    [data-nk-panel] .nk-budget-table tbody th:first-child { padding-inline-start: 10px; }
  }
  @media (min-height: 520px) {
    [data-nk-panel] .nk-actions { position: sticky; bottom: 0; z-index: 1; }
    [data-nk-panel] .nk-actions::before { content: ""; position: absolute; inset: auto 0 100%; height: 28px; background: linear-gradient(to bottom, transparent, var(--nk-base)); pointer-events: none; }
    [data-nk-panel] .nk-actions::after { content: ""; position: absolute; inset: 100% 0 auto; height: 48px; background: var(--nk-base); pointer-events: none; }
    [role="dialog"] [data-nk-panel] .nk-actions::after { height: 24px; }
  }
`;
const key = "dsh-natural-korean.ui-language";
function initial() {
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(dictionaries, saved)) return saved;
  } catch {}
  return languageOf(document.documentElement.lang || navigator.language);
}
export function useText() {
  const locale = React.useContext(Language);
  return (id) => dictionaries[locale][id] ?? dictionaries.ko[id];
}
export function LanguagePicker({ children }) {
  const [language, set] = React.useState(initial);
  return h(
    Language.Provider,
    { value: language },
    h(
      "div",
      { "data-nk-panel": "", lang: language === "zh" ? "zh-Hans" : language },
      h("style", null, panelStyles),
      h(
        "div",
        { className: "nk-heading" },
        h("h3", { style: { margin: 0 } }, dictionaries[language].heading),
        h(
          "label",
          {
            style: {
              display: "flex",
              justifyContent: "flex-end",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 10,
              maxWidth: "100%",
            },
          },
          dictionaries[language].language,
          h(
            "select",
            {
              "data-nk-language": "",
              value: language,
              onChange: (e) => {
                const next = e.target.value;
                set(next);
                try {
                  localStorage.setItem(key, next);
                } catch {}
              },
            },
            ...Object.entries(languages).map(([code, name]) =>
              h("option", { key: code, value: code }, name),
            ),
          ),
        ),
      ),
      children,
    ),
  );
}
