import { fields, type ConfigV1 } from "./schema.js";
import { projectLayers, resolveProfile } from "./profile.js";
import { ids } from "../rules/registry.js";
export function impact(before: ConfigV1, after: ConfigV1) {
  const changes = [];
  const union = (a = {}, b = {}) =>
    new Set([undefined, ...Object.keys(a), ...Object.keys(b)]);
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
    }
  }
  return changes;
}
