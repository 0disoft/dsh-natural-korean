import ko from "../locale/ko.json" with { type: "json" };
import en from "../locale/en.json" with { type: "json" };
import zh from "../locale/zh.json" with { type: "json" };
export const dictionaries = { ko: ko.ui, en: en.ui, zh: zh.ui };
export function languageOf(locale) {
  const code = locale?.toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(dictionaries, code) ? code : "en";
}
const keys = new Map(Object.entries(ko.ui).map(([id, value]) => [value, id]));
// Only localize labels defined by the plugin, never profile names or instructions.
export const localized = (t, value) =>
  keys.has(value) ? t(keys.get(value)) : value;
export const optionLabels = (t, options) =>
  Object.fromEntries(
    Object.entries(options).map(([key, value]) => [key, localized(t, value)]),
  );
