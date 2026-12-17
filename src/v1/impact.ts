import { compilePlan } from "./planner.js";
import { fields, type ConfigV1 } from "./schema.js";
import { projectLayers, resolveProfile, type Profile } from "./profile.js";
import { ids } from "../rules/registry.js";
type Effect = "output" | "settings" | "conditional" | "potential";
type Origin = "main" | "subagent";
export function impactDetails(before: ConfigV1, after: ConfigV1) {
  const changes = [];
  // Compare rendered text once per repeated input. Retain only a small local cache.
  const outputs = new Map<string, string>();
  function textOf(p: Profile) {
    const key = JSON.stringify([
      p.enabled,
      p.settings,
      p.policy,
      p.budget,
      p.adaptive,
      p.costModel,
      p.experiment,
      p.instructions,
    ]);
    const hit = outputs.get(key);
    if (hit !== undefined) return hit;
    const text = compilePlan(p).text;
    if (outputs.size < 128 && key.length < 16384) outputs.set(key, text);
    return text;
  }
  const union = (a = {}, b = {}) =>
    new Set([undefined, ...Object.keys(a), ...Object.keys(b)]);
  const suspended = before.reset && after.reset;
  const activeBefore = suspended ? { ...before, reset: false } : before;
  const activeAfter = suspended ? { ...after, reset: false } : after;
  const paths = union(before.projects, after.projects),
    tasks = union(before.tasks, after.tasks),
    sessions = union(before.sessions, after.sessions);
  if (paths.size * tasks.size * sessions.size > 100000)
    throw Error("영향 비교 조합 수 초과");
  const shared = ({ projects, sessions, tasks, revision, ...rest }: ConfigV1) =>
    JSON.stringify(rest);
  const stable = shared(before) === shared(after);
  const sameSessions = new Set(
    [...sessions].filter(
      (id) =>
        !id ||
        JSON.stringify(before.sessions[id]) ===
          JSON.stringify(after.sessions[id]),
    ),
  );
  for (const cwd of paths) {
    const samePath =
      stable &&
      JSON.stringify(projectLayers(before, cwd)) ===
        JSON.stringify(projectLayers(after, cwd));
    for (const agentPreset of tasks) {
      const unchanged =
        samePath &&
        (!agentPreset ||
          before.tasks?.[agentPreset] === after.tasks?.[agentPreset]);
      for (const id of sessions) {
        if (unchanged && sameSessions.has(id)) continue;
        const fieldsChanged = new Set<string>(),
          rulesChanged = new Set<string>(),
          origins: Origin[] = [],
          effects: Partial<Record<Origin, Effect>> = {};
        for (const origin of [undefined, "subagent"]) {
          const h = { cwd, id, agentPreset, origin },
            a = resolveProfile(activeBefore, h),
            b = resolveProfile(activeAfter, h);
          const child = !!origin && before.children !== after.children;
          const limit = !!origin && before.childBudget !== after.childBudget;
          const delegated =
            !!origin &&
            ((before.children === "delegate" && a.enabled && !before.reset) ||
              (after.children === "delegate" && b.enabled && !after.reset));
          const same =
            JSON.stringify({ ...a, revision: 0 }) ===
            JSON.stringify({ ...b, revision: 0 });
          const reset = before.reset !== after.reset;
          if (!child && !limit && same && !reset) continue;
          if (reset) fieldsChanged.add("reset");
          const role = origin ? "subagent" : "main";
          if (
            (!a.enabled && !b.enabled) ||
            (same && limit && !child && !delegated)
          )
            effects[role] = "potential";
          else if (suspended) {
            const actualA = resolveProfile(before, h),
              actualB = resolveProfile(after, h);
            effects[role] =
              textOf(actualA) !== textOf(actualB)
                ? "output"
                : child ||
                    actualA.costModel !== actualB.costModel ||
                    actualA.adaptive !== actualB.adaptive ||
                    JSON.stringify(actualA.experiment) !==
                      JSON.stringify(actualB.experiment)
                  ? "settings"
                  : "potential";
          } else if (delegated) effects[role] = "conditional";
          else
            effects[role] =
              !same && textOf(a) !== textOf(b) ? "output" : "settings";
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
          if (limit) fieldsChanged.add("childBudget");
          if (
            JSON.stringify(a.sources) !== JSON.stringify(b.sources) ||
            JSON.stringify(a.trace) !== JSON.stringify(b.trace)
          )
            fieldsChanged.add("sources");
          if (JSON.stringify(a.chain) !== JSON.stringify(b.chain))
            fieldsChanged.add("chain");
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
          origins.push(role);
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
            effects,
            fields: [...fieldsChanged],
            rules: [...rulesChanged],
          });
      }
    }
  }
  return changes;
}

// Keep the compact API for callers that only need currently applicable changes.
export function impact(before: ConfigV1, after: ConfigV1) {
  return impactDetails(before, after).flatMap(
    ({ effects, origins, scope, fields, rules }) => {
      const active = origins.filter((role) => effects[role] !== "potential");
      return active.length
        ? [
            {
              scope,
              origins: active,
              fields: fields.filter(
                (key) =>
                  key !== "childBudget" ||
                  effects.subagent === "conditional" ||
                  before.children === "delegate" ||
                  after.children === "delegate",
              ),
              rules,
            },
          ]
        : [];
    },
  );
}
