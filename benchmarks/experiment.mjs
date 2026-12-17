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
import { experiments } from "./ablation.mjs";
import { digest } from "./session.mjs";
const label = z.string().trim().min(1);
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
export const schema = z
  .strictObject({
    provider: label,
    model: label,
    style: label.default("technical"),
    split: z.enum(["development", "holdout", "contrast"]),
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
  const cases = experiments(style, model);
  const tmp = mkdtempSync(join(tmpdir(), "nk-plan-"));
  try {
    const jobs = arms.map((arm) => {
      const { id, variant, entry = "" } = arm;
      let config = arm.config || "";
      if (arm.case) {
        if (config || entry || !Object.hasOwn(cases, arm.case))
          throw Error("실험 이름 또는 설정 오류 " + id);
        config = join(tmp, id + ".json");
        writeFileSync(config, JSON.stringify(cases[arm.case].config));
      }
      const run = (dry, cap = 0) =>
        execFileSync(
          process.execPath,
          [
            resolve(import.meta.dirname, "run.mjs"),
            cli,
            variant,
            String(limit),
            join(dir, id + ".json"),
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
              NK_EXPERIMENT: digest({ style, arms, limit, split }),
            },
          },
        );
      const status = JSON.parse(run(true));
      if (arm.case && status.planId !== cases[arm.case].receipt.planId)
        throw Error("계획 ID 불일치");
      return { run, status: { id, ...status } };
    });
    const remaining = jobs.reduce((n, j) => n + j.status.remaining, 0);
    const summary = {
      arms: jobs.map((j) => j.status),
      remaining,
      maxCalls,
      withinBudget: remaining <= maxCalls,
    };
    console.log(JSON.stringify(summary, null, 2));
    if (execute) {
      if (!summary.withinBudget) throw Error("호출 한도 초과");
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      for (const job of jobs)
        if (job.status.remaining) job.run(false, job.status.remaining);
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
