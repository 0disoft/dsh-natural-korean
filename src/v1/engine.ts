import { compact, extended } from "./variants.js";
import {
  fields,
  labels,
  pathKey,
  parseConfig,
  type ConfigV1,
  type Layer,
  type Header,
} from "./schema.js";
import { ids, meta, rules, type Id } from "../rules/registry.js";
import { costs } from "../prompt/costs.js";
import { keys, preference } from "../profiles/presets.js";
import { SECTION } from "../plugin/section.js";
export function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}
export function resolveProfile(doc: ConfigV1, h: Header = {}) {
  const trace: Record<string, string[]> = Object.create(null);
  const record = (key: string, source: string) => {
    (trace[key] ??= []).push(source);
  };
  const chain: [string, Layer][] = [
    [
      "global",
      { rules: doc.rules, instructions: doc.instructions, budget: doc.budget },
    ],
    ["defaults", doc.defaults],
  ];
  if (h.cwd) {
    let p = pathKey(h.cwd);
    const parents: [string, Layer][] = [];
    while (true) {
      const layer = doc.projects[p];
      if (layer) {
        parents.unshift(["project:" + p, layer]);
        if (layer.inheritance === "replace") break;
      }
      if (p.endsWith("/")) break;
      const parent = p.slice(0, p.lastIndexOf("/"));
      p = !parent || parent.endsWith(":") ? parent + "/" : parent;
    }
    chain.push(...parents);
  }
  if (h.agentPreset && doc.tasks && Object.hasOwn(doc.tasks, h.agentPreset))
    chain.push(["task:" + h.agentPreset, { use: [doc.tasks[h.agentPreset]] }]);
  if (h.id && Object.hasOwn(doc.sessions, h.id)) {
    const layer = doc.sessions[h.id];
    if (layer.inheritance === "replace") chain.splice(2);
    chain.push(["session:" + h.id, layer]);
  }
  const expanded: [string, Layer][] = [];
  for (const [source, layer] of chain) {
    const seen = new Set<string>(),
      stack = new Set<string>(),
      fixed = new Map<string, string>();
    function include(id: string) {
      const def = doc.profiles?.[id];
      if (!def || !Object.hasOwn(doc.profiles!, id))
        throw Error("프로필 없음 " + id);
      if (stack.has(id) || stack.size >= 32)
        throw Error("프로필 순환 또는 깊이 초과 " + id);
      if (seen.has(id)) return;
      stack.add(id);
      for (const item of def.use ?? []) include(item);
      for (const [key, state] of Object.entries(def.rules ?? {})) {
        if (state !== "require" && state !== "off") continue;
        if (
          fixed.has(key) &&
          fixed.get(key) !== state &&
          (!layer.rules?.[key] || layer.rules[key] === "inherit")
        )
          throw Error("프로필 규칙 충돌 " + key);
        fixed.set(key, state);
      }
      expanded.push(["profile:" + id, def]);
      stack.delete(id);
      seen.add(id);
    }
    for (const id of layer.use ?? []) include(id);
    expanded.push([source, layer]);
  }
  const settings: Record<string, string> = {
    tone: "auto",
    length: "auto",
    style: "general",
    format: "auto",
    emoji: "auto",
    mode: "standard",
  };
  const policy: Record<string, string> = Object.create(null),
    sources: Record<string, string> = Object.create(null);
  const instructions = new Map<
    string,
    NonNullable<Layer["instructions"]>[number]
  >();
  let max: number | undefined;
  for (const [source, layer] of doc.reset ? [] : expanded) {
    for (const key of fields)
      if (layer[key] !== undefined) {
        settings[key] = layer[key]!;
        sources[key] = source;
        record(key, source);
      }
    for (const [id, state] of Object.entries(layer.rules ?? {}))
      if (state && state !== "inherit") {
        policy[id] = state;
        sources["rule:" + id] = source;
        record("rule:" + id, source);
      }
    if (layer.budget) {
      max = layer.budget.maxTokens;
      sources.budget = source;
      record("budget", source);
    }
    if (layer.instructions) {
      const seen = new Set<string>();
      if (!layer.instructions.length) instructions.clear();
      for (const item of layer.instructions) {
        if (seen.has(item.id)) throw Error("중복 지침 " + item.id);
        seen.add(item.id);
        instructions.set(item.id, item);
        sources["instruction:" + item.id] = source;
        record("instruction:" + item.id, source);
      }
    }
  }
  let enabled = doc.enabled;
  if (h.origin === "subagent") {
    if (doc.children === "off") enabled = false;
    if (doc.children === "light") {
      settings.mode = "light";
      sources.mode = "child";
    }
  }
  const budget =
    max ??
    (settings.mode === "light"
      ? 120
      : settings.mode === "detailed"
        ? 500
        : 280);
  return freeze({
    experiment: doc.experiment ? structuredClone(doc.experiment) : undefined,
    adaptive: doc.adaptive ?? false,
    costModel: doc.costModel ?? "flash-v4",
    revision: doc.revision,
    enabled,
    settings,
    policy,
    sources,
    trace,
    chain: doc.reset ? [] : expanded.map(([k]) => k),
    instructions: [...instructions.values()].map((x) => ({ ...x })),
    budget,
  });
}
export type Profile = ReturnType<typeof resolveProfile>;
type Decision = { variant?: string; id: string; reason: string; cost: number };
const ordered = [...ids].sort((a, b) => meta[b].priority - meta[a].priority);
const cost = (text: string) =>
  (Object.hasOwn(costs, text)
    ? costs[text]
    : new TextEncoder().encode(text).length) + 1;
export function compilePlan(profile: Profile) {
  const { settings, policy, budget, enabled } = profile;
  const local = (key: keyof typeof labels) =>
    (labels[key] as Record<string, string>)[settings[key]];
  const mode = local("mode"),
    style = local("style");
  const prefs = keys.map((k) => preference(k, local(k))).filter(Boolean);
  const choices =
    mode === "경량" && prefs.length
      ? [
          keys
            .filter((k) => preference(k, local(k)))
            .map(
              (k) =>
                ({
                  tone: "말투",
                  style: "유형",
                  length: "길이",
                  format: "서식",
                  emoji: "이모지",
                })[k] +
                " " +
                local(k),
            )
            .join(" · "),
        ]
      : prefs;
  const price = (text: string) =>
    profile.costModel === "utf8"
      ? new TextEncoder().encode(text).length + 1
      : cost(text);
  const decisions: Decision[] = [],
    errors: string[] = [],
    blocks: string[] = [],
    tail: string[] = [];
  const active: Id[] = [];
  let used = 0;
  function add(id: string, text: string, must: boolean, dest: string[]) {
    const n =
      profile.costModel === "flash-v4" && id === "profile" && mode === "경량"
        ? Math.min(31, Math.ceil([...text].length * 1.2) + 1)
        : price(text);
    if (used + n > budget) {
      if (must) errors.push("budget:" + id);
      decisions.push({ id, reason: "budget", cost: n });
      return;
    }
    dest.push(text);
    used += n;
    decisions.push({ id, reason: "selected", cost: n });
  }
  if (enabled) {
    for (const text of choices) add("profile", text, true, tail);
    for (const instr of profile.instructions)
      if (instr.priority === "required")
        add("instruction:" + instr.id, instr.text, true, tail);
    const required = new Set(
      ordered.filter((id) => meta[id].required || policy[id] === "require"),
    );
    const neededBy = new Map<Id, Id>();
    for (const id of required)
      for (const parent of meta[id].requires ?? []) {
        const dependency = parent as Id;
        if (!required.has(dependency)) neededBy.set(dependency, id);
        required.add(dependency);
      }
    const sequence: Id[] = [];
    function enqueue(id: Id) {
      if (sequence.includes(id)) return;
      for (const dep of meta[id].requires ?? []) enqueue(dep as Id);
      sequence.push(id);
    }
    for (const id of ordered) if (required.has(id)) enqueue(id);
    const boundary = sequence.length;
    for (const id of ordered) if (policy[id] === "prefer") enqueue(id);
    for (const id of ordered) enqueue(id);
    function personal() {
      for (const instr of profile.instructions)
        if (instr.priority === "preferred")
          add("instruction:" + instr.id, instr.text, false, tail);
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
        decisions.push({ id, reason, cost: 0 });
        if (must && reason !== "dependency")
          errors.push(
            reason +
              ":" +
              id +
              (neededBy.has(id) ? " ← " + neededBy.get(id) : ""),
          );
        continue;
      }
      const reserve = profile.adaptive
        ? sequence
            .slice(index + 1)
            .filter((k) => required.has(k))
            .reduce((n, k) => n + price(compact[k] ?? rules[k]), 0)
        : 0;
      const available = budget - used - reserve;
      const variants: [string, string | undefined][] = [
        ["standard", rules[id]],
      ];
      if (profile.adaptive) {
        if (mode === "상세" && extended[id])
          variants.unshift(["detailed", extended[id]]);
        if (compact[id]) variants.push(["compact", compact[id]]);
      }
      const candidate = profile.experiment?.variants[id];
      if (profile.adaptive && !must && candidate)
        variants.sort(
          ([a], [b]) => Number(b === candidate) - Number(a === candidate),
        );
      const [variant, body] =
        variants.find(([, text]) => text && price(text) <= available) ??
        variants.at(-1)!;
      add(id, body!, must, blocks);
      decisions.at(-1)!.variant = variant;
      if (decisions.at(-1)?.reason === "selected") active.push(id);
    }
    if (boundary === sequence.length) personal();
  }
  return freeze({
    costModel: profile.costModel,
    revision: profile.revision,
    enabled,
    budget,
    used,
    active,
    decisions,
    errors,
    remedies: errors.map((e) =>
      e.startsWith("budget:")
        ? "예산을 늘리거나 필수 지침을 선호로 변경하세요."
        : e.startsWith("off:")
          ? "제외된 선행 규칙을 켜거나 종속 규칙의 필수 지정을 해제하세요."
          : e.startsWith("style:")
            ? "문서 유형을 확인하거나 해당 규칙을 선호로 바꾸세요."
            : "서식을 자동으로 바꾸거나 필수 규칙을 조정하세요.",
    ),
    sources: profile.sources,
    trace: profile.trace,
    chain: profile.chain,
    text: errors.length ? "" : [...blocks, ...tail].join("\n"),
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
  return { ...plan, status, delivery: "unknown" as const };
}
export function validateConfig(input: unknown) {
  const doc = parseConfig(input);
  for (const id of Object.keys(doc.profiles ?? {}))
    resolveProfile({ ...doc, defaults: { use: [id] } });
  const contexts = [{}, ...Object.keys(doc.projects).map((cwd) => ({ cwd }))];
  const tasks = [undefined, ...Object.keys(doc.tasks ?? {})];
  const sessions = [undefined, ...Object.keys(doc.sessions)];
  if (contexts.length * sessions.length * tasks.length > 20000)
    throw Error("적용 조합 수 초과");
  for (const agentPreset of tasks)
    for (const ctx of contexts)
      for (const id of sessions)
        for (const origin of [undefined, "subagent"]) {
          const profile = resolveProfile(doc, {
            ...ctx,
            id,
            origin,
            agentPreset,
          });
          const plan = compilePlan(profile);
          if (plan.errors.length)
            throw Error(
              JSON.stringify({
                ctx,
                agentPreset,
                chain: profile.chain,
                sources: profile.sources,
                id,
                origin,
                errors: plan.errors,
                remedies: plan.remedies,
              }),
            );
        }
  return freeze(doc);
}
export function impact(before: ConfigV1, after: ConfigV1) {
  const changes = [];
  const union = (a = {}, b = {}) =>
    new Set([undefined, ...Object.keys(a), ...Object.keys(b)]);
  for (const cwd of union(before.projects, after.projects))
    for (const agentPreset of union(before.tasks, after.tasks))
      for (const id of union(before.sessions, after.sessions)) {
        const fieldsChanged = new Set<string>(),
          rulesChanged = new Set<string>(),
          origins: string[] = [];
        for (const origin of [undefined, "subagent"]) {
          const h = { cwd, id, agentPreset, origin },
            a = resolveProfile(before, h),
            b = resolveProfile(after, h);
          const child =
            origin &&
            (before.children !== after.children ||
              before.childBudget !== after.childBudget);
          if (
            !child &&
            JSON.stringify({ ...a, revision: 0 }) ===
              JSON.stringify({ ...b, revision: 0 })
          )
            continue;
          for (const key of fields)
            if (
              a.settings[key] !== b.settings[key] ||
              a.sources[key] !== b.sources[key]
            )
              fieldsChanged.add(key);
          for (const key of ids)
            if (
              a.policy[key] !== b.policy[key] ||
              a.sources["rule:" + key] !== b.sources["rule:" + key]
            )
              rulesChanged.add(key);
          if (child) fieldsChanged.add("children");
          for (const key of [
            "instructions",
            "budget",
            "enabled",
            "costModel",
            "adaptive",
            "experiment",
          ] as const)
            if (JSON.stringify(a[key]) !== JSON.stringify(b[key]))
              fieldsChanged.add(key);
          origins.push(origin ?? "main");
        }
        if (origins.length)
          changes.push({
            scope: [
              cwd ?? "global",
              agentPreset && "task:" + agentPreset,
              id && "session:" + id,
            ]
              .filter(Boolean)
              .join(" · "),
            origins,
            fields: [...fieldsChanged],
            rules: [...rulesChanged],
          });
      }
  return changes;
}
export function exportProfile(profile: Profile, withInstructions = false) {
  return {
    ...profile.settings,
    rules: { ...profile.policy },
    budget: { maxTokens: profile.budget, overflow: "reject" },
    ...(withInstructions ? { instructions: profile.instructions } : {}),
  };
}
