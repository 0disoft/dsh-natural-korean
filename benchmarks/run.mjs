import { ordering } from "./datasets/ordering.mjs";
import { focus } from "./datasets/focus.mjs";
import { precision } from "./datasets/precision.mjs";
import { technical } from "./datasets/technical.mjs";
import { preservation } from "./datasets/preservation.mjs";
import { callBudget, emptyRetryLimit } from "./call-budget.mjs";
import { situations } from "./datasets/situations.mjs";
import { hostSchema, hostVersion } from "./host-schema.mjs";
import { acceptance } from "./datasets/acceptance.mjs";
import { audit } from "./datasets/audit.mjs";
import { contrast } from "./datasets/contrast.mjs";
// Opt-in only. The host may persist benchmark sessions in its own history.
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  existsSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { full } from "./datasets/full.mjs";
import { resume, digest } from "./session.mjs";
import { pathToFileURL } from "node:url";
const entry = resolve(process.env.NK_ENTRY || "dist/index.js");
const { compilePlan, resolveProfile, migrateConfig, validateConfig, receipt } =
  await import(pathToFileURL(entry));
import { optional } from "../dist/rules/registry.js";
const [
  cli,
  variant,
  limit,
  out,
  provider = "deepseek-account",
  model = "deepseek-flash",
  disabled = "",
] = process.argv.slice(2);
if (
  !cli ||
  !out ||
  !["base", "natural", "fluent"].includes(variant) ||
  !Number.isInteger(+limit) ||
  +limit < 1 ||
  +limit > full.length
)
  throw Error(
    "node benchmarks/run.mjs DSH_BIN_JS base|natural|fluent 1..1650 출력.json",
  );
if (disabled && (!optional.includes(disabled) || variant !== "natural"))
  throw Error("제외할 규칙 ID를 확인하세요.");
const options =
  process.env.NK_CONFIG && variant === "natural"
    ? {
        document: JSON.stringify(
          validateConfig(
            JSON.parse(readFileSync(process.env.NK_CONFIG, "utf8")),
          ),
        ),
      }
    : disabled
      ? { style: "개발", mode: "상세", disabled }
      : process.env.NK_DETAIL === "1"
        ? { style: "개발", mode: "상세" }
        : {};
const split = process.env.NK_SPLIT;
const sets = new Map(
  Object.entries({
    preservation,
    situations,
    audit,
    acceptance,
    contrast,
    technical,
    ordering,
    focus,
    precision,
  }),
);
const dataset = (sets.get(split) ?? full).filter(
  (r) => !split || r.split === split,
);
if (split === "ordering" && +limit !== ordering.length)
  throw Error("Incomplete ordering comparison");
if (split === "focus" && +limit !== focus.length)
  throw Error("Incomplete focus comparison");
if (split === "precision" && +limit !== precision.length)
  throw Error("Incomplete precision comparison");
if (split === "technical" && +limit !== technical.length)
  throw Error("Incomplete technical comparison");
if (
  dataset.length &&
  process.env.NK_SPLIT === "situations" &&
  +limit !== situations.length
)
  throw Error("Incomplete situation pairs");
if (process.env.NK_SPLIT === "preservation" && +limit !== preservation.length)
  throw Error("Incomplete preservation pairs");
const retryLimit = emptyRetryLimit.safeParse(
  process.env.NK_EMPTY_RETRIES === undefined
    ? undefined
    : Number(process.env.NK_EMPTY_RETRIES),
);
if (!retryLimit.success) throw Error("Invalid empty retry limit");
const retries = retryLimit.data;
if (["audit", "acceptance"].includes(split) && +limit !== audit.length)
  throw Error("Incomplete audit");
if (!dataset.length || Number(limit) > dataset.length)
  throw Error("평가 집합과 요청 개수를 확인하세요.");
if (variant === "natural") {
  const d = validateConfig(migrateConfig(options));
  if (d.experiment && d.experiment.model !== model)
    throw Error("실험과 실행 모델이 다릅니다.");
  if (
    Object.keys(d.projects).length ||
    Object.keys(d.sessions).length ||
    Object.keys(d.tasks ?? {}).length
  )
    throw Error("평가에는 고정된 전역 설정을 사용하세요.");
}
const main =
  variant === "natural"
    ? entry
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
      config: { provider, model },
    },
  ];
  if (main)
    overlay.push({
      insert: [{ id: "nk-evaluation", name: resolve(main), config: options }],
    });
  const observations = join(cwd, "observations");
  if (variant === "natural")
    overlay[1].insert.push({
      id: "nk-observer",
      name: resolve(import.meta.dirname, "observer.mjs"),
    });
  writeFileSync(patch, JSON.stringify(overlay));
  const run = (...args) =>
    execFileSync(
      process.execPath,
      [resolve(cli), "headless", "--patch", patch, ...args],
      {
        cwd,
        env: { ...process.env, NK_OBSERVATIONS: observations },
        timeout: 120000,
        encoding: "utf8",
        maxBuffer: 32e6,
      },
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
    !hostSchema(run).includes("한국어 문체 지침 사용")
  )
    throw Error("설정 검증 실패");
  const preview = process.env.NK_VALIDATE_ONLY === "1";
  const plan =
    variant === "natural"
      ? receipt(compilePlan(resolveProfile(migrateConfig(options))))
      : null;
  const rows = (process.env.NK_EXPERIMENT ? balanced(dataset) : dataset).slice(
    0,
    +limit,
  );
  const settings = {
    provider,
    model,
    variant,
    options,
    dataset: digest(dataset),
    plan,
    prompt:
      plan?.contentHash ?? (main ? digest(readFileSync(main, "utf8")) : null),
    host: hostVersion(resolve(cli)),
    ...(process.env.NK_EXPERIMENT
      ? {
          experiment: process.env.NK_EXPERIMENT,
          ...(process.env.NK_ROUND
            ? {
                round: Number(process.env.NK_ROUND),
                rounds: Number(process.env.NK_ROUNDS),
              }
            : {}),
          questions: digest(rows.map((r) => r.id).sort()),
        }
      : {}),
  };
  const { answers, save, recoveryPending } = resume(
    resolve(out),
    settings,
    preview,
  );

  if (
    process.env.NK_EXPERIMENT &&
    Object.keys(answers).some((id) => !rows.some((r) => r.id === id))
  )
    throw Error("실험 범위 밖의 응답");
  const remaining = rows.filter((r) => !answers[r.id]).length;
  if (
    !preview &&
    callBudget(remaining, retries).maximumCalls >
      Number(process.env.NK_MAX_CALLS ?? Infinity)
  )
    throw Error("실행 한도 초과");
  console.log(
    JSON.stringify({
      variant,
      provider,
      model,
      host: settings.host,
      planId: plan?.planId,
      split: process.env.NK_SPLIT || "all",
      requested: +limit,
      remaining,
      ...(recoveryPending ? { recoveryPending } : {}),
      plannedCalls: preview ? 0 : remaining,
      auth: "unverified",
    }),
  );
  if (!preview) {
    for (const row of rows) {
      if (typeof answers[row.id] === "string" && answers[row.id].trim())
        continue;
      let text;
      for (let attempt = 0; attempt <= retries; attempt++) {
        rmSync(observations, { force: true });
        try {
          text = run(
            "--permission-mode",
            "read-only",
            "--approval-policy",
            "never",
            "도구를 사용하지 말고 답변만 작성하세요. " + row.prompt,
          ).replace(/\r?\n$/, "");
        } catch (error) {
          if (String(error.stderr).includes("ACCOUNT_SIGN_IN_REQUIRED"))
            throw Error(
              "ACCOUNT_SIGN_IN_REQUIRED · DSH에서 로그인한 뒤 같은 명령으로 재개하세요.",
            );
          throw error;
        }
        if (text.trim()) break;
      }
      if (!text.trim()) throw Error(row.id);
      let events = [];
      try {
        if (existsSync(observations))
          events = readFileSync(observations, "utf8")
            .trim()
            .split("\n")
            .map((line) => JSON.parse(line));
      } catch (cause) {
        // A partial event stream cannot verify assembly. Keep the completed
        // generation and stop before issuing another request.
        save(row.id, text, []);
        throw new Error(
          "Saved answer without assembly evidence for " + row.id,
          { cause },
        );
      }
      save(row.id, text, events);
    }
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}

// Interleave groups while keeping original questions ahead of paraphrases.
function balanced(dataset) {
  return [true, false].flatMap((original) => {
    const groups = Object.values(
      Object.groupBy(
        dataset.filter((r) => (!r.source || r.id === r.source) === original),
        (r) => r.group,
      ),
    );
    const result = [];
    for (let i = 0; groups.some((group) => i < group.length); i++)
      for (const group of groups) if (group[i]) result.push(group[i]);
    return result;
  });
}
