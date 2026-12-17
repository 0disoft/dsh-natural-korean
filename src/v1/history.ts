import { previewContext } from "./execution.js";
import { lightCosts } from "./light-costs.js";
import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import { type Plan, validateConfig, freeze } from "./engine.js";
import { type Header } from "./schema.js";
import { meta, rules } from "../rules/registry.js";
import { extended, compact, contextual, nuance } from "./variants.js";
import { costs, nuanceCosts } from "../prompt/costs.js";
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
// New evaluation text must not invalidate existing archives or plan IDs.
export const nuanceBundleId = fingerprint({ bundleId, nuance, nuanceCosts });
export function receipt(p: Plan) {
  if (p.errors.length) throw Error("실패한 계획은 기록할 수 없습니다.");
  const data = {
    bundleId: p.decisions.some((d) => d.variant === "nuance")
      ? nuanceBundleId
      : bundleId,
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
export function replay(
  raw: unknown,
  header: Header,
  expected: Receipt,
  parent?: Header,
) {
  const { plan } = previewContext(validateConfig(raw), header, parent);
  if (!isDeepStrictEqual(receipt(plan), expected))
    throw Error("설정·규칙·출력이 기록과 일치하지 않습니다.");
  return plan;
}
function decisionIndex(plan: Plan) {
  const spans = new Map(plan.spans?.map((s) => [s.decision, s]));
  return new Map(
    plan.decisions.map((decision, i) => {
      const { id } = decision;
      const span = spans.get(i);
      const fields =
        id === "profile"
          ? plan.preferenceKeys?.[i]
          : [
              id === "glossary" || id.startsWith("instruction:")
                ? id
                : "rule:" + id,
            ];
      const source = fields?.map((key) => plan.sources[key]);
      const hash = span
        ? fingerprint(plan.text.slice(span.start, span.start + span.length))
        : undefined;
      return [
        id === "profile" ? "profile:" + i : id,
        { decision, source, hash, position: span?.start },
      ];
    }),
  );
}
export function diffPlans(a: Plan, b: Plan) {
  const prev = decisionIndex(a),
    next = decisionIndex(b);
  const order = (map: typeof prev) =>
    [...map]
      .filter(
        ([key, x]) =>
          x.position !== undefined &&
          prev.get(key)?.position !== undefined &&
          next.get(key)?.position !== undefined,
      )
      .sort(([, a], [, b]) => a.position! - b.position!)
      .map(([key]) => key);
  const ranks = (map: typeof prev) =>
    new Map(order(map).map((key, i) => [key, i]));
  const prior = ranks(prev),
    following = ranks(next);
  const changes = [];
  for (const id of new Set([...prev.keys(), ...next.keys()])) {
    const left = prev.get(id),
      right = next.get(id);
    const before = left?.decision,
      after = right?.decision;
    const kinds: string[] = [];
    if (!left || !right) kinds.push(left ? "removed" : "added");
    else {
      if (left.decision.reason !== right.decision.reason)
        kinds.push(
          left.decision.reason === "selected"
            ? "removed"
            : right.decision.reason === "selected"
              ? "added"
              : "reason",
        );
      if (
        left.hash !== undefined &&
        right.hash !== undefined &&
        left.hash !== right.hash
      )
        kinds.push("content");
      if (left.decision.variant !== right.decision.variant)
        kinds.push("variant");
      if (left.decision.cost !== right.decision.cost) kinds.push("cost");
      if (!isDeepStrictEqual(left.source, right.source)) kinds.push("source");
      if (prior.get(id) !== following.get(id)) kinds.push("order");
    }
    if (kinds.length) changes.push({ id, before, after, kinds });
  }
  return { delta: b.used - a.used, changedText: a.text !== b.text, changes };
}
