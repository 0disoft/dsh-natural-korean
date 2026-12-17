import { bundleId, nuanceBundleId } from "../dist/v1/history.js";
import { build } from "esbuild";
import * as reg from "../dist/rules/registry.js";
import { z } from "zod";
import { schema } from "../dist/v1/schema.js";
import { writeFileSync } from "node:fs";
writeFileSync(
  "dist/schema.json",
  JSON.stringify(z.toJSONSchema(schema, { io: "input" }), null, 2),
);
await build({
  entryPoints: ["client/panel.js"],
  bundle: true,
  platform: "browser",
  define: {
    __NUANCE_ID__: JSON.stringify(nuanceBundleId),
    __BUNDLE_ID__: JSON.stringify(bundleId),
  },
  format: "cjs",
  outfile: "dist/client.js",
  external: ["react"],
  minify: true,
  plugins: [
    {
      name: "staticRules",
      setup(b) {
        b.onResolve({ filter: /rules\/registry\.js$/ }, () => ({
          path: "rules",
          namespace: "nk",
        }));
        b.onLoad({ filter: /.*/, namespace: "nk" }, () => ({
          contents: Object.entries(reg)
            .map(
              ([key, value]) =>
                "export const " + key + "=" + JSON.stringify(value),
            )
            .join(";"),
        }));
      },
    },
  ],
  banner: {
    js: 'window.__ModuleLoader__.load({id:"dsh-natural-korean",factory:require=>{var module={exports:{}};var exports=module.exports;',
  },
  footer: { js: ";return module.exports}});" },
});
