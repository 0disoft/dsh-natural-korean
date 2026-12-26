import { issue, type Diagnostic } from "./diagnostics.js";
import { fitGlossary } from "./glossary.js";
import { light } from "./light.js";
import { costs } from "../prompt/costs.js";
import { instructionCost } from "./budget.js";
import { tokenizerInfo } from "./budget.js";
import { ruleSequence, chooseVariant, reservations } from "./rule-order.js";
import { labels } from "./schema.js";
import { meta, type Id } from "../rules/registry.js";
import { keys, preference } from "../profiles/presets.js";
import { SECTION } from "../plugin/section.js";
import { freeze, type Profile } from "./profile.js";
type Decision = { variant?: string; id: string; reason: string; cost: number };
function createAllocation(
  profile: Profile,
  details: boolean,
  validating: boolean,
  lightIndex?: number,
) {
  const budget = profile.budget;
  const decisions: Decision[] = [],
    errors: string[] = [],
    blocks: string[] = [],
    tail: string[] = [];

  const diagnostics: Diagnostic[] = [];
  // Boundaries refer to the rendered text. No user text is copied to receipts.
  const spans: { decision: number; start: number; length: number }[] = [];
  let blockSize = 0,
    tailSize = 0;
  let used = 0,
    rejectedRequired = 0;
  function add(
    id: string,
    text: string,
    must: boolean,
    dest: string[],
    variant?: string,
    n = instructionCost(
      profile.costModel,
      text,
      variant,
      id === "profile" ? lightIndex : undefined,
    ),
  ) {
    if (used + n > budget) {
      if (must) {
        errors.push("budget:" + id);
        rejectedRequired += n;
        diagnostics.push(
          issue(
            "budgetRule",
            [profile.sources.budget ?? "defaults", "budget"],
            { budget, needed: used + rejectedRequired },
            id,
          ),
        );
      }
      if (details) decisions.push({ id, reason: "budget", cost: n });
      return false;
    }
    if (details) {
      spans.push({
        decision: decisions.length,
        start: dest === blocks ? blockSize : tailSize,
        length: text.length,
      });
      if (dest === blocks) blockSize += text.length + 1;
      else tailSize += text.length + 1;
      decisions.push({ id, reason: "selected", cost: n });
    }
    if (!validating) dest.push(text);
    used += n;
    return true;
  }
  return {
    add,
    blocks,
    tail,
    decisions,
    errors,
    diagnostics,
    remaining: () => budget - used,
    finish() {
      const text =
        validating || errors.length ? "" : [...blocks, ...tail].join("\n");
      return { text, spans, blockSize, decisions, errors, diagnostics, used };
    },
  };
}

type Capture = Parameters<typeof fitGlossary>[4];
function select(
  profile: Profile,
  purpose: "plan" | "text" | "validate",
  capture?: Capture,
) {
  const details = purpose === "plan";
  const validating = purpose === "validate";
  const { settings, policy, enabled } = profile;
  const local = (key: keyof typeof labels) =>
    (labels[key] as Record<string, string>)[settings[key]];
  const mode = local("mode"),
    style = local("style");
  const prefKeys = keys.filter((k) => preference(k, local(k)));
  const prefs = prefKeys.map((k) => preference(k, local(k)));
  const brief = mode === "경량" && prefs.length ? light(settings) : undefined;
  const choices = brief ? [brief.text] : prefs;
  const price = (text: string, variant?: string) =>
    instructionCost(profile.costModel, text, variant);
  let glossaryUsage:
    { included: number; total: number; fullCost: number } | undefined;
  const allocation = createAllocation(
    profile,
    details,
    validating,
    brief?.index,
  );
  const { blocks, tail, decisions, errors, diagnostics, add } = allocation;
  const active: Id[] = [];
  if (enabled) {
    for (const text of choices) add("profile", text, true, tail);
    for (const instr of profile.instructions)
      if (instr.priority === "required")
        add("instruction:" + instr.id, instr.text, true, tail);
    const { required, neededBy, sequence, boundary } = ruleSequence(
      policy,
      validating,
    );
    const reserved = profile.adaptive
      ? reservations(sequence, boundary, price)
      : undefined;
    function allocateGlossary() {
      if (!profile.glossary?.length) return;
      const fit = fitGlossary(
        profile.glossary,
        profile.costModel,
        allocation.remaining(),
        profile.glossaryPolicy === "priority",
        capture,
      );
      add("glossary", fit.text, false, tail, undefined, fit.cost);
      if (details)
        glossaryUsage = {
          included: fit.included,
          total: profile.glossary.length,
          fullCost: fit.fullCost,
        };
    }
    function personal() {
      for (const instr of profile.instructions)
        if (instr.priority === "preferred")
          add("instruction:" + instr.id, instr.text, false, tail);
      if (profile.glossaryPolicy !== "styleFirst") allocateGlossary();
    }
    for (const [index, id] of sequence.entries()) {
      if (index === boundary) personal();
      const m = meta[id],
        must = required.has(id);
      const reason =
        policy[id] === "off"
          ? "off"
          : m.styles && !m.styles.includes(style)
            ? "style"
            : !must && m.modes && !m.modes.includes(mode)
              ? "mode"
              : m.conflicts?.includes("format") && settings.format !== "auto"
                ? "conflict"
                : m.requires?.some((k) => !active.includes(k as Id))
                  ? "dependency"
                  : "";
      if (reason) {
        if (details) decisions.push({ id, reason, cost: 0 });
        if (must && reason !== "dependency") {
          const parent = neededBy.get(id);
          diagnostics.push(
            issue(
              reason === "off"
                ? "blockedRule"
                : reason === "style"
                  ? "wrongStyle"
                  : "wrongFormat",
              [profile.sources["rule:" + id] ?? "defaults", "rules"],
              parent ? { requiredBy: parent } : {},
              id,
            ),
          );
          errors.push(
            reason +
              ":" +
              id +
              (neededBy.has(id) ? " ← " + neededBy.get(id) : ""),
          );
        }
        continue;
      }
      const available = allocation.remaining() - (reserved?.[index] ?? 0);
      const [variant, body] = chooseVariant(
        profile,
        id,
        mode,
        must,
        available,
        price,
      );
      if (add(id, body, must, blocks, variant)) active.push(id);
      if (details) decisions.at(-1)!.variant = variant;
    }
    if (!validating && boundary === sequence.length) personal();
    if (!validating && profile.glossaryPolicy === "styleFirst")
      allocateGlossary();
  }
  return { ...allocation.finish(), glossaryUsage, brief, prefKeys, active };
}
function remedies(errors: string[]) {
  return errors.map((e) =>
    e.startsWith("budget:")
      ? "예산을 늘리거나 필수 지침을 선호로 변경하세요."
      : e.startsWith("off:")
        ? "제외된 선행 규칙을 켜거나 종속 규칙의 필수 지정을 해제하세요."
        : e.startsWith("style:")
          ? "문서 유형을 확인하거나 해당 규칙을 선호로 바꾸세요."
          : "서식을 자동으로 바꾸거나 필수 규칙을 조정하세요.",
  );
}
export function checkPlan(profile: Profile) {
  const { errors, diagnostics } = select(profile, "validate");
  return { errors, diagnostics, remedies: remedies(errors) };
}
// Only successful plans can share a body. Revision and provenance belong
// to the caller and must always come from the current resolved profile.
export function renderKey(p: Profile) {
  return JSON.stringify([
    p.enabled,
    p.settings,
    p.policy,
    p.budget,
    p.adaptive,
    p.costModel,
    p.experiment,
    p.instructions,
    p.glossary,
    p.glossaryPolicy,
  ]);
}

export function compileText(profile: Profile) {
  return select(profile, "text").text;
}
export function compilePlan(profile: Profile) {
  return buildPlan(profile);
}

export function buildPlan(profile: Profile, capture?: Capture) {
  const { enabled, budget } = profile;
  const {
    text,
    spans,
    blockSize,
    glossaryUsage,
    decisions,
    errors,
    diagnostics,
    brief,
    prefKeys,
    used,
    active,
  } = select(profile, "plan", capture);
  for (const span of spans) {
    const id = decisions[span.decision].id;
    if (id === "profile" || id === "glossary" || id.startsWith("instruction:"))
      span.start += blockSize;
  }
  return freeze({
    spans: errors.length ? [] : spans,
    ...(glossaryUsage ? { glossaryUsage } : {}),
    preferenceKeys: brief ? [prefKeys] : prefKeys.map((k) => [k]),
    costBasis:
      profile.costModel === "utf8"
        ? "UTF-8 바이트 상한"
        : profile.glossary?.length ||
            profile.instructions.some((i) => !Object.hasOwn(costs, i.text))
          ? profile.glossary?.length
            ? "Flash 문구 실측 + 용어집·개인 지침 바이트 추정"
            : "Flash 문구 실측 + 개인 지침 바이트 추정"
          : "Flash 문구 실측 + 구분자 여유분",
    tokenizer: profile.costModel === "utf8" ? undefined : tokenizerInfo,
    costModel: profile.costModel,
    revision: profile.revision,
    enabled,
    budget,
    used,
    active,
    decisions,
    errors,
    ...(diagnostics.length ? { diagnostics } : {}),
    remedies: remedies(errors),
    sources: profile.sources,
    trace: profile.trace,
    chain: profile.chain,
    text,
  });
}
export type Plan = ReturnType<typeof compilePlan>;
export function renderPrompt(plan: Plan) {
  if (plan.errors.length) throw Error(plan.errors.join(", "));
  return plan.text;
}
export function inspect(
  plan: Plan,
  evidence?: { sections: readonly { name: string; text: string }[] },
) {
  const own = evidence?.sections.filter((s) => s.name === SECTION);
  const status = plan.errors.length
    ? "invalid"
    : !own
      ? "preview"
      : !plan.enabled && !own.some((s) => s.text)
        ? "disabled"
        : own.length === 1 && own[0].text === plan.text
          ? "assembled"
          : "mismatch";
  let mismatchReason: "missing" | "duplicate" | "changed" | undefined;
  if (status === "mismatch" && own) {
    mismatchReason =
      own.length === 0 ? "missing" : own.length > 1 ? "duplicate" : "changed";
  }
  return {
    ...plan,
    status,
    ...(mismatchReason && { mismatchReason }),
    delivery: "unknown" as const,
  };
}

// Replan without a cap so adaptive variants and dependencies are priced
// together. This is the budget for the full plan, not the next breakpoint.
export function budgetDetails(profile: Profile, plan: Plan, previous?: Plan) {
  const lost = previous?.active.filter((id) => !plan.active.includes(id)) ?? [];
  const usage = plan.glossaryUsage;
  const omitted = usage ? usage.total - usage.included : 0;
  const constrained =
    profile.adaptive ||
    omitted > 0 ||
    plan.decisions.some((d) => d.reason === "budget");
  const full = constrained
    ? select({ ...profile, budget: Infinity }, "plan")
    : plan;
  return {
    decisions: full.decisions,
    preview: {
      lost,
      omitted,
      fullBudget: full.used,
      additional: Math.max(0, full.used - plan.budget),
    },
  };
}

export function budgetPreview(profile: Profile, plan: Plan, previous?: Plan) {
  return budgetDetails(profile, plan, previous).preview;
}
