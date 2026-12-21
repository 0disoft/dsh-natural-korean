import React from "react";
import { dictionaries, languages, languageOf } from "./dictionary.js";
export { localized, optionLabels } from "./dictionary.js";
const h = React.createElement;
const Language = React.createContext("ko");
const panelStyles = `
  [data-nk-panel] {
    color-scheme: light;
    color: var(--dsw-alias-label-primary, CanvasText);
    overflow-wrap: anywhere;
  }
  body[data-ds-dark-theme] [data-nk-panel] { color-scheme: dark; }
  [data-nk-panel] select, [data-nk-panel] select option {
    color: CanvasText;
    background-color: Canvas;
  }
  [data-nk-panel] select {
    box-sizing: border-box;
    max-width: 100%;
    padding: 7px 10px;
    border: 1px solid var(--dsw-alias-border-l3, #8889);
    border-radius: 6px;
    font: inherit;
  }
  [data-nk-panel] select:disabled, [data-nk-panel] option:disabled {
    color: GrayText;
  }
  [data-nk-panel] .nk-heading, [data-nk-panel] .nk-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  [data-nk-panel] .nk-heading {
    justify-content: space-between;
    max-width: 660px;
    margin: 10px auto;
  }
  [data-nk-panel] .nk-actions {
    margin-top: 12px;
    padding-block: 12px;
    border-top: 1px solid var(--dsw-alias-border-l3, #8886);
  }
  @media (min-height: 520px) {
    [role="dialog"] [data-nk-panel] .nk-actions {
      position: sticky;
      bottom: 0;
      background: var(--dsw-alias-bg-layer-2, Canvas);
      z-index: 1;
    }
  }
  [data-nk-panel] textarea { box-sizing: border-box; }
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
