// Install the actual archive outside the checkout so devDependencies cannot mask missing types.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import pkg from "../package.json" with { type: "json" };
const cwd = mkdtempSync(join(tmpdir(), "nk-consumer-"));
try {
  const archive = resolve(
    process.argv[2] ?? pkg.name + "-" + pkg.version + ".tgz",
  );
  const run = (...args) =>
    execFileSync(process.execPath, args, {
      cwd,
      stdio: "inherit",
      timeout: 120000,
    });
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  if (!process.env.npm_execpath)
    throw Error("npm run check-types 로 실행하세요.");
  run(
    process.env.npm_execpath,
    "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "--prefer-offline",
    archive,
  );
  writeFileSync(
    join(cwd, "consumer.ts"),
    `
 import plugin,{type ConfigV1,type Header,type Plan,type Receipt,validateConfig,previewContext,receipt,replay,sharePreview} from "dsh-natural-korean";
 const config:ConfigV1=validateConfig({schemaVersion:1});
 const header:Header={id:"demo"};
 const {profile,plan}=previewContext(config,header);
 const record:Receipt=receipt(plan);
 const reproduced:Plan=replay(config,header,record);
 const text:string=reproduced.text;
 const count:number=sharePreview(profile).excluded.glossary;
 const name:string=plugin.name;
 // @ts-expect-error Type information must reject a non-string session ID.
 previewContext(config,{id:42});
 `,
  );
  run(
    resolve("node_modules/typescript/bin/tsc"),
    "--ignoreConfig",
    "--module",
    "NodeNext",
    "--target",
    "ES2022",
    "--strict",
    "--noEmit",
    "consumer.ts",
  );
  console.log("외부 TypeScript 소비 프로젝트 컴파일 통과");
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
