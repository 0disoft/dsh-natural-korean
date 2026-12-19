import { budgetRange } from "./budget.js";
import { failure, issue } from "./diagnostics.js";
import { z } from "zod";
import { optional } from "../rules/registry.js";
export const labels = {
  tone: { auto: "자동", polite: "해요체", formal: "합니다체", casual: "반말" },
  length: { auto: "자동", short: "간결하게", long: "자세하게" },
  style: {
    general: "일반",
    technical: "개발",
    review: "리뷰",
    commit: "커밋",
    error: "오류",
    report: "보고",
    business: "업무",
    writing: "글쓰기",
  },
  format: { auto: "기본", minimal: "최소", rich: "적극적" },
  emoji: { auto: "자동", off: "금지", allow: "허용" },
  mode: { standard: "기본", light: "경량", detailed: "상세" },
};
export type Key = keyof typeof labels;
export const fields = Object.keys(labels) as Key[];
export const states = ["inherit", "require", "prefer", "off"] as const;
const name = z
  .string()
  .min(1)
  .max(128)
  .refine((s) => !["__proto__", "constructor", "prototype"].includes(s));
const instruction = z.strictObject({
  id: name,
  text: z
    .string()
    .min(1)
    .max(16384)
    .refine((x) => !!x.trim()),
  priority: z.enum(["required", "preferred"]).default("required"),
  delegate: z.boolean().default(false),
});
const tokenLimit = z.int().min(budgetRange.min).max(budgetRange.max);
const budget = z.strictObject({
  maxTokens: tokenLimit,
  overflow: z.literal("reject").default("reject"),
});
const choice = (key: Key) =>
  z.enum(Object.keys(labels[key]) as [string, ...string[]]).optional();
const term = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u);
const glossary = z
  .array(
    z.strictObject({
      term,
      translation: term.optional(),
      important: z.boolean().optional(),
    }),
  )
  .max(64)
  .refine(
    (rows) => new Set(rows.map((row) => row.term)).size === rows.length,
    "중복 용어",
  );
const layer = z.strictObject({
  glossary: glossary.optional(),
  glossaryPolicy: z.enum(["all", "styleFirst", "priority"]).optional(),
  use: z.array(name).max(32).optional(),
  tone: choice("tone"),
  length: choice("length"),
  style: choice("style"),
  format: choice("format"),
  emoji: choice("emoji"),
  mode: choice("mode"),
  rules: z
    .partialRecord(z.enum(optional as [string, ...string[]]), z.enum(states))
    .optional(),
  instructions: z.array(instruction).max(64).optional(),
  budget: budget.optional(),
  inheritance: z.enum(["merge", "replace"]).optional(),
});
export const schema = z.strictObject({
  schemaVersion: z.literal(1),
  revision: z.int().min(0).default(0),
  enabled: z.boolean().default(true),
  reset: z.boolean().default(false),
  experiment: z
    .strictObject({
      model: name,
      dataset: z.string().regex(/^[0-9a-f]{64}$/),
      variants: z.partialRecord(
        z.enum(optional as [string, ...string[]]),
        z.enum(["compact", "standard", "detailed", "contextual", "nuance"]),
      ),
    })
    .optional(),
  adaptive: z.boolean().optional(),
  costModel: z.enum(["flash-v4", "utf8"]).optional(),
  children: z.enum(["light", "local", "off", "delegate"]).default("light"),
  tasks: z.record(name, name).optional(),
  childBudget: tokenLimit.optional(),
  profiles: z.record(name, layer).optional(),
  defaults: layer.default({}),
  rules: layer.shape.rules,
  instructions: layer.shape.instructions,
  budget: layer.shape.budget,
  projects: z.record(name.or(z.string().min(129)), layer).default({}),
  sessions: z.record(name, layer).default({}),
  unmapped: z.array(z.string()).optional(),
});
export type ConfigV1 = z.infer<typeof schema>;
export type Layer = z.infer<typeof layer>;
export type Header = {
  cwd?: string;
  id?: string;
  origin?: string;
  parentSession?: string;
  agentPreset?: string;
};
export function pathKey(path: string) {
  const win = /^[A-Za-z]:[\\/]/.test(path);
  if (!win && !path.startsWith("/"))
    throw failure(
      "프로젝트 절대경로 필요",
      issue("absolute", ["projects", path]),
    );
  const parts: string[] = [];
  for (const p of (win ? path.slice(2).replaceAll("\\", "/") : path).split(
    "/",
  )) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  return (win ? path.slice(0, 2).toUpperCase() : "") + "/" + parts.join("/");
}
export function parseConfig(raw: unknown): ConfigV1 {
  const input = typeof raw === "string" ? JSON.parse(raw) : raw;
  // Zod skips this key before the record's name validator sees it.
  for (const group of ["projects", "sessions", "profiles", "tasks"]) {
    const table = input?.[group];
    if (table && Object.hasOwn(table, "__proto__"))
      throw failure(
        group + ".__proto__",
        issue("invalidField", [group, "__proto__"]),
      );
  }
  const doc = schema.parse(input);
  const projects: Record<string, Layer> = {};
  for (const [key, value] of Object.entries(doc.projects)) {
    const k = pathKey(key);
    if (Object.hasOwn(projects, k))
      throw failure(
        "중복 프로젝트 경로 " + key,
        issue("duplicatePath", ["projects", key]),
      );
    projects[k] = value;
  }
  doc.projects = projects;
  return doc;
}
export function migrateConfig(raw: unknown) {
  const old = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!old || typeof old !== "object" || Array.isArray(old))
    throw Error("설정 객체가 필요합니다.");
  if ("schemaVersion" in old) return parseConfig(old);
  if (old.document) return parseConfig(old.document);
  const unmapped = new Set<string>();
  function convert(source: Record<string, unknown>) {
    const out: Record<string, unknown> = {};
    for (const k of fields) {
      if (source[k] === undefined) continue;
      const code = Object.entries(labels[k]).find(
        ([, v]) => v === source[k],
      )?.[0];
      if (!code) throw Error("알 수 없는 설정 " + k);
      out[k] = code;
    }
    if (source.extra !== undefined) {
      if (typeof source.extra !== "string") throw Error("extra 문자열 필요");
      out.instructions = source.extra.trim()
        ? [{ id: "legacy", text: source.extra, priority: "required" }]
        : [];
    }
    return out;
  }
  const rules: Record<string, string> = Object.create(null);
  for (const k of Object.keys(old)) {
    if (k.startsWith("rule_")) {
      const id = k.slice(5);
      if (!optional.some((a) => a === id)) {
        unmapped.add(id);
        continue;
      }
      if (typeof old[k] !== "boolean") throw Error(k);
      rules[id] = old[k] ? "prefer" : "off";
    } else if (
      ![
        ...fields,
        "enabled",
        "extra",
        "reset",
        "disabled",
        "scopes",
        "children",
        "document",
        "previousDocument",
      ].includes(k)
    )
      throw Error("알 수 없는 설정 " + k);
  }
  for (const id of (old.disabled ?? "")
    .split(",")
    .map((x: string) => x.trim())
    .filter(Boolean)) {
    if (optional.some((k) => k === id)) rules[id] = "off";
    else unmapped.add(id);
  }
  const scopes = JSON.parse(old.scopes || "{}");
  if (
    !scopes ||
    Array.isArray(scopes) ||
    typeof scopes !== "object" ||
    Object.keys(scopes).some((k) => !["projects", "sessions"].includes(k))
  )
    throw Error("범위 설정 오류");
  function group(key: string) {
    const data = scopes[key] ?? {};
    if (Array.isArray(data) || typeof data !== "object") throw Error(key);
    return Object.fromEntries(
      Object.entries(data).map(([id, s]) => {
        if (
          !s ||
          typeof s !== "object" ||
          Array.isArray(s) ||
          Object.keys(s).some((k) => ![...fields, "extra"].includes(k))
        )
          throw Error("범위 설정 오류 " + id);
        return [
          id,
          {
            ...convert(s as Record<string, unknown>),
            // Empty v0 project entries never masked the nearest configured ancestor.
            ...(key === "projects" && Object.keys(s).length
              ? { inheritance: "replace" }
              : {}),
          },
        ];
      }),
    );
  }
  const children = (
    { 경량: "light", 동일: "local", 끄기: "off" } as Record<string, string>
  )[old.children ?? "경량"];
  if (!["경량", "동일", "끄기"].includes(old.children ?? "경량"))
    throw Error("하위 설정 오류");
  const defaults = convert(old);
  const instructions = defaults.instructions;
  delete defaults.instructions;
  return parseConfig({
    schemaVersion: 1,
    enabled: old.enabled,
    reset: old.reset,
    children,
    defaults,
    instructions,
    rules,
    projects: group("projects"),
    sessions: group("sessions"),
    unmapped: [...unmapped],
  });
}
