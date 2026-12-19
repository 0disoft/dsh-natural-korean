import { ordering } from "./datasets/ordering.mjs";
import { focus } from "./datasets/focus.mjs";
import { precision } from "./datasets/precision.mjs";
import { technical } from "./datasets/technical.mjs";
import { preservation } from "./datasets/preservation.mjs";
import { callBudget, emptyRetryLimit } from "./call-budget.mjs";
import { situations } from "./datasets/situations.mjs";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { z } from "zod";
import { experiments, presets } from "./ablation.mjs";
import { digest } from "./session.mjs";
const label = z.string().trim().min(1);
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
export const schema = z
  .strictObject({
    provider: label,
    model: label,
    style: label.default("technical"),
    preset: z.enum(Object.keys(presets)).optional(),
    rounds: z.int().min(1).max(20).default(1),
    emptyRetries: emptyRetryLimit,
    split: z.enum([
      "development",
      "holdout",
      "contrast",
      "audit",
      "acceptance",
      "situations",
      "preservation",
      "technical",
      "ordering",
      "focus",
      "precision",
    ]),
    limit: z.int().positive(),
    maxCalls: z.int().nonnegative(),
    arms: z
      .array(
        z.discriminatedUnion("variant", [
          z.strictObject({ id, variant: z.literal("base") }),
          z.strictObject({ id, variant: z.literal("fluent"), entry: label }),
          z.strictObject({
            id,
            variant: z.literal("natural"),
            entry: label.optional(),
            case: label.optional(),
            preset: z.enum(Object.keys(presets)).optional(),
            config: label.optional(),
          }),
        ]),
      )
      .min(2),
  })
  .refine(
    (p) => new Set(p.arms.map((a) => a.id)).size === p.arms.length,
    "비교군 ID 중복",
  );

export function experiment(cli, raw, dir, execute = false) {
  const plan = schema.parse(raw);
  const { model, provider, limit, split, style, maxCalls, arms } = plan;
  const { rounds, emptyRetries, preset } = plan;
  if (["audit", "acceptance"].includes(split) && limit !== 200)
    throw Error("Audit requires all 200 questions");
  if (split === "situations" && limit !== situations.length)
    throw Error("Incomplete situation pairs");
  if (split === "preservation" && limit !== preservation.length)
    throw Error("Incomplete preservation pairs");
  if (split === "ordering" && limit !== ordering.length)
    throw Error("Incomplete ordering comparison");
  if (split === "focus" && limit !== focus.length)
    throw Error("Incomplete focus comparison");
  if (split === "precision" && limit !== precision.length)
    throw Error("Incomplete precision comparison");
  if (split === "technical" && limit !== technical.length)
    throw Error("Incomplete technical comparison");
  const catalog = new Map();
  const matrix = arms.map((arm) => {
    const name = arm.preset ?? preset;
    if (arm.variant !== "natural") return;
    if (name && (arm.config || arm.entry))
      throw Error("Preset conflicts with custom config or entry");
    if (!catalog.has(name)) catalog.set(name, experiments(style, model, name));
    return catalog.get(name);
  });
  const tmp = mkdtempSync(join(tmpdir(), "nk-plan-"));
  try {
    const jobs = Array.from({ length: rounds }, (_, i) => i + 1).flatMap(
      (round) =>
        arms.map((arm, index) => {
          const cases = matrix[index];
          const folder = rounds === 1 ? dir : join(dir, "round-" + round);
          const trial =
            arm.case ?? (cases && (arm.preset ?? preset) ? "all" : undefined);
          const { id, variant, entry = "" } = arm;
          let config = arm.config || "";
          if (trial) {
            if (config || entry || !Object.hasOwn(cases, trial))
              throw Error("실험 이름 또는 설정 오류 " + id);
            config = join(tmp, id + ".json");
            writeFileSync(config, JSON.stringify(cases[trial].config));
          }
          const run = (dry, cap = 0) =>
            execFileSync(
              process.execPath,
              [
                resolve(import.meta.dirname, "run.mjs"),
                cli,
                variant,
                String(limit),
                join(folder, id + ".json"),
                provider,
                model,
              ],
              {
                encoding: "utf8",
                stdio: ["ignore", dry ? "pipe" : "inherit", "inherit"],
                env: {
                  ...process.env,
                  NK_DETAIL: "",
                  NK_ENTRY: variant === "natural" ? entry : "",
                  FLUENT_ENTRY: variant === "fluent" ? entry : "",
                  NK_CONFIG: config,
                  NK_SPLIT: split,
                  NK_VALIDATE_ONLY: dry ? "1" : "0",
                  NK_MAX_CALLS: String(cap),
                  NK_ROUND: rounds === 1 ? "" : String(round),
                  NK_ROUNDS: String(rounds),
                  NK_EMPTY_RETRIES: String(emptyRetries),
                  NK_EXPERIMENT: digest({
                    style,
                    arms,
                    limit,
                    split,
                    preset,
                    ...(rounds > 1 ? { rounds } : {}),
                  }),
                },
              },
            );
          const status = JSON.parse(run(true));
          if (trial && status.planId !== cases[trial].receipt.planId)
            throw Error("계획 ID 불일치");
          return { run, folder, status: { id, round, ...status } };
        }),
    );
    const remaining = jobs.reduce((n, j) => n + j.status.remaining, 0);
    const budget = callBudget(remaining, emptyRetries);
    const summary = {
      arms: jobs.map((j) => j.status),
      remaining,
      maxCalls,
      rounds,
      totalCalls: limit * arms.length * rounds,
      emptyRetries,
      ...budget,
      withinBudget: budget.maximumCalls <= maxCalls,
    };
    console.log(JSON.stringify(summary, null, 2));
    if (execute) {
      if (!summary.withinBudget) throw Error("호출 한도 초과");
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      for (const job of jobs)
        if (job.status.remaining || job.status.recoveryPending) {
          mkdirSync(job.folder, { recursive: true, mode: 0o700 });
          job.run(
            false,
            callBudget(job.status.remaining, emptyRetries).maximumCalls,
          );
        }
    }
    return summary;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const [cli, file, dir, flag, ...extra] = process.argv.slice(2);
  if (!dir || (flag && flag !== "--execute") || extra.length)
    throw Error("experiment.mjs DSH_BIN_JS plan.json 출력폴더 [--execute]");
  experiment(
    cli,
    JSON.parse(readFileSync(file, "utf8")),
    dir,
    flag === "--execute",
  );
}
