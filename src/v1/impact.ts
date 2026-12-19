import { contexts, type Member } from "./contexts.js";
import { compileText } from "./planner.js";
import { fields, type ConfigV1, type Header } from "./schema.js";
import { resolveProfile, type Profile } from "./profile.js";
import { ids } from "../rules/registry.js";
type Effect = "output" | "settings" | "conditional" | "potential";
type Origin = "main" | "subagent";
type Detail = {
  origins: Origin[];
  effects: Partial<Record<Origin, Effect>>;
  fields: string[];
  rules: string[];
};
export type ImpactGroup = {
  paths: Member[];
  tasks: Member[];
  sessions: Member[];
  count: number;
  detail: Detail;
};

type RoleChange = {
  a: Profile;
  b: Profile;
  child: boolean;
  limit: boolean;
  reset: boolean;
  effect: Effect;
};

function compareRoles(before: ConfigV1, after: ConfigV1) {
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
      p.glossary,
      p.glossaryPolicy,
    ]);
    const hit = outputs.get(key);
    if (hit !== undefined) return hit;
    const text = compileText(p);
    if (outputs.size < 128 && key.length < 16384) outputs.set(key, text);
    return text;
  }
  const suspended = before.reset && after.reset;
  const activeBefore = suspended ? { ...before, reset: false } : before;
  const activeAfter = suspended ? { ...after, reset: false } : after;

  return (h: Header): RoleChange | undefined => {
    const { origin } = h;
    const a = resolveProfile(activeBefore, h),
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
    if (!child && !limit && same && !reset) return;

    let effect: Effect;
    if ((!a.enabled && !b.enabled) || (same && limit && !child && !delegated))
      effect = "potential";
    else if (suspended) {
      const actualA = resolveProfile(before, h),
        actualB = resolveProfile(after, h);
      effect =
        textOf(actualA) !== textOf(actualB)
          ? "output"
          : child ||
              actualA.costModel !== actualB.costModel ||
              actualA.adaptive !== actualB.adaptive ||
              JSON.stringify(actualA.experiment) !==
                JSON.stringify(actualB.experiment)
            ? "settings"
            : "potential";
    } else if (delegated) effect = "conditional";
    else effect = !same && textOf(a) !== textOf(b) ? "output" : "settings";

    return { a, b, child, limit, reset, effect };
  };
}

function collectChanges(
  change: RoleChange,
  fieldsChanged: Set<string>,
  rulesChanged: Set<string>,
) {
  const { a, b, child, limit, reset } = change;
  if (reset) fieldsChanged.add("reset");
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
    "glossary",
    "glossaryPolicy",
    "budget",
    "enabled",
    "costModel",
    "adaptive",
    "experiment",
  ] as const)
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key]))
      fieldsChanged.add(key);
}

export function* impactSteps(
  before: ConfigV1,
  after: ConfigV1,
): Generator<ImpactGroup | undefined> {
  const compare = compareRoles(before, after);
  const sharedLocal =
    before.children === "local" &&
    after.children === "local" &&
    before.childBudget === after.childBudget;
  const roles = sharedLocal ? [undefined] : [undefined, "subagent"];
  for (const group of contexts(before, after)) {
    if (!group) {
      yield undefined;
      continue;
    }
    const { cwd, agentPreset, id } = group.header;
    const fieldsChanged = new Set<string>(),
      rulesChanged = new Set<string>(),
      origins: Origin[] = [],
      effects: Partial<Record<Origin, Effect>> = {};
    for (const origin of roles) {
      const change = compare({ cwd, id, agentPreset, origin });
      if (!change) continue;
      const role = origin ? "subagent" : "main";
      effects[role] = change.effect;
      collectChanges(change, fieldsChanged, rulesChanged);
      origins.push(role);
    }
    if (!origins.length) {
      yield undefined;
      continue;
    }
    if (sharedLocal) {
      origins.push("subagent");
      effects.subagent = effects.main;
    }
    const paths = group.path.members,
      tasks = group.task.members,
      sessions = group.session.members;
    yield {
      paths,
      tasks,
      sessions,
      count: paths.length * tasks.length * sessions.length,
      detail: {
        origins,
        effects,
        fields: [...fieldsChanged],
        rules: [...rulesChanged],
      },
    };
  }
}

export function* impactGroups(before: ConfigV1, after: ConfigV1) {
  for (const group of impactSteps(before, after)) if (group) yield group;
}
function row(group: ImpactGroup, path: Member, task: Member, session: Member) {
  const { origins, effects, fields, rules } = group.detail;
  return {
    scope: [
      path.key ?? "global",
      task.key && "task:" + task.key,
      session.key && "session:" + session.key,
    ]
      .filter(Boolean)
      .join(" · "),
    origins: [...origins],
    effects: { ...effects },
    fields: [...fields],
    rules: [...rules],
  };
}
// Read a page in group order without expanding the preceding scopes.
export function impactPage(
  groups: Iterable<ImpactGroup>,
  offset = 0,
  limit = 50,
) {
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(limit) ||
    limit < 1
  )
    throw Error("영향 목록 범위 오류");
  const rows = [];
  for (const group of groups) {
    if (offset >= group.count) {
      offset -= group.count;
      continue;
    }
    const { paths, tasks, sessions } = group;
    for (let i = offset; i < group.count; i++) {
      const pair = Math.floor(i / sessions.length);
      rows.push(
        row(
          group,
          paths[Math.floor(pair / tasks.length)],
          tasks[pair % tasks.length],
          sessions[i % sessions.length],
        ),
      );
      if (rows.length === limit) return rows;
    }
    offset = 0;
  }
  return rows;
}

export function impactDetails(before: ConfigV1, after: ConfigV1) {
  // Existing API uses original document order across nonadjacent groups.
  const rows = [];
  for (const group of impactGroups(before, after)) {
    for (const p of group.paths)
      for (const t of group.tasks)
        for (const s of group.sessions)
          rows.push({
            p: p.index,
            t: t.index,
            s: s.index,
            value: row(group, p, t, s),
          });
  }
  return rows
    .sort((a, b) => a.p - b.p || a.t - b.t || a.s - b.s)
    .map((r) => r.value);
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
