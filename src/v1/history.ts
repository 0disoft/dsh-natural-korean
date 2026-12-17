import { lightCosts } from "./light-costs.js";
import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import {
  type Plan,
  compilePlan,
  resolveProfile,
  validateConfig,
  freeze,
} from "./engine.js";
import { type Header } from "./schema.js";
import { meta, rules } from "../rules/registry.js";
import { extended, compact, contextual } from "./variants.js";
import { costs } from "../prompt/costs.js";
import { presets } from "../profiles/presets.js";
export function fingerprint(input: unknown) {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}
export const bundleId = fingerprint({
  meta,
  rules,
  extended,
  compact,
  contextual,
  costs,
  presets,
  lightCosts,
});
export function receipt(p: Plan) {
  if (p.errors.length) throw Error("실패한 계획은 기록할 수 없습니다.");
  const data = {
    bundleId,
    revision: p.revision,
    enabled: p.enabled,
    costModel: p.costModel,
    budget: p.budget,
    used: p.used,
    contentHash: fingerprint(p.text),
    decisions: p.decisions.map((d) => ({
      ...d,
      id: d.id.startsWith("instruction:")
        ? "instruction:" + fingerprint(d.id)
        : d.id,
    })),
  };
  return freeze({ ...data, planId: fingerprint(data) });
}
export type Receipt = ReturnType<typeof receipt>;
export function replay(raw: unknown, header: Header, expected: Receipt) {
  const plan = compilePlan(resolveProfile(validateConfig(raw), header));
  if (!isDeepStrictEqual(receipt(plan), expected))
    throw Error("설정·규칙·출력이 기록과 일치하지 않습니다.");
  return plan;
}
export function diffPlans(a: Plan, b: Plan) {
  const index = (plan: Plan) =>
    new Map(
      plan.decisions.map((d, i) => [
        d.id === "profile" ? "profile:" + i : d.id,
        d,
      ]),
    );
  const prev = index(a),
    next = index(b);
  return {
    delta: b.used - a.used,
    changedText: a.text !== b.text,
    changes: [...new Set([...prev.keys(), ...next.keys()])]
      .filter(
        (k) => JSON.stringify(prev.get(k)) !== JSON.stringify(next.get(k)),
      )
      .map((id) => ({ id, before: prev.get(id), after: next.get(id) })),
  };
}
