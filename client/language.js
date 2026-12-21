import React from "react";
import { dictionaries, languages, languageOf } from "./dictionary.js";
export { localized, optionLabels } from "./dictionary.js";
const h = React.createElement;
const Language = React.createContext("ko");
const panelStyles = `
  [data-nk-panel] {
    color-scheme: light;
    --nk-text: var(--dsw-alias-label-primary, CanvasText);
    --nk-base: var(--dsw-alias-bg-layer-2, Canvas);
    --nk-mid: color-mix(in srgb, var(--nk-text) 78%, var(--nk-base));
    --nk-muted: color-mix(in srgb, var(--nk-text) 66%, var(--nk-base));
    --nk-fill: color-mix(in srgb, var(--nk-text) 7%, var(--nk-base));
    color: var(--nk-text);
    overflow-wrap: anywhere;
    line-height: 1.6;
    max-width: 660px;
    margin-inline: auto;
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
    scroll-margin-block: 12px 112px;
  }
  [data-nk-panel] :is(input:not([type=checkbox]), select, button,textarea) { padding: 6px 10px; }
  [data-nk-panel] :is(button,select,summary) { cursor: pointer; }
  [data-nk-panel] :is(select,option) { color: CanvasText; background-color: Canvas; }
  [data-nk-panel] select {background-color: light-dark(#f2f3f4, #242528);}
  [data-nk-panel] button:hover {background-color: color-mix(in srgb, var(--nk-text) 12%, var(--nk-base));}
  [data-nk-panel] :is(select,option,button):disabled {color: GrayText; cursor: default;}
  [data-nk-panel] :focus-visible {outline: 2px solid currentColor; outline-offset: 2px;}
  [data-nk-panel] :is(h3,h4,h5) {color:var(--nk-text); font-size: 1em; font-weight: 650; margin: 26px 0 8px; line-height:1.5;}
  [data-nk-panel] h3 {font-size: 1.13em;}
  [data-nk-panel] h4 {margin-top: 38px; font-size: 1.05em; scroll-margin-top: 14px;}
  [data-nk-panel] .nk-start {margin-top: 18px;}
  [data-nk-panel] :is(p,pre,small) {max-inline-size: 68ch; line-height:1.62; margin:4px 0; text-wrap:pretty;}
  [data-nk-panel] :is(p,pre) {color:var(--nk-mid);}
  [data-nk-panel] small {color:var(--nk-muted); font-size:.92em;}
  [data-nk-panel] [role=alert], [data-nk-panel] [role=status] {color:var(--nk-text); font-weight:550;}
  [data-nk-panel] fieldset {min-width:0; padding:0; margin:12px 0; border:0;}
  [data-nk-panel] legend {padding:0;}
  [data-nk-panel] input[type=checkbox] {margin:0 7px 0 0; vertical-align:middle;}
  [data-nk-panel] .nk-choice select {width: min(46%, 260px);}
  [data-nk-panel] .nk-sample {margin-block: 22px; padding-block: 10px; background:color-mix(in srgb,var(--nk-text) 3%, transparent);}
  [data-nk-panel] .nk-sample p:last-child {color:var(--nk-text);}
  [data-nk-panel] :is(.nk-heading,.nk-actions,.nk-buttons,.nk-jump) {display:flex; align-items:center; flex-wrap:wrap; gap:8px;}
  [data-nk-panel] .nk-heading {justify-content:space-between; margin: 12px 0;}
  [data-nk-panel] .nk-jump {column-gap:20px;}
  [data-nk-panel] .nk-jump button {padding:2px 0; background:transparent; color:var(--nk-mid); font-size:.93em; text-decoration:underline; text-underline-offset:4px;}
  [data-nk-panel] .nk-actions {justify-content:space-between; padding-block: 12px; margin-top:18px; background:var(--nk-base);}
  [data-nk-panel] .nk-usage {flex:1 1 160px; font-size:.92em; font-variant-numeric:tabular-nums;}
  [data-nk-panel] .nk-usage button {margin-left:8px; background:transparent; text-decoration:underline; padding:0;}
  [data-nk-panel] .nk-row-example {display:block; margin-top:6px; font-weight:400;}
  [data-nk-panel]:lang(ko), [data-nk-panel] :lang(ko) {word-break:keep-all;}
  [data-nk-panel] table {min-width: 36em;}
  [data-nk-panel] thead th {text-wrap:balance;}
  [data-nk-panel] thead th:nth-child(2) {width:18%;}
  [data-nk-panel] thead th:nth-child(n+4) {width:12%;}
  [data-nk-panel] tr :is(th,td):first-child {padding-inline-start:0;}
  [data-nk-panel] th:first-child {width:38%;}
  [data-nk-panel] tr[aria-current] {background:var(--nk-fill);}
  [data-nk-panel] tr :is(td,th) {font-variant-numeric:tabular-nums; line-height:1.6;}
  [data-nk-panel] details {margin:12px 0;}
  [data-nk-panel] summary {color:var(--nk-mid);font-weight:550;}
  @media (min-height: 520px) {
    [data-nk-panel] .nk-actions {position:sticky; bottom:0; z-index:1;}
    [data-nk-panel] .nk-actions::after {content:"";position:absolute;inset:100% 0 auto;height:24px;background:var(--nk-base);pointer-events:none;}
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
