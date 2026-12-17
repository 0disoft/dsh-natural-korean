import React from "react";
import { dictionaries, languageOf } from "./dictionary.js";
export { localized, optionLabels } from "./dictionary.js";
const h = React.createElement;
const Language = React.createContext("ko");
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
      { lang: language },
      h(
        "label",
        {
          style: {
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 10,
            maxWidth: 660,
            margin: "10px auto",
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
          ...Object.entries({
            ko: "한국어",
            en: "English",
            zh: "简体中文",
          }).map(([code, name]) =>
            h("option", { key: code, value: code }, name),
          ),
        ),
      ),
      children,
    ),
  );
}
