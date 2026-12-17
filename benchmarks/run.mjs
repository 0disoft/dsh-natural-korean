// Opt-in only. The host may persist benchmark sessions in its own history.
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  existsSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { full } from "./datasets/full.mjs";
const [cli, variant, limit, out] = process.argv.slice(2);
if (
  !cli ||
  !out ||
  !["base", "natural", "fluent"].includes(variant) ||
  !Number.isInteger(+limit) ||
  +limit < 1 ||
  +limit > full.length
)
  throw Error(
    "node benchmarks/run.mjs DSH_BIN_JS base|natural|fluent 1..550 출력.json",
  );
const main =
  variant === "natural"
    ? resolve("dist/index.js")
    : variant === "fluent"
      ? process.env.FLUENT_ENTRY
      : null;
if (variant !== "base" && (!main || !existsSync(main)))
  throw Error("플러그인 진입점이 필요합니다.");
const cwd = mkdtempSync(join(tmpdir(), "nk-eval-")),
  patch = join(cwd, "patch.yml");
try {
  const overlay = [
    {
      id: "agent-default-model",
      name: "@deepseek-ai/dsh-agent-default-model",
      config: { provider: "deepseek-account", model: "deepseek-flash" },
    },
  ];
  if (main)
    overlay.push({
      insert: [{ id: "nk-evaluation", name: resolve(main), config: {} }],
    });
  writeFileSync(patch, JSON.stringify(overlay));
  const run = (...args) =>
    execFileSync(
      process.execPath,
      [resolve(cli), "headless", "--patch", patch, ...args],
      { cwd, timeout: 120000, encoding: "utf8", maxBuffer: 32e6 },
    );
  const config = run("--dump-config");
  if (main && !config.includes(resolve(main)))
    throw Error("플러그인 등록 실패");
  if (
    /name: ['"]?(?:dsh-fluent-korean|dsh-natural-korean|dsh-soul)\s*['"]?$/m.test(
      config,
    )
  )
    throw Error("비교에 영향을 주는 문체 플러그인이 이미 활성화돼 있습니다.");
  if (
    variant === "natural" &&
    !run("--dump-config-schema").includes("한국어 문체 지침 사용")
  )
    throw Error("설정 검증 실패");
  if (process.env.NK_VALIDATE_ONLY === "1")
    console.log("모델 호출 없이 설정 확인");
  else {
    const file = resolve(out);
    if (existsSync(file)) throw Error("새 출력 경로를 지정하세요.");
    const answers = {};
    for (const row of full.slice(0, +limit)) {
      const text = run(
        "--permission-mode",
        "read-only",
        "--approval-policy",
        "never",
        "도구를 사용하지 말고 답변만 작성하세요. " + row.prompt,
      ).trim();
      if (!text) throw Error(row.id);
      answers[row.id] = text;
      writeFileSync(file + ".tmp", JSON.stringify(answers, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
      renameSync(file + ".tmp", file);
    }
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
