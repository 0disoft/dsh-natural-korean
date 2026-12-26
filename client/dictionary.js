import ko from "../locale/ko.json" with { type: "json" };
import en from "../locale/en.json" with { type: "json" };
import zh from "../locale/zh.json" with { type: "json" };
import hi from "../locale/hi.json" with { type: "json" };
import es from "../locale/es.json" with { type: "json" };
import fr from "../locale/fr.json" with { type: "json" };

export const languages = {
  en: "English",
  ko: "한국어",
  zh: "简体中文",
  hi: "हिन्दी",
  es: "Español",
  fr: "Français",
};
export const dictionaries = {
  en: en.ui,
  ko: ko.ui,
  zh: zh.ui,
  hi: hi.ui,
  es: es.ui,
  fr: fr.ui,
};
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

const sourceKeys = {
  global: "precisionGlobal",
  defaults: "basic",
  project: "projects",
  session: "sessions",
  profile: "profiles",
  parent: "precisionParent",
};
export function sourceLabel(t, source) {
  const [kind, ...rest] = source.split(":");
  const name = Object.hasOwn(sourceKeys, kind) ? t(sourceKeys[kind]) : kind;
  return rest.length ? name + " · " + rest.join(":") : name;
}
