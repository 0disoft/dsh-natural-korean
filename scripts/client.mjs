import { writeFileSync, readFileSync } from "node:fs";
import { presets } from "../dist/profiles/presets.js";
import { meta, optional } from "../dist/rules/registry.js";
const catalog = {
  presets: Object.fromEntries(
    Object.entries(presets).map(([key, value]) => [key, Object.keys(value)]),
  ),
  rules: optional.map((id) => ["rule_" + id, meta[id].label]),
};
writeFileSync(
  "dist/client.js",
  'window.__ModuleLoader__.load({id:"dsh-natural-korean",factory:require=>{const catalog=' +
    JSON.stringify(catalog) +
    ";\n" +
    readFileSync("client/panel.js", "utf8") +
    '\nreturn {inject:["slots","configForms"],apply};}});',
);
