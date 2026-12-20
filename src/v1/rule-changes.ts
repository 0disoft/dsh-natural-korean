import { ids } from "../rules/registry.js";
import { previewContext } from "./execution.js";
import { budgetDetails } from "./planner.js";
import type { ConfigV1, Header } from "./schema.js";

type Preview = ReturnType<typeof previewContext>;
function snapshot({ plan, profile, diagnostics }: Preview) {
  const budget = budgetDetails(profile, plan);
  const decisions = new Map(plan.decisions.map((d) => [d.id, d]));
  const full = new Map(budget.decisions.map((d) => [d.id, d]));
  return {
    summary: {
      used: plan.used,
      budget: plan.budget,
      costBasis: plan.costBasis,
      diagnostics,
      enabled: plan.enabled,
    },
    budget: budget.preview,
    usage: plan.glossaryUsage,
    profile,
    decisions,
    full,
  };
}

// Keep private instructions and glossary text out of the scope review.
export function ruleChanges(
  before: ConfigV1,
  after: ConfigV1,
  header: Header,
  parent?: Header,
) {
  return comparePreviews(
    previewContext(before, header, parent),
    previewContext(after, header, parent),
  );
}

export function comparePreviews(before: Preview, after: Preview) {
  const a = snapshot(before),
    b = snapshot(after);
  const changes = [];
  for (const id of ids) {
    const left = a.decisions.get(id),
      right = b.decisions.get(id);
    const from = left?.reason === "selected" ? left.variant : undefined;
    const to = right?.reason === "selected" ? right.variant : undefined;
    if (from === to) continue;
    let reason: string;
    if (!from) reason = left?.reason ?? "disabled";
    else if (!to) reason = right?.reason ?? "disabled";
    else if (b.full.get(id)?.variant !== to) reason = "budget";
    else if (a.full.get(id)?.variant !== from && a.full.get(id)?.variant === to)
      reason = "budgetRestored";
    else if (a.profile.policy[id] !== b.profile.policy[id]) reason = "priority";
    else if (
      a.profile.experiment?.variants[id] !== b.profile.experiment?.variants[id]
    )
      reason = "variantTest";
    else if (a.profile.adaptive !== b.profile.adaptive) reason = "adaptive";
    else reason = "mode";
    changes.push({ id, from, to, reason });
  }
  return {
    before: a.summary,
    after: b.summary,
    changes,
    budget: b.budget,
    usage: b.usage,
  };
}
